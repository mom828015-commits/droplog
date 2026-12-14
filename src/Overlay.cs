using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// A top-level layered tool window. Never subclass or paint into the game's HWND.
sealed class GameOverlay:Form {
    [StructLayout(LayoutKind.Sequential)]
    struct Box {public int left,top,right,bottom;}
    [StructLayout(LayoutKind.Sequential,Pack=1)]
    struct Blend {public byte op,flags,alpha,format;}
    [DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")]static extern bool GetClientRect(IntPtr h,out Box rect);
    [DllImport("user32.dll")]static extern bool ClientToScreen(IntPtr h,ref Point p);
    [DllImport("user32.dll")]static extern IntPtr GetDC(IntPtr h);
    [DllImport("user32.dll")]static extern int ReleaseDC(IntPtr h,IntPtr dc);
    [DllImport("user32.dll")]static extern bool RegisterHotKey(IntPtr h,int id,uint mods,uint key);
    [DllImport("user32.dll")]static extern bool UnregisterHotKey(IntPtr h,int id);
    [DllImport("user32.dll")]static extern bool UpdateLayeredWindow(IntPtr h,IntPtr dc,ref Point pos,ref Size size,IntPtr src,ref Point zero,int key,ref Blend blend,int flags);
    [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr h,IntPtr top,int x,int y,int w,int t,uint flags);
    [DllImport("gdi32.dll")]static extern IntPtr CreateCompatibleDC(IntPtr h);
    [DllImport("gdi32.dll")]static extern bool DeleteDC(IntPtr h);
    [DllImport("gdi32.dll")]static extern IntPtr SelectObject(IntPtr h,IntPtr bmp);
    [DllImport("gdi32.dll")]static extern bool DeleteObject(IntPtr h);
    [DllImport("user32.dll")]static extern IntPtr GetWindow(IntPtr h,uint cmd);
    bool useSecond,large,remote;
    Rectangle area;
    long checkOrder;
    bool ShouldLift(IntPtr game){
        // Only fix a lost z-order. Don't keep forcing the window to the top during play.
        IntPtr cursor=Handle;
        for(int i=0;i<64;i++){
            cursor=GetWindow(cursor,3);
            if(cursor==game)return true;
            if(cursor==IntPtr.Zero)return false;
        }
        return false;
    }
    static Rectangle Destination(Rectangle client,Rectangle monitor,Rectangle? other,bool prefer,out bool full,out bool secondary){
        full=client.Left<=monitor.Left+3&&client.Top<=monitor.Top+3&&client.Right>=monitor.Right-3&&client.Bottom>=monitor.Bottom-3;
        secondary=prefer&&other.HasValue;
        return secondary?other.Value:full?monitor:client;
    }
    readonly Timer pulse=new Timer{Interval=350};
    readonly string pref;
    readonly Func<Capture> source;
    readonly Action<string> send;
    readonly Action<bool> focus;
    bool wasGame;
    bool enabled=true,temporary,keys,replayKey,toggleKey,restricted;
    int anchor=2,alpha=86,layout=1;
    static readonly Size[] Layouts={new Size(152,26),new Size(212,32),new Size(312,94)};
    int count,kills;
    string score="—",notice="",painted="";
    long clearTime,nextDraw;
    Point location;
    IntPtr lastForeground;
    static readonly Color Red=Color.FromArgb(255,64,83);
    static readonly Color Soft=Color.FromArgb(199,198,206);
    protected override bool ShowWithoutActivation{get{return true;}}
    protected override CreateParams CreateParams{
        get{var p=base.CreateParams;p.ExStyle|=0x080800A0;return p;} // NOACTIVATE, LAYERED, TOOLWINDOW, TRANSPARENT
    }
    public GameOverlay(string path,Func<Capture> getCapture,Action<string> action,Action<bool> onFocus){
        pref=Path.Combine(path,"hud-v1.ini");source=getCapture;send=action;focus=onFocus;
        ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
        AutoScaleMode=AutoScaleMode.None;TopMost=true;Text="跃点 · 游戏悬浮窗";
        try{
            if(File.Exists(pref)){
                var v=File.ReadAllText(pref).Split(',');
                int mode;
                if(v.Length<5||!int.TryParse(v[4],out mode)||mode<0||mode>=Layouts.Length)mode=1;
                if(v.Length>=3)Set(v[0]=="1",int.Parse(v[1]),int.Parse(v[2]),false,v.Length>3&&v[3].Trim()=="1",mode);
            }
        }catch{}
        pulse.Tick+=(s,e)=>Tick();
        pulse.Start();
    }
    bool? sessionVisible;
    bool ShowHud{get{return !restricted&&(sessionVisible??enabled);}}
    public void Restrict(bool block,bool? show=null){
        sessionVisible=show;
        restricted=block;
        if(block){LeaveGame();notice="";clearTime=0;}
        else Tick();
    }
    public bool SavedEnabled{get{return enabled;}}
    public object Options(){return new{enabled=ShowHud,restricted=restricted,anchor=anchor,opacity=alpha,secondary=useSecond,layout=layout,displays=Screen.AllScreens.Length};}
    public void Set(bool show,int pin,int opacity,bool persist,bool secondary=false,int? style=null){
        int mode=style??layout;
        if(pin<0||pin>5||opacity<45||opacity>100||mode<0||mode>=Layouts.Length)throw new Exception("请检查悬浮窗设置。");
        if(persist)File.WriteAllText(pref,(show?"1":"0")+","+pin+","+opacity+","+(secondary?"1":"0")+","+mode);
        layout=mode;
        useSecond=secondary;area=Rectangle.Empty;
        enabled=show;sessionVisible=null;anchor=pin;alpha=opacity;temporary=false;painted="";
        if(!persist)return;
        if(enabled){pulse.Start();Tick();}
        else{LeaveGame();}
    }
    public void Stats(int games,int total,int? points){
        count=games;kills=total;score=points.HasValue?(points>0?"+":"")+points.Value.ToString():"—";
        painted="";
    }
    public void Notify(string message){
        notice=message;clearTime=DateTime.UtcNow.Ticks+36000000;painted="";
    }
    void LeaveGame(){
        if(Visible)Hide();
        if(toggleKey)UnregisterHotKey(Handle,817);
        if(replayKey)UnregisterHotKey(Handle,818);
        keys=replayKey=toggleKey=false;lastForeground=IntPtr.Zero;area=Rectangle.Empty;
    }
    protected override void Dispose(bool disposing){
        if(disposing){pulse.Dispose();LeaveGame();}
        base.Dispose(disposing);
    }
    protected override void WndProc(ref Message msg){
        if(msg.Msg==0x0312){
            if(ShowHud&&lastForeground!=IntPtr.Zero&&GetForegroundWindow()==lastForeground&&global::Capture.Matches(lastForeground)){
                if(msg.WParam.ToInt32()==817){temporary=!temporary;Tick();}
                else if(msg.WParam.ToInt32()==818){
                    var c=source();
                    bool ok=c!=null&&c.Target==lastForeground&&c.SaveClip(0);
                    Notify(ok?"正在保留刚才的画面":"暂无可保存的画面");
                    if(ok)send("正在保留刚才的画面");
                }
            }
            return;
        }
        if(msg.Msg==0x0084){msg.Result=new IntPtr(-1);return;}
        base.WndProc(ref msg);
    }
    void Tick(){
        try{
            var h=GetForegroundWindow();
            bool game=global::Capture.Matches(h);
            if(game!=wasGame){wasGame=game;focus(game);}
            if(ShowHud&&game)Display(h,true);
            else if(keys||Visible)LeaveGame();
            if(pulse.Interval!=(game?300:540))pulse.Interval=game?300:540;
        }catch{LeaveGame();}
    }
    void Display(IntPtr fg,bool checkedTitle=false){
        var c=source();
        if(!ShowHud||(!checkedTitle&&!global::Capture.Matches(fg))||c!=null&&c.Target!=fg){LeaveGame();return;}
        var clip=c==null?null:c.Clips;
        bool rec=clip!=null&&clip.Active;
        if(!keys){
            toggleKey=RegisterHotKey(Handle,817,0x4006,(uint)Keys.F8);
            keys=true;
        }
        if(rec&&!replayKey)replayKey=RegisterHotKey(Handle,818,0x4006,(uint)Keys.F9);
        else if(!rec&&replayKey){UnregisterHotKey(Handle,818);replayKey=false;}
        lastForeground=fg;
        if(temporary){if(Visible)Hide();return;}
        Box box;Point origin=Point.Empty;
        if(!GetClientRect(fg,out box)||!ClientToScreen(fg,ref origin)||box.right<480||box.bottom<280){if(Visible)Hide();return;}
        var gameScreen=Screen.FromHandle(fg);
        Rectangle? extra=null;
        if(useSecond){
            foreach(var display in Screen.AllScreens)if(display.DeviceName!=gameScreen.DeviceName){extra=display.WorkingArea;break;}
        }
        Rectangle target=Destination(new Rectangle(origin,new Size(box.right,box.bottom)),gameScreen.Bounds,extra,useSecond,out large,out remote);
        bool moved=target!=area;
        area=target;origin=target.Location;box.right=target.Width;box.bottom=target.Height;
        float k=Math.Max(.85f,Math.Min(1.5f,box.bottom/1080f));
        Size size=Scaled(layout,k);
        int margin=(int)(22*k),row=anchor/2;
        Point pos=new Point(origin.X+((anchor&1)==0?margin:box.right-size.Width-margin),
            origin.Y+(row==0?margin:row==1?(int)(box.bottom*.34):box.bottom-size.Height-margin));
        long now=DateTime.UtcNow.Ticks;
        string cue=now<clearTime?notice:"";
        int fps=rec?clip.Updates:0;
        string state=rec?(fps==0?"等待画面":"REC   1080p60"):(c==null?"待机":"正在识别");
        string key=state+"|"+cue+"|"+size.Width+"|"+(layout==2?fps:0);
        if(moved||pos!=location||!Visible||painted==""||key!=painted&&now>=nextDraw){
            using(var img=Draw(layout,size,state,rec,fps,cue,count,kills,score)){
                if(!Present(img,pos,alpha))return;
            }
            location=pos;painted=key;nextDraw=now+8500000;
            if(!Visible){
                Show();moved=true;painted="";
            }
        }
        if(moved||now>=checkOrder){
            if(moved||ShouldLift(fg))SetWindowPos(Handle,new IntPtr(-1),pos.X,pos.Y,size.Width,size.Height,0x0010);
            checkOrder=now+12000000;
        }
    }
    bool Present(Bitmap bmp,Point point,int opacity){
        IntPtr desktop=GetDC(IntPtr.Zero),dc=CreateCompatibleDC(desktop);
        var image=bmp.GetHbitmap(Color.FromArgb(0));var old=SelectObject(dc,image);
        try{
            var blend=new Blend{alpha=(byte)(opacity*255/100),format=1};
            var size=bmp.Size;Point zero=Point.Empty;
            return UpdateLayeredWindow(Handle,desktop,ref point,ref size,dc,ref zero,0,ref blend,2);
        }finally{SelectObject(dc,old);DeleteObject(image);DeleteDC(dc);ReleaseDC(IntPtr.Zero,desktop);}
    }
    static void Label(Graphics g,string text,int x,int y,float size,Color tone,bool bold){
        using(var font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel))
        using(var b=new SolidBrush(tone))g.DrawString(text,font,b,x,y,StringFormat.GenericTypographic);
    }
    static Size Scaled(int mode,float k){
        return new Size((int)(Layouts[mode].Width*k),(int)(Layouts[mode].Height*k));
    }
    static void Cell(Graphics g,string value,float x,float width,int height,float px,Color color,bool bold){
        using(var font=new Font("Microsoft YaHei UI",px,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel))
        using(var brush=new SolidBrush(color))
        using(var format=new StringFormat(StringFormat.GenericTypographic)){
            format.Alignment=StringAlignment.Center;format.LineAlignment=StringAlignment.Center;
            format.FormatFlags=StringFormatFlags.NoWrap;format.Trimming=StringTrimming.EllipsisCharacter;
            g.DrawString(value,font,brush,new RectangleF(x,0,width,height),format);
        }
    }
    static Bitmap Strip(int mode,Size size,string state,bool rec,int fps,string cue,int games,int total,string rp){
        bool mini=mode==0;
        int w=Layouts[mode].Width,h=Layouts[mode].Height;
        Color indicator=rec?(fps==0?Color.FromArgb(255,190,80):Red):state=="待机"?Soft:Color.FromArgb(105,239,212);
        var bmp=new Bitmap(size.Width,size.Height,PixelFormat.Format32bppPArgb);
        using(var g=Graphics.FromImage(bmp))
        using(var shape=new GraphicsPath())
        using(var fill=new SolidBrush(Color.FromArgb(247,16,18,23)))
        using(var dot=new SolidBrush(indicator))
        using(var line=new Pen(Color.FromArgb(76,218,227,235))){
            g.ScaleTransform(size.Width/(float)w,size.Height/(float)h);
            g.SmoothingMode=SmoothingMode.AntiAlias;
            g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            const int d=14;
            shape.AddArc(1,1,d,d,180,90);shape.AddArc(w-d-1,1,d,d,270,90);
            shape.AddArc(w-d-1,h-d-1,d,d,0,90);shape.AddArc(1,h-d-1,d,d,90,90);shape.CloseFigure();
            g.FillPath(fill,shape);g.DrawPath(line,shape);
            g.FillEllipse(dot,mini?7:10,h/2-3,6,6);
            if(!String.IsNullOrEmpty(cue)){
                Cell(g,cue,17,w-23,h,mini?11:13,Color.White,true);
            }else{
                if(!mini){
                    Cell(g,rec?(fps==0?"等待":"REC"):state=="待机"?"待机":"识别",19,32,h,12,indicator,true);
                    g.DrawLine(line,55,9,55,h-9);
                }
                int a=mini?15:57,b=mini?52:100,c=mini?91:143;
                Cell(g,games+"局",a,b-a,h,mini?12:13,Color.White,true);
                Cell(g,total+"杀",b,c-b,h,mini?12:13,Color.White,true);
                g.DrawLine(line,c,mini?8:9,c,h-(mini?8:9));
                Cell(g,rp+" RP",c+1,w-c-4,h,mini?12:13,rp=="—"?Soft:rp.StartsWith("-")?Red:Color.FromArgb(101,242,193),true);
            }
        }
        return bmp;
    }
    static Bitmap Draw(int mode,Size size,string state,bool rec,int fps,string cue,int games,int total,string rp){
        if(mode<2)return Strip(mode,size,state,rec,fps,cue,games,total,rp);
        var bmp=new Bitmap(size.Width,size.Height,PixelFormat.Format32bppPArgb);
        using(var g=Graphics.FromImage(bmp))
        using(var shape=new GraphicsPath())
        using(var brush=new LinearGradientBrush(new Rectangle(0,0,312,94),Color.FromArgb(247,41,21,29),Color.FromArgb(246,9,10,15),20f))
        using(var pen=new Pen(Color.FromArgb(86,255,202,206)))
        using(var red=new SolidBrush(Red)){
            g.ScaleTransform(size.Width/312f,size.Height/94f);g.SmoothingMode=SmoothingMode.AntiAlias;
            g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            shape.AddArc(1,1,22,22,180,90);shape.AddArc(289,1,22,22,270,90);
            shape.AddArc(289,71,22,22,0,90);shape.AddArc(1,71,22,22,90,90);shape.CloseFigure();
            g.FillPath(brush,shape);g.DrawPath(pen,shape);
            g.FillPolygon(red,new[]{new Point(19,14),new Point(36,14),new Point(41,19),new Point(34,31),new Point(17,31),new Point(20,26),new Point(31,26),new Point(35,20),new Point(34,19),new Point(16,19)});
            g.FillPolygon(red,new[]{new Point(16,21),new Point(27,21),new Point(24,25),new Point(14,25)});
            Label(g,"跃点",49,11,15,Color.White,true);
            g.FillEllipse(rec?red:Brushes.Silver,105,19,7,7);
            Label(g,state,119,12,13,rec?Red:Soft,true);
            if(rec)Label(g,fps<0?"60 FPS":"采样 "+fps,245,13,12,Soft,false);
            g.DrawLine(pen,15,40,297,40);
            if(cue!=""){
                g.TranslateTransform(0,40);
                Cell(g,cue,12,288,54,15,Color.White,true);
            }else{
                string[] labels={"今日场次","累计击杀","今日净 RP"},values={games.ToString(),total.ToString(),rp};
                for(int i=0;i<3;i++){
                    int x=18+i*95;Label(g,labels[i],x,45,11,Soft,false);
                    Label(g,values[i],x,60,19,i!=2||rp=="—"?Color.White:rp.StartsWith("-")?Red:Color.FromArgb(101,242,193),true);
                }
            }
        }
        return bmp;
    }
    public static object[] Previews(){
        var samples=new object[Layouts.Length];
        for(int mode=0;mode<Layouts.Length;mode++){
            using(var bmp=Draw(mode,Scaled(mode,2),"REC   1080p60",true,60,"",5,16,"+243"))
            using(var stream=new MemoryStream()){
                bmp.Save(stream,ImageFormat.Png);
                samples[mode]=new{width=Layouts[mode].Width,height=Layouts[mode].Height,png=Convert.ToBase64String(stream.ToArray())};
            }
        }
        return samples;
    }
#if CHECK
    public object VerifyScreen(IntPtr target){
        bool full,secondary;
        var one=new Rectangle(0,0,2560,1440);var two=new Rectangle(-1920,0,1920,1080);
        var other=Destination(one,one,two,true,out full,out secondary);
        bool multi=full&&secondary&&other==two;
        var normal=Destination(one,one,null,true,out full,out secondary);
        bool fallback=full&&!secondary&&normal==one;
        Display(target);
        bool ok=Visible&&large&&Screen.FromHandle(target).Bounds.Contains(Bounds);
        LeaveGame();
        return new{ok=ok,multi=multi,fallback=fallback};
    }
    public object Verify(IntPtr target){
        Display(target);
        bool visible=Visible;var bounds=Bounds;
        var test=Message.Create(Handle,0x0084,IntPtr.Zero,IntPtr.Zero);WndProc(ref test);
        Display(IntPtr.Zero);
        return new{visible=visible,width=bounds.Width,height=bounds.Height,hidden=!Visible,transparent=test.Result.ToInt32()==-1,style=CreateParams.ExStyle};
    }
#endif
}

