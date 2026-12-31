using Microsoft.Win32;
using System.Security.Cryptography.X509Certificates;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;

using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Text.RegularExpressions;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class RangeWindow:Form {
    readonly WebView2 browser=new WebView2();
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly string folder;
    const string Origin="https://pulserange.localhost/";
    CoreWebView2SharedBuffer shared;
    PadSampler sampler;
    Rectangle restore;
    FormWindowState previous;
    bool fullscreen;
    public RangeWindow(){
        Text="脉场    /    PULSE RANGE     ·     手柄训练";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(15,18,22);
        MinimumSize=new Size(800,528);StartPosition=FormStartPosition.CenterScreen;
        var area=Screen.PrimaryScreen.WorkingArea;
        Size=new Size(Math.Min(1540,area.Width*87/100),Math.Min(940,area.Height*87/100));
        folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"PulseRange");
#if CHECK
        // Only the isolated harness drives this form. Do not take foreground focus.
        Enabled=false;ShowInTaskbar=false;Opacity=0;folder=Path.GetFullPath("practice-test");
        Size=new Size(1440,900);
#endif
        browser.Dock=DockStyle.Fill;browser.DefaultBackgroundColor=BackColor;
        Controls.Add(browser);
#if !CHECK
        Activated+=(s,e)=>{if(sampler!=null)sampler.Active=true;Notice(new {kind="focus"});};
        Deactivate+=(s,e)=>{if(sampler!=null)sampler.Active=false;Notice(new {kind="blur"});};
#endif
        Shown+=Start;
        FormClosing+=(s,e)=>{if(sampler!=null){sampler.Dispose();sampler=null;}
                             if(shared!=null){shared.Close();shared=null;}};
    }
    void Notice(object info){
        try{if(browser.CoreWebView2!=null)browser.CoreWebView2.PostWebMessageAsJson(json.Serialize(info));}catch{}
    }
    void ScreenMode(){
        if(!fullscreen){
            previous=WindowState;
            restore=previous==FormWindowState.Normal?Bounds:RestoreBounds;
            var b=Screen.FromControl(this).Bounds;
            WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=b;
        }else{
            FormBorderStyle=FormBorderStyle.Sizable;Bounds=restore;WindowState=previous;
        }
        fullscreen=!fullscreen;browser.Focus();Notice(new {kind="fullscreen",value=fullscreen});
    }
    async void Start(object sender,EventArgs args){
        try{
            var lib=Path.Combine(folder,"Runtime","1.0.4370.26");
            Directory.CreateDirectory(lib);
            var file=Path.Combine(lib,"WebView2Loader.dll");
            var buffer=EntryPoint.Asset("loader");
            if(!File.Exists(file)||!File.ReadAllBytes(file).SequenceEqual(buffer))File.WriteAllBytes(file,buffer);
            CoreWebView2Environment.SetLoaderDllFolderPath(lib);
            var options=new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --disable-features=msEdgeShoppingAssistant");
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(folder,"View"),options);
            await browser.EnsureCoreWebView2Async(env);
            if(IsDisposed)return;
            var core=browser.CoreWebView2;
            browser.AllowExternalDrop=false;
            var prefs=core.Settings;
            prefs.AreDefaultContextMenusEnabled=false;prefs.AreDevToolsEnabled=false;
            prefs.AreBrowserAcceleratorKeysEnabled=false;prefs.IsZoomControlEnabled=false;
            prefs.IsStatusBarEnabled=false;prefs.AreHostObjectsAllowed=false;
            core.NavigationStarting+=(s,e)=>{if(e.Uri!=Origin)e.Cancel=true;};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.DownloadStarting+=(s,e)=>e.Cancel=true;
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                var raw=e.Request.Uri;
                if(raw.StartsWith(Origin,StringComparison.Ordinal)){
                    string key=raw.Substring(Origin.Length);
                    if(key=="")key="index.html";
                    if(Regex.IsMatch(key,@"^(?:index\.html|range\.css|(?:arena|app|sights|rig|anatomy|catalog|hardware|contact|mastery|debrief|sound|foley|armory|art|surface|foundry|handling|dynamics|actions|exhibit|proof|controls|simulation|settings|calibration|scoreboard|native|loadout|workshop|hud|three\.module\.min|three\.core\.min)\.js|THREE-LICENSE\.txt)$")){
                        var content=EntryPoint.Asset(key);
#if CHECK
                        if(key=="app.js")content=Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(content).Replace("/* QA_ENTRY */","let mock=blank();input.read=()=>{input.changed=input.prev.source!==mock.source||input.prev.slot!==mock.slot;const fresh={...mock};if(fresh.source==='XInput'&&!fresh.micros)fresh.micros=Math.round(performance.now()*1000)>>>0;input.prev=fresh;mock.edge=0;return fresh};window.qaBridge={arena,sound,clip:()=>film,config,input,workshop,set,command,navigate,settings,home,frame,previewProfile,surveyProfile,finish,pause,begin,resume,signature,play:mapPlay,Drill,Input,blank,B,fromProfile,sanitize,timing,history:()=>history,g:()=>game,view:()=>view,forcePlay:()=>{count=0},elapsed:()=>fps,link:q=>{mock={...blank(),...q}},pad:()=>p};"));
#endif
                        string type=key.EndsWith(".html")?"text/html":key.EndsWith(".css")?"text/css":key.EndsWith(".js")?"text/javascript":"text/plain";
                        string policy="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; media-src blob:; frame-src 'none'; object-src 'none'; base-uri 'none'";
                        e.Response=env.CreateWebResourceResponse(new MemoryStream(content),200,"OK","Content-Type: "+type+"; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: "+policy);
                        return;
                    }
                }
                e.Response=env.CreateWebResourceResponse(new MemoryStream(new byte[0]),404,"Offline","Content-Type: text/plain");
            };
            core.WebMessageReceived+=Message;
#if CHECK
            core.IsMuted=true;
            core.NavigationCompleted+=async(s,e)=>{
                if(!e.IsSuccess){File.AppendAllText("qa.log","NAV "+e.WebErrorStatus+"\n");Close();return;}
                try{
                    var mounted=await core.ExecuteScriptAsync(Encoding.UTF8.GetString(EntryPoint.Asset("qa.js"))+";true");
                    if(mounted!="true"&&!IsDisposed){ File.AppendAllText("qa.log","FAILED window suite did not start\n");Close(); }
                }catch(Exception err){EntryPoint.Fail(err);}
            };
#endif
            core.Navigate(Origin);
        }catch(Exception err){EntryPoint.Fail(err);Close();}
    }
    void SendPad(){
        var core=browser.CoreWebView2;
        try{
            if(shared==null){
                shared=core.Environment.CreateSharedBuffer(2048);
                sampler=new PadSampler(shared.Buffer,Handle){Active=ContainsFocus||Focused};
            }
            core.PostSharedBufferToScript(shared,CoreWebView2SharedBufferAccess.ReadOnly,"{\"native\":true}");
        }catch{Notice(new {kind="webpad"});}
    }
    bool starting;
    async void LaunchClient(bool steam){
        if(starting)return;
        starting=true;
        bool ok=false;
        try{
#if CHECK
            await System.Threading.Tasks.Task.Yield(); // no launch in test builds
#else
            if(!ContainsFocus&&!Focused)return;
            var kind=steam?RangeClients.Steam:RangeClients.EA;
            string path=await System.Threading.Tasks.Task.Run(()=>RangeClients.Verified(kind));
            if(path==null||IsDisposed||(!ContainsFocus&&!Focused))return;
            var launch=new System.Diagnostics.ProcessStartInfo(path){
                UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(path),
                Arguments=steam?"-applaunch 1172470":""
            };
            using(var client=System.Diagnostics.Process.Start(launch))ok=client!=null;
#endif
        }catch{ok=false;}
        finally{
            starting=false;
            if(!IsDisposed)Notice(new {kind="rangeClient",ok=ok});
        }
    }
    // Only a fixed message vocabulary crosses the renderer boundary.
    void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!=Origin||IsDisposed)return;
        string s;
        try{s=e.TryGetWebMessageAsString();}catch{return;}
        if(s==null)return;
        if(s=="ready"){
#if CHECK
            shared=browser.CoreWebView2.Environment.CreateSharedBuffer(2048);
            System.Runtime.InteropServices.Marshal.Copy(new byte[2048],0,shared.Buffer,2048);
            PadSampler.WriteFixture(shared.Buffer);
            browser.CoreWebView2.PostSharedBufferToScript(shared,CoreWebView2SharedBufferAccess.ReadOnly,"{\"native\":true}");
#else
            SendPad();
#endif
            Notice(new {kind="ready",version="2.10.0"});
        }
        else if(s=="fast"||s=="idle"){if(sampler!=null)sampler.FullRate=s=="fast";}
        else if(s=="full")ScreenMode();
        else if(s=="rangeSteam"||s=="rangeEA")LaunchClient(s=="rangeSteam");
        else if(s=="survey"||s=="profile"||s=="repair"){
#if CHECK
            Notice(new {kind=s,values=new {gamepad_aim_speed=3,gamepad_aim_speed_ads_0=1,gamepad_look_curve=4}});
#else
            Notice(new {kind=s,values=ProfileSettings.Read()});
#endif
        }
        else if(s=="close")BeginInvoke(new Action(Close));
        else if(sampler!=null&&Regex.IsMatch(s,@"^slot[0-4]$"))sampler.Want=(int)(s[4]-'1');
#if CHECK
        else CheckCommand(s);
#endif
    }
#if CHECK
    async void CheckCommand(string s){
        try{
            if(s.StartsWith("qa:")){
                File.AppendAllText("qa.log",s.Substring(3)+Environment.NewLine);
            }else if(s=="narrow"){WindowState=FormWindowState.Normal;Size=new Size(930,622);}
            else if(s=="compact"){WindowState=FormWindowState.Normal;Size=new Size(800,528);}
            else if(s=="wide"){WindowState=FormWindowState.Normal;Size=new Size(1510,942);}
            else if(Regex.IsMatch(s,"^shot:[A-Za-z0-9_-]{1,33}$")){
                using(var f=File.Create(s.Substring(5)+".png")){
                    await browser.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
                }
                Notice(new {kind="shot",name=s.Substring(5)});
            }else if(s=="qaend")BeginInvoke(new Action(Close));
        }catch(Exception ex){EntryPoint.Fail(ex);BeginInvoke(new Action(Close));}
    }
#endif
}

// Same fixed-drive and Windows publisher checks as the launcher.
#if !CHECK
static class RangeClients {
    internal const string Steam="steam", EA="ea";
    static string Executable(string kind){
        if(kind==Steam)return "steam.exe";
        if(kind==EA)return "EADesktop.exe";
        throw new ArgumentException("不支持的客户端。");
    }
    static string Registered(string key,string name){
        try{return Registry.GetValue(key,name,"") as string;}catch{return null;}
    }
    static IEnumerable<string> Candidates(string kind){
        string exe=Executable(kind);
        if(kind==Steam){
            yield return Registered(@"HKEY_CURRENT_USER\Software\Valve\Steam","SteamExe");
            foreach(string dir in new[]{
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Valve\Steam","InstallPath"),
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\Valve\Steam","InstallPath"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),"Steam")})
                if(!String.IsNullOrEmpty(dir))yield return Path.Combine(dir,exe);
        }else{
            foreach(string dir in new[]{
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Electronic Arts\EA Desktop","InstallLocation"),
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\Electronic Arts\EA Desktop","InstallLocation"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"Electronic Arts\EA Desktop")})
                if(!String.IsNullOrEmpty(dir)){
                    yield return Path.Combine(dir,"EA Desktop",exe);
                    yield return Path.Combine(dir,exe);
                }
        }
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct FileInfoNative {
        public uint size;
        [MarshalAs(UnmanagedType.LPWStr)]public string path;
        public IntPtr file,subject;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Trust {
        public uint size;
        public IntPtr policy,sip;
        public uint ui,revocation,kind;
        public IntPtr target;
        public uint action;
        public IntPtr state,url;
        public uint flags,context;
        public IntPtr signature;
    }
    [DllImport("wintrust.dll",ExactSpelling=true,PreserveSig=true)]
    static extern int WinVerifyTrust(IntPtr window,ref Guid action,ref Trust data);
    static bool ValidSignature(string path){
        var info=new FileInfoNative{size=(uint)Marshal.SizeOf(typeof(FileInfoNative)),path=path};
        var ptr=Marshal.AllocHGlobal((int)info.size);
        try{
            Marshal.StructureToPtr(info,ptr,false);
            // WTD_UI_NONE | WTD_CHOICE_FILE, local Windows trust store only. Do not contact a login service.
            var data=new Trust{size=(uint)Marshal.SizeOf(typeof(Trust)),ui=2,kind=1,target=ptr,flags=0x1000|0x10};
            var id=new Guid("00aac56b-cd44-11d0-8cc2-00c04fc295ee");
            return WinVerifyTrust(new IntPtr(-1),ref id,ref data)==0;
        }finally{Marshal.DestroyStructure(ptr,typeof(FileInfoNative));Marshal.FreeHGlobal(ptr);}
    }
    static string Validate(string kind,string candidate){
        string exe=Executable(kind);
        if(String.IsNullOrWhiteSpace(candidate))return null;
        try{
            string path=candidate.Trim().Trim('"').Replace('/','\\');
            if(path.Length<4||!Char.IsLetter(path[0])||path[1]!=':'||path[2]!='\\'||path.IndexOf(':',2)>=0)return null;
            path=Path.GetFullPath(path);
            if(!Path.GetFileName(path).Equals(exe,StringComparison.OrdinalIgnoreCase)||
                new DriveInfo(Path.GetPathRoot(path)).DriveType!=DriveType.Fixed||!File.Exists(path))return null;
            if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0||!ValidSignature(path))return null;
            using(var cert=new X509Certificate2(X509Certificate.CreateFromSignedFile(path))){
                string who=cert.GetNameInfo(X509NameType.SimpleName,false);
                string[] publishers=kind==Steam?new[]{"Valve Corp.","Valve Corporation","Valve Corp"}:new[]{"Electronic Arts, Inc.","Electronic Arts Inc.","Electronic Arts Inc"};
                if(!publishers.Contains(who,StringComparer.OrdinalIgnoreCase))return null;
            }
            var ver=FileVersionInfo.GetVersionInfo(path);
            string name=ver.OriginalFilename??"";
            if(!String.IsNullOrWhiteSpace(name)&&!name.Equals(exe,StringComparison.OrdinalIgnoreCase)
                &&!name.Equals(Path.GetFileNameWithoutExtension(exe),StringComparison.OrdinalIgnoreCase))return null;
            return path;
        }catch{return null;}
    }

    internal static string Verified(string kind){
        foreach(string item in Candidates(kind)){
            string path=Validate(kind,item);
            if(path!=null)return path;
        }
        return null;
    }
}
#endif
