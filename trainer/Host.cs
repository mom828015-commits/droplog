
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
        ShowInTaskbar=false;Opacity=0;folder=Path.GetFullPath("practice-test");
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
                    if(Regex.IsMatch(key,@"^(?:index\.html|range\.css|(?:arena|app|sights|rig|anatomy|catalog|hardware|contact|mastery|debrief|sound|foley|armory|art|surface|foundry|figure|controls|simulation|settings|calibration|loadout|workshop|hud|three\.module\.min|three\.core\.min)\.js|THREE-LICENSE\.txt)$")){
                        var content=EntryPoint.Asset(key);
#if CHECK
                        if(key=="app.js")content=Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(content).Replace("/* QA_ENTRY */","let mock=blank();input.read=()=>{input.changed=input.prev.source!==mock.source||input.prev.slot!==mock.slot;const fresh={...mock};input.prev=fresh;mock.edge=0;return fresh};window.qaBridge={arena,sound,clip:()=>film,config,input,workshop,set,command,navigate,settings,home,frame,previewProfile,finish,pause,begin,resume,signature,play:mapPlay,Drill,Input,blank,B,fromProfile,sanitize,timing,history:()=>history,g:()=>game,view:()=>view,forcePlay:()=>{count=0},elapsed:()=>fps,link:q=>{mock={...blank(),...q}},pad:()=>p};"));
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
            Notice(new {kind="ready",version="2.5.1"});
        }
        else if(s=="fast"||s=="idle"){if(sampler!=null)sampler.FullRate=s=="fast";}
        else if(s=="full")ScreenMode();
        else if(s=="profile"||s=="repair"){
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
