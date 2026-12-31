using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Reflection;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Diagnostics;
using System.Web.Script.Serialization;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: AssemblyTitle("跃点 · Apex 英雄助手")]
[assembly: AssemblyDescription("纸鹤手记 | Windows x64 | 玩家自制的本地战绩记录与复盘工具")]
[assembly: AssemblyProduct("跃点 / DROPLOG 5.4.19")]
[assembly: AssemblyVersion("5.4.19.0")]
[assembly: AssemblyFileVersion("5.4.19.0")]
[assembly: AssemblyInformationalVersion("5.4.19")]

static class Entry {
    internal static byte[] Asset(string name) {
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream(name)){
            if(s==null)throw new FileNotFoundException("缺少内置资源 "+name);
            using(var m=new MemoryStream()){s.CopyTo(m);return m.ToArray();}
        }
    }
    internal static string Html(string name){return Encoding.UTF8.GetString(Asset(name));}
    static Assembly Resolve(object sender,ResolveEventArgs e) {
        var n=new AssemblyName(e.Name).Name;
        if(n=="Microsoft.Web.WebView2.Core"||n=="Microsoft.Web.WebView2.WinForms")return Assembly.Load(Asset(n+".dll"));
        return null;
    }
    [STAThread] static void Main(){
        AppDomain.CurrentDomain.AssemblyResolve+=Resolve;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try{Run();}catch(Exception err){Error(err);}
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(){
        using(var window=new Dashboard())Application.Run(window);
    }
    public static void Error(Exception e) {
#if CHECK
        File.WriteAllText("error.txt",e.ToString());
#else
        MessageBox.Show("启动遇到问题。请检查本地存储空间和 Microsoft Edge WebView2 运行时。\n\n"+e.Message,"跃点 · Apex 伴侣",MessageBoxButtons.OK,MessageBoxIcon.Warning);
#endif
    }
}
partial class Dashboard:Form {
    readonly WebView2 browser=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer(){MaxJsonLength=32000000,RecursionLimit=32};
    readonly string root;
    MatchViewer viewer=null,lookupViewer=null;
    Store store,master;
    int active;
    Capture capture;
    GameOverlay overlay;
    Budget budget;
    string ClipRoot{get{return Path.Combine(root,"Highlights");}}
    string ClipDir{get{return Path.Combine(ClipRoot,active.ToString());}}
    bool closing,finalized,usedCapture;
    int drainSerial;
    TaskCompletionSource<bool> draining;
    // Let the owner of the parsed evidence finish its current transaction
    // before disposing WebView2. A reply belongs to this close and slot only.
    async Task<bool> DrainCapture(){
        if(draining!=null)return false;
        var wait=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        draining=wait;
        try{
            Send(new {evt="drainCapture",slot=active,serial=++drainSerial});
            return await Task.WhenAny(wait.Task,Task.Delay(5750))==wait.Task&&await wait.Task;
        }catch{return false;}
        finally{draining=null;}
    }
    async void FinishCapture(object sender,FormClosingEventArgs e){
        if(finalized)return;
        if(closing){e.Cancel=true;return;}
        bool drain=usedCapture&&e.CloseReason==CloseReason.UserClosing;
        CancelCut();
        if(!drain)StopWatching();
        if(!drain&&ClipBuffer.Jobs==0&&cutJob==null)return;
        e.Cancel=true;closing=true;
        if(drain){
            Text="跃点 · 正在保存最后一局…";
            bool finishedFrames=await FinishWatching();
            if(!await DrainCapture()||!finishedFrames){
#if !CHECK
                if(MessageBox.Show(this,"尚未确认最后一局已保存。现在退出可能丢失待写入的分数。\n\n选择“否”可留在软件里重试。要退出吗？","跃点 · 还有记录待写入",
                   MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes){
                    closing=false;Text="跃点 · 请核对最后一局";return;
                }
#else
                File.AppendAllText("trace.txt","ERROR capture drain failed\r\n");
#endif
            }
        }
        Text="跃点 · 正在保存最后的片段…";
        for(int i=0;i<120&&(ClipBuffer.Jobs>0||cutJob!=null);i++)await Task.Delay(200);
        finalized=true;Close();
    }
    async Task<bool> FinishWatching(){
        var current=capture;
        if(current==null)return true;
        bool ok=false;
        try{ok=await current.CompleteFrames();}
        finally{if(current==capture)StopWatching();}
        return ok;
    }
    void StopWatching(){
        var old=capture;capture=null;
        if(old!=null)old.Dispose();
        Text="跃点   /   DROPLOG     ·     5.4.19 内测版";
    }
    void OnUI(Action act){
        if(IsDisposed||!IsHandleCreated)return;
        try{BeginInvoke(act);}catch(InvalidOperationException){}
    }
    string StartWatching(string key,int slot,int run,bool economy,Dictionary<string,object> opts,bool packOnly,bool ranked){
        RequireLive();
        if(closing)throw new Exception("正在结束录制");
        if(slot!=active)throw new Exception("请重新选择档案。");
        StopWatching();
        Capture c=null;
        c=new Capture(data=>OnUI(()=>{
            if(capture==c&&active==slot)Send(new {evt="frame",slot=slot,run=run,data=data});
        }),reason=>OnUI(async ()=>{
            if(capture!=c||closing)return;
            try{
                bool ok=await FinishWatching();
                if(!closing&&capture==null&&active==slot)Send(new {evt="ended",run=run,reason=ok?reason:reason+" 最后一帧未能及时读完，请核对。"});
            }catch{if(capture==c)StopWatching();}
        }));
        capture=c;
        string replayIssue=null;
        try{
            if(opts!=null)try{
                c.Clips=new ClipBuffer(ClipDir,Convert.ToInt32(opts["seconds"]),Convert.ToInt32(opts["quality"]),
                    (bool)opts["good"],(bool)opts["bad"],(type,value)=>OnUI(()=>{
                        if(type=="paused"&&capture==c){Text="● 正在识别 Apex 结算    /    跃点";}
                        if(active==slot&&capture==c)overlay.Notify(type=="saved"?"已保存一段录像":type=="paused"?"录像已停止 · 识别继续":"片段保存失败");
                        if(active==slot)Send(new {evt="clip",slot=slot,run=run,type=type,value=value});
                    }),opts.ContainsKey("engine")?Convert.ToInt32(opts["engine"]):0,!opts.ContainsKey("game")||(bool)opts["game"],opts.ContainsKey("mic")&&(bool)opts["mic"]);
            }catch(Exception err){
                replayIssue=err.Message;c.Clips=null;
            }
            c.PackOnly=packOnly;c.Ranked=ranked&&!packOnly;c.Start(key,run,economy);usedCapture=true;
            if(c.ReplayIssue!=null)replayIssue=c.ReplayIssue;
            if(c.Clips==null)opts=null;
            budget.Wake();Text=packOnly?"● 正在追踪礼包    /    跃点":opts==null?"● 正在识别 Apex 结算    /    跃点":"● 正在录制 Apex 片段    /    跃点";
            if(opts!=null&&opts.ContainsKey("mic")&&(bool)opts["mic"])Text="● 正在录制 Apex 片段 · 麦克风开    /    跃点";
            return replayIssue;
        }
        catch{StopWatching();throw;}
    }
#if CHECK
    class DemoScreen:Form {
        protected override bool ShowWithoutActivation {get{return true;}}
        public string PackText;
        public string Stage;
        public int Band;
        // CHECK fixture. All elements including the number are test geometry.
        Bitmap labBadge;
        static Bitmap TestBadge(){
            // A fixed -48 RP written in independent line segments.
            var image=new Bitmap(160,150);
            using(var g=Graphics.FromImage(image))
            using(var pen=new Pen(Color.White,2.18f))
            using(var edge=new Pen(Color.FromArgb(204,204,204),2)){
                g.Clear(Color.FromArgb(21,18,34));
                g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                g.DrawLines(edge,new[]{new Point(59,82),new Point(59,131),new Point(135,131),new Point(135,82)});
                pen.StartCap=pen.EndCap=System.Drawing.Drawing2D.LineCap.Square;
                pen.LineJoin=System.Drawing.Drawing2D.LineJoin.Round;
                g.TranslateTransform(69.5f,109);
                g.DrawLine(pen,1,7,5,7);
                g.TranslateTransform(8,0);
                g.DrawLines(pen,new[]{new Point(7,12),new Point(7,1),new Point(6,1),new Point(1,9),new Point(9,9)});
                g.TranslateTransform(12,0);
                g.DrawLines(pen,new[]{new Point(1,6),new Point(1,1),new Point(8,1),new Point(8,12),new Point(1,12),new Point(1,6),new Point(8,6)});
                g.TranslateTransform(15,0);
                for(int i=0;i<2;i++){
                    g.DrawLines(pen,new[]{new Point(1,12),new Point(1,1),new Point(8,1),new Point(8,8),new Point(1,8)});
                    if(i==0)g.DrawLine(pen,5,8,8,12);
                    g.TranslateTransform(11,0);
                }
            }
            return image;
        }
        void PaintQuick(Graphics g){
            if(Stage.StartsWith("~game")){
                int remaining=Stage.EndsWith("EARLY")?20:5;
                if(labBadge==null)labBadge=TestBadge();
                if(!Stage.Contains("COVER"))g.DrawImageUnscaled(labBadge,1760,0);
                using(var f=new Font("Arial",24,FontStyle.Bold,GraphicsUnit.Pixel))g.DrawString(remaining+" SQUADS LEFT",f,Brushes.White,1510,42);
                if(!Stage.Contains("IDLE")){
                    int n=(Environment.TickCount&0x7fffffff)/36%1000;
                    using(var b=new SolidBrush(Color.FromArgb(148,96,38)))g.FillRectangle(b,200+(n*23)%1200,302,110,76);
                }
            }else if(Stage.StartsWith("~pause")){
                using(var font=new Font("Arial",34,FontStyle.Bold,GraphicsUnit.Pixel))g.DrawString("FINDING MATCH",font,Brushes.White,700,575);
            }else if(Stage.StartsWith("~jump")){
                using(var font=new Font("Arial",34,FontStyle.Bold,GraphicsUnit.Pixel))g.DrawString("YOU ARE THE JUMPMASTER",font,Brushes.White,670,475);
            }else if(Stage.StartsWith("~bad")){
                using(var font=new Font("Arial",30,FontStyle.Bold,GraphicsUnit.Pixel)){
                    g.DrawString("MATCH SUMMARY",font,Brushes.White,120,50);
                    g.DrawString("ENTRY COST",font,Brushes.White,500,550);
                    g.DrawString("-48 RP",font,Brushes.White,500,630);
                }
            }
        }
        void ShowStage(Graphics g){
            // Synthetic, local CHECK fixture. The color band lets the replay
            // test verify what actually reached the encoded file at each mark.
            Color[] colors={Color.FromArgb(28,34,50),Color.DarkRed,Color.Teal,Color.DarkGoldenrod,Color.FromArgb(54,16,73)};
            g.Clear(colors[Band]);
            g.FillRectangle(Brushes.White,Math.Abs(Environment.TickCount%200),2,5,5);
            if(Stage.StartsWith("~")){PaintQuick(g);return;}
            if(Stage.StartsWith("@")){
                using(var f=new Font("Arial",23,FontStyle.Bold,GraphicsUnit.Pixel))
                using(var n=new Font("Arial",36,FontStyle.Bold,GraphicsUnit.Pixel)){
                    g.DrawString("MATCH SUMMARY",f,Brushes.White,50,27);
                    g.DrawString("RANKED",f,Brushes.White,900,108);
                    g.DrawString(Stage.Substring(1),n,Brushes.White,850,226);
                    g.DrawString("Ranked Points Earned",f,Brushes.White,848,275);
                    g.DrawString("0 RP                   520 RP                 1000 RP",f,Brushes.White,728,365);
                    g.DrawString("Combat RP Total    120 RP",f,Brushes.White,220,625);
                    g.DrawString("MATCH PLACEMENT",f,Brushes.White,1380,565);
                    g.DrawString("Cost of Entry   -65 RP",f,Brushes.White,1380,715);
                }
                return;
            }
            using(var f=new Font("Microsoft YaHei UI",28,FontStyle.Bold,GraphicsUnit.Pixel))
            using(var format=new StringFormat()){
                format.Alignment=StringAlignment.Center;
                g.DrawString(Stage,f,Brushes.White,new PointF(960,682),format);
            }
        }
        public bool Results=false;
        public bool Bad=false;
        public Image Scene;
        public void SetScene(bool bad){
            Bad=bad;Results=true;
            if(Scene!=null)Scene.Dispose();
            using(var stream=new MemoryStream(Entry.Asset(bad?"scene3.jpg":"scene1.jpg")))
            using(var m=Image.FromStream(stream))Scene=new Bitmap(m,Size);
            Refresh();
        }
        public DemoScreen(){
            Text="Droplog OCR Fixture";
            FormBorderStyle=FormBorderStyle.None;
            ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;
            Location=new Point(0,0);Opacity=0.01;DoubleBuffered=true;
            var animate=new Timer(){Interval=33};
            animate.Tick+=(s,e)=>{Invalidate(new Rectangle(0,0,230,14));if(Stage!=null&&Stage.StartsWith("~game")&&!Stage.Contains("IDLE"))Invalidate(new Rectangle(0,300,1800,90));};
            FormClosed+=(s,e)=>{animate.Dispose();if(labBadge!=null)labBadge.Dispose();if(Scene!=null)Scene.Dispose();};
            animate.Start();
            Size=new Size(1920,1080);
            BackColor=Color.FromArgb(21,29,43);
            Paint+=(s,e)=>{
                if(Stage!=null){ShowStage(e.Graphics);return;}
                if(Scene!=null){
                    e.Graphics.DrawImageUnscaled(Scene,0,0);
                    using(var b=new SolidBrush(Color.FromArgb(200,10,11,15)))e.Graphics.FillRectangle(b,0,0,600,470);
                    using(var font=new Font("Microsoft YaHei UI",24))e.Graphics.DrawString("测试画面",font,Brushes.White,55,390);
                }
                e.Graphics.FillRectangle(Brushes.White,Math.Abs(Environment.TickCount%200),2,5,5);
                using(var f=new Font("Microsoft YaHei UI",30))
                    e.Graphics.DrawString(PackText!=null?PackText:Bad?"小队排名  #17\n击杀 / 助攻 / 击倒\n0 / 0 / 0\n造成伤害  88\n-42 RP\n死亡  1":Results?"小队排名  #3\n击杀 / 助攻 / 击倒\n5 / 2 / 6\n造成伤害  1234\n+75 RP\n死亡  1":"模拟窗口  等待结算",f,Brushes.White,55,66);
            };
        }
    }
    DemoScreen fixture;
#endif
    object OpenProfile(int slot){
        CancelCut();
        FlushViews(false);
        if(capture!=null)StopWatching();
        if(!master.Exists(slot))throw new Exception("找不到本机档案。");
        var next=slot==0?master:new Store(Path.Combine(root,"player-"+slot+".sqlite3"));
        try{
            var data=next.Read();
            master.TouchProfile(slot);
            var users=master.Profiles(slot);
            if(store!=null&&store!=master)store.Dispose();
            if(active!=slot){StopInbox();if(liveAllowed)SetLiveAccess(false);}
            active=slot;store=next;overlay.Stats(0,0,null);
            return new {users=users,data=data,service=next.Service(),backup=next.RecoveryInfo(),views=next.UiState(),epoch=++memoryEpoch};
        }catch{if(next!=master)next.Dispose();throw;}
    }
    static readonly string[] sites={
        "https://www.ea.com/games/apex-legends/apex-legends/news/cipher-patch-notes",
        "https://help.ea.com/zh-hant/articles/apex-legends/abilities/",
        "https://help.ea.com/zh-hant/articles/apex-legends/ranked/",
        "https://apexdb.gg/map-rotation/",
        "https://apexlegendsstatus.com/current-map/battle_royale/ranked",
        "https://apexlegendsstatus.com/current-map/battle_royale/pubs",
        "https://pley.gg/apex-legends/apex-map-rotation/",
        "https://metabot.gg/zh_CN/apex-legends/legends",
        "https://metabot.gg/zh_CN/apex-legends/season",
        "https://apexlegendsstatus.com/new-season-countdown",
        "https://github.com/Ge1sT0327/ALGS-circle-prediction-project",
        "https://apexlegendsstatus.com/algs/ring-guessr",
        "https://apexlegendsstatus.com/interactive-map",
        "https://www.bilibili.com/video/BV1XbBpBLE9U",
        "https://www.bilibili.com/video/BV1VLcszVEFz",
        "https://www.bilibili.com/video/BV1w5BsBeECK"
    };
    async Task<object> SyncRank(Dictionary<string,object> req){
        int slot=Convert.ToInt32(req["slot"]);
        if(slot!=active)throw new Exception("档案已切换。");
        Player p=master.Profile(slot);
        var source=store;
        bool setup=req.ContainsKey("token");
        string service=setup?(string)req["service"]:store.Service();
        if(service!="als"&&service!="abt")throw new Exception("本档案未配置段位同步。");
        if(service=="abt"&&p.kind!="uid")throw new Exception("Apex Ban Tracker 自动同步请使用数字 UID 档案。");
        string token=setup?(string)req["token"]:store.Unlock(p,service);
        string op=service=="als"?"als":"rank";
#if CHECK
        await Task.Yield();
        if(token!="mock_token_123456")throw new Exception("fixture secret mismatch");
        var rank=(Dictionary<string,object>)Player.FormatResponse(op,(string)req["fixture"]);
#else
        var rank=(Dictionary<string,object>)await p.Fetch(token,op);
#endif
        if(source!=store||active!=slot)throw new Exception("档案已切换，查询结果已丢弃。");
        int rp;
        if(!rank.ContainsKey("platform")||!String.Equals(Convert.ToString(rank["platform"]),p.platform,StringComparison.OrdinalIgnoreCase)
            ||(p.kind=="uid"?!rank.ContainsKey("uid")||Convert.ToString(rank["uid"])!=p.player:
             !rank.ContainsKey("username")||!String.Equals(Convert.ToString(rank["username"]),p.player,StringComparison.OrdinalIgnoreCase)))
            throw new Exception("玩家名或平台不符。若显示名与 EA ID 不同，请改用 UID 建档。");
        if(!rank.ContainsKey("rankScore")||!int.TryParse(Convert.ToString(rank["rankScore"]),out rp)||rp<0||rp>10000000)
            throw new Exception("此档案暂未公开有效的排位分。");
        if(req.ContainsKey("history")){
            if(setup||service!="abt"||p.kind!="uid")throw new Exception("请先验证数字 UID 档案的 ABT 密钥。");
#if CHECK
            var games=Player.FormatResponse("games",(string)req["gamesFixture"]);
#else
            var games=await p.Fetch(token,"games");
#endif
            if(source!=store||active!=slot||store.Service()!=service)throw new Exception("档案已变化，结果已丢弃。");
            return new {score=rp,tier=rank.ContainsKey("rankTier")?Convert.ToString(rank["rankTier"]):"",games=games};
        }
        if(setup)store.Link(p,service,token);
        return new {score=rp,tier=rank.ContainsKey("rankTier")?Convert.ToString(rank["rankTier"]):"",division=rank.ContainsKey("division")?Convert.ToString(rank["division"]):"",service=service};
    }
    bool playing;
    NotifyIcon balloon;
    Timer dismiss;
    void ClearAlert(){
        if(dismiss!=null){dismiss.Dispose();dismiss=null;}
        if(balloon!=null){balloon.Visible=false;balloon.Dispose();balloon=null;}
    }
    void ShowMapAlert(string text){
        if(String.IsNullOrEmpty(text)||text.Length>80)return;
        if(playing){overlay.Notify(text);return;}
#if !CHECK
        if(WindowState!=FormWindowState.Minimized&&ContainsFocus)return;
        ClearAlert();
        balloon=new NotifyIcon{Icon=this.Icon,Text="跃点 · 换图提醒",Visible=true};
        balloon.ShowBalloonTip(5000,"换图提醒",text,ToolTipIcon.Info);
        dismiss=new Timer{Interval=13000};
        dismiss.Tick+=(s,e)=>ClearAlert();
        dismiss.Start();
#endif
    }
    void UpdateBudget(bool game){
        playing=game;
        try{
            if(browser.CoreWebView2!=null)browser.CoreWebView2.MemoryUsageTargetLevel=playing||WindowState==FormWindowState.Minimized||tray!=null?
                CoreWebView2MemoryUsageTargetLevel.Low:CoreWebView2MemoryUsageTargetLevel.Normal;
        }catch{}
    }
    public Dashboard() {
        Text="跃点   /   DROPLOG     ·     5.4.19 内测版";
        BackColor=Color.FromArgb(14,18,26);
        StartPosition=FormStartPosition.CenterScreen;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        float scale;
        using(var g=CreateGraphics())scale=g.DpiX/96f;
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        Size=new Size(Math.Min(area.Width,(int)(1340*scale)),Math.Min(area.Height,(int)(894*scale)));
        MinimumSize=new Size(Math.Min(area.Width,(int)(800*scale)),Math.Min(area.Height,(int)(570*scale)));
        root=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DroplogApex-Beta");
#if CHECK
        root=Path.GetFullPath("testprofile");
        var limit=new Timer(){Interval=150000};
        limit.Tick+=(s,e)=>{limit.Stop();File.AppendAllText("trace.txt","Timeout\r\n");Close();};
        limit.Start();
        ShowInTaskbar=false; Opacity=0; ClientSize=new Size((int)(1280*scale),(int)(830*scale));
#endif
        Directory.CreateDirectory(root);
        browser.DefaultBackgroundColor=BackColor;
        browser.Dock=DockStyle.Fill;
        browser.AllowExternalDrop=true;
        Controls.Add(browser);
        Shown+=Boot;
        SizeChanged+=(s,e)=>UpdateBudget(playing);
        InitializeMemory();
        FormClosing+=FinishCapture;
        FormClosed+=(s,e)=>{StopInbox();ClearTray();ClearAlert();if(budget!=null)budget.Dispose();if(overlay!=null)overlay.Dispose();if(viewer!=null&&!viewer.IsDisposed)viewer.Close();if(lookupViewer!=null&&!lookupViewer.IsDisposed)lookupViewer.Close();if(store!=null&&store!=master)store.Dispose();if(master!=null)master.Dispose();};
    }
    async void Boot(object sender,EventArgs args) {
        try{
            overlay=new GameOverlay(root,()=>capture,notice=>Send(new{evt="hud",notice=notice}),game=>{UpdateBudget(game);Send(new{evt="gameFocus",active=game});if(game)PublishPresence(true);});
            overlay.Restrict(true);
            InitCenter();
            budget=new Budget(root,()=>capture,message=>overlay.Notify(message));
            master=new Store(Path.Combine(root,"matches.sqlite3"));
            store=master;
            string lib=Path.Combine(root,"webview-4370");
            Directory.CreateDirectory(lib);
            string path=Path.Combine(lib,"WebView2Loader.dll");
            byte[] bytes=Entry.Asset("loader");
            if(!File.Exists(path)||!File.ReadAllBytes(path).SequenceEqual(bytes))File.WriteAllBytes(path,bytes);
            CoreWebView2Environment.SetLoaderDllFolderPath(lib);
#if CHECK
            if(File.Exists("verify-network.txt")){
                for(int n=0;n<5;n++)File.AppendAllText("direct.txt",n+" "+json.Serialize(await PublicData.Probe(n))+Environment.NewLine);
                try{
                    string content=await MatchViewer.Schedule();
                    File.WriteAllText("network.txt","schedule "+content.Length+" chars "+content.Contains("champs-2027")+"\r\n");
                }catch(Exception err){File.WriteAllText("network.txt",err.Message+"\r\n");}
                foreach(int i in new []{8}){
                    using(var win=new MatchViewer(root,i)){
                        string outcome=await win.Probe();win.Close();
                        File.AppendAllText("network.txt",i+" "+outcome+"\r\n");
                    }
                }
                Close();return;
            }
#endif
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(root,"View"));
            await browser.EnsureCoreWebView2Async(env);
            var core=browser.CoreWebView2;
            Directory.CreateDirectory(ClipRoot);
            core.SetVirtualHostNameToFolderMapping("replay.droplog.invalid",ClipRoot,CoreWebView2HostResourceAccessKind.DenyCors);
            bool haveSample=FlightAvailable();
            if(haveSample)core.SetVirtualHostNameToFolderMapping("sample.droplog.invalid",SampleDir,CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsPinchZoomEnabled=false;
            bool first=true;
            core.NavigationStarting+=(s,e)=>{
#if CHECK
                File.AppendAllText("trace.txt","navigate "+e.Uri.Substring(0,Math.Min(e.Uri.Length,50))+"\r\n");
#endif
                if(!first || (e.Uri!="about:blank"&&!e.Uri.StartsWith("data:text/html")))e.Cancel=true;
                first=false;
            };
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            // Embedded map resources only. No disk paths or remote fallback.
            const string atlasOrigin="https://maps.droplog.invalid/";
            core.AddWebResourceRequestedFilter(atlasOrigin+"*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                string uri=e.Request.Uri;
                string name=uri.StartsWith(atlasOrigin,StringComparison.Ordinal)?uri.Substring(atlasOrigin.Length):"";
                if(System.Text.RegularExpressions.Regex.IsMatch(name,@"^(?:(?:(?:atlas|thumb)[0-5]|arena[0-4]|dawn|wing|finish)\.webp|scene[0-5]\.jpg)$")){
                    var imageBytes=Entry.Asset(name);
                    var data=new MemoryStream(imageBytes,false);
                    string mime=imageBytes.Length>=8&&imageBytes[0]==137?"image/png":name.EndsWith(".jpg",StringComparison.Ordinal)?"image/jpeg":"image/webp";
                    e.Response=env.CreateWebResourceResponse(data,200,"OK","Content-Type: "+mime+"\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store");
                }else e.Response=env.CreateWebResourceResponse(null,404,"Not Found","");
            };
            core.WebMessageReceived+=Message;
            string page=Entry.Html("page").Replace("{{MOTION}}",ReadMotion()).Replace("{{SAMPLE}}",haveSample?"1":"0");
#if CHECK
            core.NavigationCompleted+=async (s,e)=>{
                await Task.Delay(250);
                File.AppendAllText("trace.txt","nav done "+e.IsSuccess+" "+e.WebErrorStatus+" "+await core.ExecuteScriptAsync("JSON.stringify([document.title, document.body?.innerText.slice(0,120),typeof ready,window.diagnostic])")+"\r\n");
            };
            page=page.Replace("<script>","<script>window.diagnostic=[];window.addEventListener('error',e=>window.diagnostic.push(e.message+' '+e.lineno));window.addEventListener('unhandledrejection',e=>window.diagnostic.push(String(e.reason)));</script><script>");
            page=page.Replace("</body>","<script>"+Entry.Html("tests")+"</script></body>");
#endif
            core.NavigateToString(page);
            browser.Focus();
        }catch(Exception e){Entry.Error(e);Close();}
    }
    bool OpenPractice(){
#if CHECK
        throw new InvalidOperationException("离线检查不会启动其他软件。");
#else
        if(capture!=null||RefreshPresence())throw new InvalidOperationException("请先退出游戏并停止录制，再启动手柄训练。");
        string path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"PulseRange.exe");
        if(!File.Exists(path)||!Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("practiceDigest"))
            throw new FileNotFoundException("请使用包含脉场的完整压缩包，或单独打开脉场 PulseRange.exe。");
        if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new IOException("训练程序必须是原目录中的普通文件。");
        // Refuse arbitrary paths or arguments. Hold the file read-only until
        // the OS has created the exact process image we just verified.
        using(var input=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var hash=System.Security.Cryptography.SHA256.Create()){
            if(input.Length<200000||input.Length>10485760||!String.Equals(Entry.Html("practiceDigest"),BitConverter.ToString(hash.ComputeHash(input)).Replace("-",""),StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("训练程序与当前版本不匹配。请重新解压同一版本的完整包。");
            using(var target=Process.Start(new ProcessStartInfo(path){WorkingDirectory=Path.GetDirectoryName(path),UseShellExecute=false})){
                return target!=null;
            }
        }
#endif
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e) {
#if CHECK
        if(e.Source!="about:blank")File.AppendAllText("trace.txt","source "+e.Source.Substring(0,Math.Min(60,e.Source.Length))+"\r\n");
#endif
        if(e.Source!="about:blank")return;
        int id=0;
        try{
            var req=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            id=Convert.ToInt32(req["id"]);
            string cmd=(string)req["cmd"];
            object result=null;
            switch(cmd){
                case "motionGet":result=ReadMotion();break;
                case "motionSave":result=SaveMotion((string)req["value"]);break;
                case "recordingSetup":{
                    string place=ClipDir;
                    result=await Task.Run(()=>RecordingSetup(place));break;
                }
                case "gamePresent":result=RefreshPresence();break;
                case "openPractice":result=OpenPractice();break;
                case "trayMinimize":HideToTray();result=true;break;
                case "clipStars":result=ClipStars(req);break;
                case "clipPins":{
                    if(Convert.ToInt32(req["slot"])!=active)throw new Exception("档案已切换。");
                    string name=(string)req["name"];
                    if(req.ContainsKey("at"))
                        result=ClipBuffer.UserPins(ClipDir,name,Convert.ToInt32(req["at"]),(bool)req["add"],(string)req["expected"]);
                    else result=ClipBuffer.UserPins(ClipDir,name);
                    break;
                }
                case "clipCues":{
                    if(Convert.ToInt32(req["slot"])!=active)throw new Exception("档案已切换。");
                    result=ClipBuffer.Markers(ClipDir,(string)req["name"]);break;
                }
                case "inboxChoose":result=ChooseInbox(Convert.ToInt32(req["slot"]));break;
                case "inboxStop":StopInbox();result=InboxState();break;
                case "inboxState":result=InboxState();break;
                case "inboxNext":result=await NextInbox(Convert.ToInt32(req["slot"]));break;
#if CHECK
                case "inboxSample":{
                    string name=(string)req["name"];
                    if(inbox==null||!PhotoPath(name))throw new Exception("Invalid fixture.");
                    File.WriteAllBytes(Path.Combine(inbox.Path,name),Convert.FromBase64String((string)req["raw"]));break;
                }
#endif
                case "liveAccess":
                    if(req.ContainsKey("enabled"))SetLiveAccess((bool)req["enabled"],req.ContainsKey("hud")?(bool?)req["hud"]:null);
                    result=liveAllowed;break;
                case "communityLoad":result=Community(null);break;
                case "communitySave":result=Community((string)req["raw"]);break;
                case "updateSettings":result=releases.Settings(req);break;
                case "updateCheck":
                    if(capture!=null||RefreshPresence())throw new Exception("请退出游戏和录制后再检查更新。");
                    result=await releases.Check(req);break;
                case "updateOpen":result=releases.Open((bool)req["project"]);break;
                case "gpuNames":result=VideoEngines.Names();break;
                case "amdTest":
                    if(playing||capture!=null&&capture.Clips!=null&&capture.Clips.Active)throw new Exception("请在游戏外、未录制时自检。");
                    int quality=Convert.ToInt32(req["level"]);
                    result=await Task.Run(()=>VideoEngines.TestAmd(quality));break;
                case "mapAlert":
                    if(active==Convert.ToInt32(req["slot"]))ShowMapAlert((string)req["text"]);break;
                case "betaCopy":{
                    string feedback=(string)req["text"];
                    if(String.IsNullOrWhiteSpace(feedback)||feedback.Length>2600)throw new Exception("请先核对反馈内容。");
#if !CHECK
                    Clipboard.SetText(feedback);
#endif
                    result=true;break;
                }
                case "budget":{
                    // Query only this WebView environment, only while the user
                    // is inspecting the performance panel. Never poll game processes.
                    var webIds=new List<int>();
                    if(!playing&&browser.CoreWebView2!=null)try{
                        foreach(var p in browser.CoreWebView2.Environment.GetProcessInfos())
                            if(!webIds.Contains(p.ProcessId))webIds.Add(p.ProcessId);
                    }catch(Exception ex){Debug.WriteLine(ex.Message);}
                    result=budget.Read(req.ContainsKey("enabled")?(bool?)Convert.ToBoolean(req["enabled"]):null,webIds);
                    break;
                }
#if CHECK
                case "guardVerify":result=Budget.Verify();break;
#endif
                case "hudConfig":{
                    if(req.ContainsKey("enabled")&&(bool)req["enabled"])RequireLive();
                    if(req.ContainsKey("enabled"))overlay.Set(!liveAllowed&&req.ContainsKey("onlyLayout")&&(bool)req["onlyLayout"]?overlay.SavedEnabled:(bool)req["enabled"],Convert.ToInt32(req["anchor"]),Convert.ToInt32(req["opacity"]),true,req.ContainsKey("secondary")&&(bool)req["secondary"],req.ContainsKey("layout")?(int?)Convert.ToInt32(req["layout"]):null);
                    result=overlay.Options();break;
                }
                case "hudPreview":result=GameOverlay.Previews();break;
                case "hudResult":{
                    if(capture!=null&&active==Convert.ToInt32(req["slot"])&&capture.Run==Convert.ToInt32(req["run"])){
                        int delta=Convert.ToInt32(req["rp"]);
                        if(delta>=-2500&&delta<=2500)overlay.Notify((delta>0?"+":"")+delta+" RP · "+((bool)req["flash"]?"单帧待核":(bool)req["review"]?"待核对":"已记录"));
                    }
                    break;
                }
                case "hudStats":
                    if(active==Convert.ToInt32(req["slot"]))overlay.Stats(Convert.ToInt32(req["games"]),Convert.ToInt32(req["kills"]),req["rp"]==null?(int?)null:Convert.ToInt32(req["rp"]));
                    break;
                case "directTest":
                    result=await PublicData.Probe(Convert.ToInt32(req["index"]));break;
                case "videoAvailable":result=ClipBuffer.EncoderPath()!=null;break;
#if CHECK
                case "desktopFixture":
                    fixture.Bounds=(bool)req["full"]?Screen.FromHandle(fixture.Handle).Bounds:new Rectangle(0,0,1920,1080);fixture.Refresh();
                    break;
                case "hudFull":{
                    var initial=fixture.Bounds;
                    try{
                        fixture.Bounds=Screen.FromHandle(fixture.Handle).Bounds;
                        fixture.Refresh();
                        result=overlay.VerifyScreen(fixture.Handle);
                    }finally{fixture.Bounds=initial;fixture.Refresh();}
                    break;
                }
                case "hudCheck":result=overlay.Verify(fixture.Handle);break;
#endif
                case "calendar":result=await PublicData.Fetch(Convert.ToInt32(req["index"]));break;
                case "calendarLink":{
                    var pageUrl=PublicData.Page(Convert.ToInt32(req["index"]));
#if CHECK
                    result=pageUrl;
#else
                    Process.Start(new ProcessStartInfo(pageUrl){UseShellExecute=true});
#endif
                    break;
                }
                case "eventCache":{
                    string file=CacheFile("events-v1");
                    if(req.ContainsKey("value"))SaveBoard("events-v1",(string)req["value"]);
                    else result=File.Exists(file)&&new FileInfo(file).Length<20000?File.ReadAllText(file):"";
                    break;
                }
                case "calendarCache":{
                    string f=CacheFile("calendar-v1");
                    if(req.ContainsKey("value"))SaveBoard("calendar-v1",(string)req["value"]);
                    else result=File.Exists(f)&&new FileInfo(f).Length<=450000?File.ReadAllText(f):"";
                    break;
                }
                case "broadcast":{
                    int idx=Convert.ToInt32(req["index"]);
                    result=MatchViewer.Url(idx);
#if !CHECK
                    if(req.ContainsKey("outside")&&Convert.ToBoolean(req["outside"]))MatchViewer.External(idx);
                    else if(viewer==null||viewer.IsDisposed){
                        viewer=new MatchViewer(root,idx);viewer.Show();
                    }else viewer.Play(idx);
#endif
                    break;
                }
                case "algsSchedule":
#if CHECK
                    result=File.Exists("multi.html")?File.ReadAllText("multi.html"):"";
#else
                    result=await MatchViewer.Schedule();
#endif
                    break;
                case "load":result=store.Read();break;
                case "ladderCache":result=CachedBoards();break;
                case "copyChallenge":{
                    string code=(string)req["code"];
                    if(code==null||code.Length!=23||!System.Text.RegularExpressions.Regex.IsMatch(code,@"\AY4(?:-[0-9A-HJKMNP-TV-Z]{6}){3}\z"))throw new InvalidDataException("题码格式异常。");
#if !CHECK
                    Clipboard.SetText(code);
#endif
                    result=true;break;
                }
                case "copyReport":{
                    string b64=(string)req["image"];
                    if(String.IsNullOrEmpty(b64)||b64.Length>2600000||!b64.StartsWith("iVBORw0KGgo"))throw new InvalidDataException("分享卡格式异常");
                    using(var ms=new MemoryStream(Convert.FromBase64String(b64))){
                        var bytes=ms.ToArray();
                        if(bytes.Length<32||BitConverter.ToString(bytes,16,8)!="00-00-04-38-00-00-02-30")throw new InvalidDataException("分享卡尺寸异常");
                        using(var report=new Bitmap(ms)){
                            if(report.Width!=1080||report.Height!=560)throw new InvalidDataException();
#if CHECK
                            report.Save("report.png",System.Drawing.Imaging.ImageFormat.Png);
#else
                            Clipboard.SetImage(report);
#endif
                        }
                    }
                    break;
                }
                case "saveLadder":SaveBoard((string)req["source"],(string)req["text"]);break;
                case "ladder":
                    string source=(string)req["source"];
                    int part=req.ContainsKey("page")?Convert.ToInt32(req["page"]):1;
#if CHECK
                    string local=source=="all"?"cap":"rank"+source;
                    if(source!="all"&&source!="PC"&&source!="PS4"&&source!="X1")throw new Exception("Invalid source");
                    var example=Path.Combine("ladder",local+".html");
                    string sample=req.ContainsKey("testData")?(string)req["testData"]:File.ReadAllText(example);
                    result=Ladder.Parse(source,sample,part);
#else
                    result=await Ladder.Fetch(source,part);
#endif
                    break;
                case "ladderSite":
                    string address=Ladder.Page((string)req["source"]);
#if CHECK
                    result=address;
#else
                    Process.Start(new ProcessStartInfo(address){UseShellExecute=true});
#endif
                    break;
                case "ladderAuto":
                    var preference=Path.Combine(root,"ladder-preference.txt");
                    if(req.ContainsKey("enabled"))File.WriteAllText(preference,(bool)req["enabled"]?"on":"off");
                    result=!File.Exists(preference)||File.ReadAllText(preference)!="off";
                    break;
                case "syncRank":result=await SyncRank(req);break;
                case "forgetRank":
                    if(Convert.ToInt32(req["slot"])!=active)throw new Exception("档案已切换。");
                    store.ForgetKey();break;
                case "rankSource":
                    var sources=new []{"https://apexlegendsstatus.com","https://apexlegendsapi.com/","https://www.apexbantracker.com/docs/api"};
                    Process.Start(new ProcessStartInfo(sources[Convert.ToInt32(req["index"])]){UseShellExecute=true});break;
                case "gamesList":result=global::Capture.WindowsList();break;
                case "watch":result=StartWatching((string)req["key"],Convert.ToInt32(req["slot"]),Convert.ToInt32(req["run"]),(bool)req["economy"],req.ContainsKey("clips")?req["clips"] as Dictionary<string,object>:null,req.ContainsKey("packOnly")&&(bool)req["packOnly"],req.ContainsKey("ranked")&&(bool)req["ranked"]);break;
                case "clipMark":
                    result=capture!=null&&Convert.ToInt32(req["slot"])==active&&capture.Run==Convert.ToInt32(req["run"])&&capture.SaveClip(Convert.ToInt32(req["reason"]),req.ContainsKey("age")?Convert.ToInt32(req["age"]):0);break;
                case "clipBuffer":result=capture!=null&&capture.Clips!=null?capture.Clips.Stats():null;break;
                case "clipRank":result=await ReplayRank(req);break;
                case "clipSlice":result=await ExportSlice(req);break;
                case "clipSliceCancel":CancelCut();result=true;break;
                case "clipList":{
                    string dir=ClipDir;
                    result=await Task.Run(()=>ClipBuffer.Library(dir));break;
                }
                case "clipTrash":{
                    if(Convert.ToInt32(req["slot"])!=active)throw new Exception("档案已切换。");
                    string dir=ClipDir,name=(string)req["name"];
                    result=await Task.Run(()=>ClipBuffer.Trash(dir,name));
                    break;
                }
                case "clipOpen":{
                    if(Convert.ToInt32(req["slot"])!=active)throw new Exception("档案已切换。");
                    string name=(string)req["name"];
                    if(!ClipBuffer.Valid(name))throw new Exception("片段名称无效。");
                    string path=Path.Combine(ClipDir,name);
                    if(!File.Exists(path))throw new Exception("文件已移走，请刷新列表。");
#if CHECK
                    result=path;
#else
                    Process.Start(new ProcessStartInfo(path){UseShellExecute=true});
#endif
                    break;
                }
                case "clipFolder":
                    Directory.CreateDirectory(ClipDir);
#if !CHECK
                    Process.Start("explorer.exe","\""+ClipDir+"\"");
#endif
                    break;
                case "packSleep":
                    if(capture!=null&&capture.PackOnly&&capture.Run==Convert.ToInt32(req["run"])&&active==Convert.ToInt32(req["slot"]))capture.PackSleep((bool)req["sleep"]);
                    break;
                case "confirmNext":
                    if(capture!=null&&capture.Run==Convert.ToInt32(req["run"])&&active==Convert.ToInt32(req["slot"]))capture.ConfirmNext(req.ContainsKey("summary")&&true.Equals(req["summary"]));
                    break;
                case "captureDrained":
                    if(draining!=null&&Convert.ToInt32(req["serial"])==drainSerial&&Convert.ToInt32(req["slot"])==active)
                        draining.TrySetResult((bool)req["ok"]);
                    break;
                case "unwatch":result=await FinishWatching();break;
                case "client":result=await ClientCommand(req);break;
                case "rememberView":result=RememberView(req);break;
                case "accountMeta":result=EditLocalAccount(req);break;
                case "accountPreview":result=await InspectAccount(req);break;
                case "accountReset":result=ChangeAccountData(req);break;
                case "accountMove":result=MoveLocalResult(req);break;
                case "start":result=OpenProfile(master.Last());break;
                case "switch":result=OpenProfile(Convert.ToInt32(req["slot"]));break;
                case "register":result=OpenProfile(master.Register(Player.From(req)));break;
                case "save":
                    if(Convert.ToInt32(req["slot"])!=active)throw new Exception("档案已切换，请重新打开记录。");
                    if(req.ContainsKey("draftEpoch")){
                        if(Convert.ToInt32(req["draftEpoch"])!=memoryEpoch)throw new Exception("档案已改变，请重新打开草稿。");
                        FlushViews(true);
                    }
                    result=store.Write(req);break;
                case "playerSite":
                    var dest=Player.From(req).Website((bool)req["recent"]);
#if CHECK
                    result=dest;
#else
                    if(lookupViewer!=null&&!lookupViewer.IsDisposed)lookupViewer.Close();
                    lookupViewer=new MatchViewer(root,0,dest);lookupViewer.Show();
#endif
                    break;
                case "queryPlayer":
#if CHECK
                    result=Player.FormatResponse((string)req["op"],(string)req["fixture"]);
#else
                    result=await Player.From(req).Fetch((string)req["token"],(string)req["op"]);
#endif
                    break;
                case "infoSite":
                    var info=new []{"https://apexlegendsapi.com/documentation","https://www.apexbantracker.com/docs/api","https://help.ea.com/zh-hant/articles/apex-legends/play-by-the-rules/"};
                    Process.Start(new ProcessStartInfo(info[Convert.ToInt32(req["index"])]){UseShellExecute=true});
                    break;
                case "ocr":result=await Scanner.Read((string)req["image"]);break;
                case "folder":Process.Start("explorer.exe","\""+root+"\"");break;
                case "link":Process.Start(new ProcessStartInfo(sites[Convert.ToInt32(req["index"])]){UseShellExecute=true});break;
                case "license":result=Entry.Html("license")+"\n\n"+Entry.Html("notice");break;
                case "export":
                    await Task.Yield();
                    bool csv=(string)req["format"]=="csv";
                    using(var dlg=new SaveFileDialog()){
                        dlg.Filter=csv?"CSV 表格|*.csv":"JSON 备份|*.json";
                        dlg.FileName=(req.ContainsKey("leaderboard")?"跃点-公开榜单-":"跃点-")+DateTime.Now.ToString("yyyyMMdd-HHmm")+(csv?".csv":".json");
                        dlg.OverwritePrompt=true;
                        if(dlg.ShowDialog(this)==DialogResult.OK){
                            File.WriteAllText(dlg.FileName,(string)req["text"],new UTF8Encoding(csv));
                            result=true;
                        }
                    }
                    break;
#if CHECK
                case "sampleWindow":
                    if(fixture!=null)fixture.Close();
                    fixture=new DemoScreen();fixture.Show();
                    result=fixture.Handle.ToInt64().ToString();break;
                case "matchScene":fixture.Stage=(string)req["text"];fixture.Band=Convert.ToInt32(req["band"]);fixture.Refresh();break;
                case "clipScene":fixture.SetScene((bool)req["bad"]);break;
                case "packScene":fixture.PackText=(string)req["text"];fixture.Refresh();break;
                case "showResult":fixture.Results=true;fixture.Refresh();break;
                case "closeSample":fixture.Close();RefreshPresence();break;
                case "minimizeSample":fixture.WindowState=FormWindowState.Minimized;result=RefreshPresence();break;
                case "trace":File.AppendAllText("trace.txt",(string)req["line"]+"\r\n");break;
                case "shot":
                    await Task.Delay(320);
                    using(var stream=File.Create((string)req["name"]+".png"))await browser.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
                    break;
                case "resize":ClientSize=new Size(Convert.ToInt32(req["w"]),Convert.ToInt32(req["h"]));break;
                case "checkDrain":result=await DrainCapture();break;
                case "finish":BeginInvoke(new Action(Close));return;
#endif
                default:throw new ArgumentException("未知操作");
            }
            Send(new {id=id,result=result});
        }catch(Exception err){Send(new {id=id,error=err.Message});}
    }
    void Send(object value){
        if(!browser.IsDisposed && browser.CoreWebView2!=null)browser.CoreWebView2.PostWebMessageAsJson(json.Serialize(value));
    }
    string CacheFile(string key){
        if(key=="events-v1")return Path.Combine(root,"Rankings","events-v1.json");
        if(key=="calendar-v1")return Path.Combine(root,"Rankings","calendar-v1.json");
        if(!new[]{"PC","PS4","X1","SWITCH","all"}.Contains(key))throw new Exception("无效的榜单。");
        return Path.Combine(root,"Rankings",key+".json");
    }
    object CachedBoards(){
        var cache=new Dictionary<string,string>();
        foreach(var key in new[]{"PC","PS4","X1","SWITCH","all"}){
            var file=CacheFile(key);
            try{
                if(File.Exists(file)&&new FileInfo(file).Length<=1000000)cache[key]=File.ReadAllText(file);
            }catch(IOException){}catch(UnauthorizedAccessException){}
        }
        string seed=Assembly.GetExecutingAssembly().GetManifestResourceNames().Contains("boards")?Entry.Html("boards"):"{}";
        return new {seed=seed,cache=cache};
    }
    void SaveBoard(string key,string text){
        if(text.Length>450000||Encoding.UTF8.GetByteCount(text)>1000000)throw new Exception("榜单文件过大。");
        var file=CacheFile(key);
        Directory.CreateDirectory(Path.GetDirectoryName(file));
        var tmp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            File.WriteAllText(tmp,text,new UTF8Encoding(false));
            if(File.Exists(file))File.Replace(tmp,file,null);else File.Move(tmp,file);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
}
