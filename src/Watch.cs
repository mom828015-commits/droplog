using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Remote content has its own profile and never receives the dashboard's native bridge.
sealed class MatchViewer:Form {
    static readonly string[] names={
        "EA  ·  ALGS 多视角","Twitch  ·  PlayApex 主台","YouTube  ·  赛事直播",
        "YouTube  ·  全部回放","拉斯维加斯  ·  总决赛","拉斯维加斯  ·  第 2 日上半场",
        "拉斯维加斯  ·  第 1 日上半场","EA  ·  札幌冠军赛","虎牙  ·  APEX 赛事"
    };
    static readonly string[] links={
        "https://algs.ea.com/en/multiview",
        "https://www.twitch.tv/playapex",
        "https://www.youtube.com/@playapexesports/live",
        "https://www.youtube.com/@playapexesports/streams",
        "https://www.youtube.com/watch?v=PhvT9CeyARY",
        "https://www.youtube.com/watch?v=dWswcoT8E6E",
        "https://www.youtube.com/watch?v=FKywmk1FYw8",
        "https://algs.ea.com/en/year-6/champs-2027",
        "https://www.huya.com/657368"
    };
    internal static string Url(int index){
        if(index<0||index>=links.Length)throw new ArgumentException("请选择有效的赛事入口。");
        return links[index];
    }
    static bool Allowed(string text){
        Uri u;
        if(!Uri.TryCreate(text,UriKind.Absolute,out u)||u.Scheme!="https"||!u.IsDefaultPort||u.UserInfo.Length!=0)return false;
        switch(u.IdnHost){
            case "www.huya.com":case "huya.com":case "algs.ea.com":case "www.twitch.tv":case "twitch.tv":
            case "www.youtube.com":case "youtube.com":case "m.youtube.com":case "consent.youtube.com":return true;
            default:return false;
        }
    }
    internal static void External(int index){
        Process.Start(new ProcessStartInfo(Url(index)){UseShellExecute=true});
    }
    internal static Task<string> Schedule(){return PublicData.Read(Url(0));}
    readonly WebView2 view=new WebView2();
    readonly FlowLayoutPanel bar=new FlowLayoutPanel();
    readonly ComboBox channels=new ComboBox();
    readonly Label status=new Label();
    readonly string folder;
    readonly string profile;
    string CurrentUrl(){return profile??Url(channels.SelectedIndex);}
    bool Permitted(string text){
        if(profile==null)return Allowed(text);
        Uri u;
        return Uri.TryCreate(text,UriKind.Absolute,out u)&&u.Scheme=="https"&&u.IsDefaultPort&&u.UserInfo.Length==0&&
            (u.IdnHost=="apexlegendsstatus.com"||u.IdnHost=="apex.tracker.gg"||u.IdnHost=="tracker.gg");
    }
    bool ready,full;
    FormWindowState previous;
    Rectangle original;
    Button pin;
    int ScalePx(int n){return (int)Math.Round(n*DeviceDpi/96.0);}
    Button Command(string title,int width,Action run){
        var b=new Button{Text=title,Width=ScalePx(width),Height=ScalePx(31),TabStop=true,FlatStyle=FlatStyle.Flat,
            BackColor=Color.FromArgb(42,46,53),ForeColor=Color.White,Margin=new Padding(ScalePx(6),0,0,0)};
        b.FlatAppearance.BorderSize=0;
        b.Click+=(s,e)=>run();bar.Controls.Add(b);return b;
    }
    void Info(string msg){status.Text=msg;Text="跃点   /   "+channels.Text+(msg.Length==0?"":"     ·     "+msg);}
    void Fullscreen(bool value){
        if(full==value||IsDisposed||Disposing)return;
        full=value;
        if(value){
            previous=WindowState;
            original=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
            var area=Screen.FromControl(this).Bounds;
            WindowState=FormWindowState.Normal;bar.Visible=false;
            FormBorderStyle=FormBorderStyle.None;Bounds=area;
        }else{
            FormBorderStyle=FormBorderStyle.Sizable;Bounds=original;bar.Visible=true;
            if(previous==FormWindowState.Maximized)WindowState=previous;
        }
    }
    internal MatchViewer(string root,int index,string lookup=null){
        profile=lookup;folder=Path.Combine(root,lookup==null?"BroadcastDirect":"PlayerDirect");
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(17,20,24);ForeColor=Color.White;
        Font=new Font("Microsoft YaHei UI",9f);
        StartPosition=FormStartPosition.CenterScreen;
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        MinimumSize=new Size(Math.Min(area.Width,ScalePx(645)),Math.Min(area.Height,ScalePx(390)));
        Size=new Size(Math.Min(area.Width,ScalePx(1160)),Math.Min(area.Height,ScalePx(747)));
        view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=BackColor;view.AllowExternalDrop=false;
        bar.Dock=DockStyle.Top;bar.Height=ScalePx(49);bar.WrapContents=false;bar.Padding=new Padding(ScalePx(9));
        channels.DropDownStyle=ComboBoxStyle.DropDownList;channels.Width=ScalePx(238);channels.FlatStyle=FlatStyle.Flat;
        channels.BackColor=Color.FromArgb(36,41,47);channels.ForeColor=Color.White;
        channels.Margin=new Padding(0,ScalePx(2),ScalePx(4),0);
        if(lookup==null)channels.Items.AddRange(names);else channels.Items.Add("玩家查询  ·  直连");
        channels.SelectedIndex=index;channels.Enabled=lookup==null;
        channels.SelectedIndexChanged+=(s,e)=>Navigate();
        bar.Controls.Add(channels);
        Command("返回",54,()=>{if(ready&&view.CanGoBack)view.GoBack();});
        Command("刷新",54,()=>{if(ready)view.Reload();else Info("请重新打开窗口或用浏览器观看");});
        pin=Command("置顶",68,()=>{
            TopMost=!TopMost;pin.Text=TopMost?"取消置顶":"置顶";
            pin.ForeColor=TopMost?Color.FromArgb(255,85,97):Color.White;
        });
        Command("浏览器打开",101,()=>{
            try{if(profile==null)External(channels.SelectedIndex);else Process.Start(new ProcessStartInfo(profile){UseShellExecute=true});}catch{Info("请检查系统的默认浏览器");}
        });
        status.ForeColor=Color.FromArgb(186,196,205);status.AutoSize=true;status.Margin=new Padding(ScalePx(14),ScalePx(6),0,0);
        bar.Controls.Add(status);
        Controls.Add(view);Controls.Add(bar);
        Info("正在打开观赛窗口…");
        Shown+=Start;
#if CHECK
        ShowInTaskbar=false;Opacity=0;
#endif
    }
    internal void Play(int index){
        Url(index);
        if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
        if(index!=channels.SelectedIndex)channels.SelectedIndex=index;
        else if(ready&&(view.CoreWebView2.Source!=Url(index)||status.Text.StartsWith("连接失败")))Navigate();

#if !CHECK
        Activate();
#endif
    }
    void Navigate(){
        if(!ready)return;
        Fullscreen(false);
        Info("正在连接…");view.CoreWebView2.Navigate(CurrentUrl());
    }
    async void Start(object sender,EventArgs args){
        try{
            var options=new CoreWebView2EnvironmentOptions{AdditionalBrowserArguments="--no-proxy-server"};
            var env=await CoreWebView2Environment.CreateAsync(null,folder,options);
            if(IsDisposed||Disposing)return;
            await view.EnsureCoreWebView2Async(env);
            if(IsDisposed||Disposing)return;
            var core=view.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.DownloadStarting+=(s,e)=>e.Cancel=true;
            core.LaunchingExternalUriScheme+=(s,e)=>e.Cancel=true;
            core.NavigationStarting+=(s,e)=>{
                if(!Permitted(e.Uri)){e.Cancel=true;Info("请在浏览器中访问其他站点");return;}
                Info("正在连接 "+new Uri(e.Uri).Host+"…");
            };
            core.NewWindowRequested+=(s,e)=>{
                e.Handled=true;
                if(e.IsUserInitiated&&Permitted(e.Uri))core.Navigate(e.Uri);
                else if(e.IsUserInitiated)Info("请在浏览器中打开其他链接");
            };
            core.ContainsFullScreenElementChanged+=(s,e)=>Fullscreen(core.ContainsFullScreenElement);
            core.NavigationCompleted+=(s,e)=>{
                if(e.WebErrorStatus==CoreWebView2WebErrorStatus.OperationCanceled)return;
                if(profile!=null){Info(e.IsSuccess&&e.HttpStatusCode<400?"":"直连失败，可切换浏览器或查看本机档案");return;}
                Info((e.IsSuccess||e.HttpStatusCode==200)&&e.HttpStatusCode<400?"": "连接失败，请刷新、切换频道或使用浏览器");
            };
#if CHECK
            core.IsMuted=true;
            core.NavigationCompleted+=(s,e)=>{
                if(e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)
                    probe.TrySetResult(core.Source+" "+e.IsSuccess+" "+e.HttpStatusCode+" "+e.WebErrorStatus+" "+core.DocumentTitle);
            };
#endif
            ready=true;Navigate();
        }catch(Exception ex){
            if(!IsDisposed)Info("无法打开内置播放器，请用浏览器观看");
#if CHECK
            probe.TrySetResult(ex.Message);
#else
            Debug.WriteLine(ex.Message);
#endif
        }
    }
#if CHECK
    readonly TaskCompletionSource<string> probe=new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
    internal async Task<string> Probe(){
        Show();
        if(await Task.WhenAny(probe.Task,Task.Delay(15000))!=probe.Task)return "Timed out";
        var result=await probe.Task;
        if(ready&&!IsDisposed){
            await Task.Delay(3000);
            result+=" "+await view.CoreWebView2.ExecuteScriptAsync("JSON.stringify({title:document.title,video:[...document.querySelectorAll('video')].map(v=>[v.readyState,v.currentTime,v.duration,v.error?.code]),visible:document.body?.innerText.slice(0,150)})");
            var core=view.CoreWebView2;
            bool secure=!core.Settings.IsWebMessageEnabled&&!core.Settings.AreHostObjectsAllowed&&
                !Allowed("file:///temp/")&&!Allowed("https://algs.ea.com.example.org/")&&!Allowed("https://www.youtube.com@other.invalid/");
            var before=Bounds;
            Fullscreen(true);bool maximized=full&&!bar.Visible;Fullscreen(false);
            pin.PerformClick();bool pinned=TopMost;pin.PerformClick();
            result+=" isolated="+secure+" toolbar="+(maximized&&bar.Visible&&pinned&&!TopMost&&Bounds==before);
            if(channels.SelectedIndex==4){
                await Task.Delay(2200);
                result+=" t="+await core.ExecuteScriptAsync("document.querySelector('video')?.currentTime");
                var switched=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
                core.NavigationStarting+=(s,e)=>{if(e.Uri==Url(3))switched.TrySetResult(true);};
                Play(3);
                result+=" switch="+(await Task.WhenAny(switched.Task,Task.Delay(2500))==switched.Task);
            }
        }
        return result;
    }
#endif
}
