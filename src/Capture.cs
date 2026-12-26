using System;
using System.Text;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Threading;
using System.Diagnostics;
using System.Threading.Tasks;
using Windows.Graphics.Capture;
using Windows.Graphics.DirectX;
using Windows.Graphics.DirectX.Direct3D11;
using Windows.Graphics.Imaging;

sealed class Capture : IDisposable {
    [ComImport,Guid("3628e81b-3cac-4c60-b7f4-23ce0e0c3356"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ICaptureInterop {
        [PreserveSig] int CreateForWindow(IntPtr hwnd,ref Guid iid,out IntPtr result);
        [PreserveSig] int CreateForMonitor(IntPtr monitor,ref Guid iid,out IntPtr result);
    }
    [DllImport("d3d11.dll")] static extern int D3D11CreateDevice(IntPtr adapter,int type,IntPtr module,uint flags,IntPtr levels,uint count,uint sdk,out IntPtr device,out uint feature,out IntPtr context);
    [DllImport("d3d11.dll")] static extern int CreateDirect3D11DeviceFromDXGIDevice(IntPtr dxgi,out IntPtr device);
    delegate bool EnumProc(IntPtr h,IntPtr p);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f,IntPtr p);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder text,int max);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    static string Title(IntPtr hwnd) {
        var b=new StringBuilder(200);
        GetWindowText(hwnd,b,b.Capacity);
        return b.ToString().Trim();
    }
    static bool Eligible(string s) {
#if CHECK
        return s=="Droplog OCR Fixture";
#else
        return Regex.IsMatch(s,@"^(?:Apex\s*Legends|Apex\s*英雄)(?:™|®)?(?:\s*[-–(]?\s*(?:DirectX|DX)\s*(?:11|12)(?:\s*Beta)?\)?)?$",RegexOptions.IgnoreCase);
#endif
    }
    public static bool GamePresent(){
        bool present=false;
        bool complete=EnumWindows((h,p)=>{
            if(IsWindowVisible(h)&&Eligible(Title(h))){present=true;return false;}
            return true;
        },IntPtr.Zero);
        return present||!complete;
    }
    public static object WindowsList() {
        var items=new List<object>();
        EnumWindows((h,p)=>{
            if(IsWindowVisible(h)){
                string t=Title(h);
                if(Eligible(t))items.Add(new {key=h.ToInt64().ToString(),name=t,paused=IsIconic(h)});
            }
            return true;
        },IntPtr.Zero);
        return items;
    }
    static IDirect3DDevice MakeDevice() {
        IntPtr raw=IntPtr.Zero,context=IntPtr.Zero,dxgi=IntPtr.Zero,dev=IntPtr.Zero;
        uint level;
        try{
            Marshal.ThrowExceptionForHR(D3D11CreateDevice(IntPtr.Zero,1,IntPtr.Zero,32,IntPtr.Zero,0,7,out raw,out level,out context));
            var iid=new Guid("54ec77fa-1377-44e6-8c32-88fd5f44c84c");
            Marshal.ThrowExceptionForHR(Marshal.QueryInterface(raw,ref iid,out dxgi));
            Marshal.ThrowExceptionForHR(CreateDirect3D11DeviceFromDXGIDevice(dxgi,out dev));
            return (IDirect3DDevice)Marshal.GetObjectForIUnknown(dev);
        }finally{
            if(dev!=IntPtr.Zero)Marshal.Release(dev);
            if(dxgi!=IntPtr.Zero)Marshal.Release(dxgi);
            if(context!=IntPtr.Zero)Marshal.Release(context);
            if(raw!=IntPtr.Zero)Marshal.Release(raw);
        }
    }
    static GraphicsCaptureItem ForWindow(IntPtr hwnd){
        var factory=(ICaptureInterop)WindowsRuntimeMarshal.GetActivationFactory(typeof(GraphicsCaptureItem));
        var guid=new Guid("79c3f95b-31f7-4ec2-a464-632ef5d30760");
        IntPtr ptr;
        Marshal.ThrowExceptionForHR(factory.CreateForWindow(hwnd,ref guid,out ptr));
        try{return (GraphicsCaptureItem)Marshal.GetObjectForIUnknown(ptr);}finally{Marshal.Release(ptr);}
    }
    IDirect3DDevice device;
    Direct3D11CaptureFramePool pool;
    GraphicsCaptureItem item;
    GraphicsCaptureSession session;
    Timer windowCheck;
    IntPtr window;
    int working,failures;
    volatile bool stopped;
    readonly Stopwatch clock=Stopwatch.StartNew();
    Windows.Media.Ocr.OcrEngine engine;
    long due,lastStart,nextTransition;
    RankHud.Reading lastBadge;
    int confirmFrame;
    readonly FrameProbe probe=new FrameProbe();
    public bool PackOnly,Ranked;
    readonly RankHud badge=new RankHud();
    volatile bool searchLobby;
    volatile bool sleep;
    int Cadence{get{return PackOnly?(sleep?1950:economy?650:320):(economy?285:120);}}
    public void PackSleep(bool value){
        if(!PackOnly||stopped)return;
        sleep=value;
        Volatile.Write(ref due,clock.ElapsedMilliseconds+(sleep?8000:200));
        try{session.MinUpdateInterval=TimeSpan.FromMilliseconds(Cadence);}catch{}
    }
    bool configured;
    volatile bool economy;
    public void Conserve(bool protect){
        bool next=protect||configured;
        if(next==economy||stopped)return;
        economy=next;
        try{session.MinUpdateInterval=TimeSpan.FromMilliseconds(Cadence);}catch{}
    }
    public ClipBuffer Clips;
    public string ReplayIssue {get;private set;}
    public bool SaveClip(int reason,int age=0){return Clips!=null&&Clips.Mark(reason,age);}
    public IntPtr Target{get{return window;}}
    public static bool Matches(IntPtr h){return h!=IntPtr.Zero&&IsWindowVisible(h)&&!IsIconic(h)&&Eligible(Title(h));}
    int reading;
    bool useOriginal;
    public int Run {get;private set;}
    // The parser requests just one fresh confirmation frame after a candidate.
    public void ConfirmNext(){
        long previous=Volatile.Read(ref due);
        Interlocked.Exchange(ref confirmFrame,1);
        long earlier=Volatile.Read(ref lastStart)+(PackOnly?(economy?340:215):(economy?258:112));
        if(earlier<previous)Interlocked.CompareExchange(ref due,earlier,previous);
    }
    int w,h;
    readonly Action<object> callback;
    readonly Action<string> finished;
    const DirectXPixelFormat Format=DirectXPixelFormat.B8G8R8A8UIntNormalized;
    public Capture(Action<object> callback,Action<string> finished){this.callback=callback;this.finished=finished;}
    public void Start(string key,int run,bool lowPower){
        Run=run;configured=economy=lowPower;
        window=new IntPtr(long.Parse(key));
        if(!IsWindowVisible(window)||!Eligible(Title(window)))throw new Exception("未找到所选的 Apex 窗口，请启动游戏后刷新列表。");
        if(IsIconic(window))throw new Exception("请先还原游戏窗口。");
        if(!GraphicsCaptureSession.IsSupported())throw new Exception("系统不支持 Windows 窗口捕获，请使用手动截图。");
        item=ForWindow(window);device=MakeDevice();
        w=item.Size.Width;h=item.Size.Height;
        item.Closed+=OnClosed;
        pool=Direct3D11CaptureFramePool.CreateFreeThreaded(device,Format,2,item.Size);
        session=pool.CreateCaptureSession(item);
        try{session.IsCursorCaptureEnabled=false;}catch{}
        try{session.MinUpdateInterval=TimeSpan.FromMilliseconds(Cadence);}catch{}
        pool.FrameArrived+=Frame;
        session.StartCapture();
        if(Clips!=null)try{
            Clips.Start(window);
        }catch(Exception err){
            ReplayIssue=err.Message;
            Clips.Dispose();Clips=null;
        }
        // Closed can arrive late after the compositor has stopped sending frames.
        windowCheck=new Timer(_=>{
            if(!stopped&&(!IsWindow(window)||!Eligible(Title(window))))finished("游戏窗口已关闭或发生变化，自动记录已停止。");
        },null,400,400);
    }
    void OnClosed(GraphicsCaptureItem sender,object args){if(!stopped)finished("游戏窗口已关闭，自动记录已停止。");}
    async void Frame(Direct3D11CaptureFramePool sender,object args){
        if(stopped)return;
        if(Interlocked.CompareExchange(ref working,1,0)!=0){
            // Discard stale frames while the previous OCR job is still pending.
            try{using(var ignored=sender.TryGetNextFrame()){} }catch{}
            return;
        }
        try{
            SoftwareBitmap image;
            bool ocr;
            long now=clock.ElapsedMilliseconds;
            using(var frame=sender.TryGetNextFrame()){
                if(stopped||frame==null)return;
                ocr=now>=Volatile.Read(ref due)&&Volatile.Read(ref reading)==0;
                if(!ocr)return;
                if(!Eligible(Title(window))){finished("窗口标题已变化，已停止识别。");return;}
                if(IsIconic(window)||frame.ContentSize.Width<360||frame.ContentSize.Height<240)return;
                if(frame.ContentSize.Width!=w||frame.ContentSize.Height!=h){
                    var size=frame.ContentSize;w=size.Width;h=size.Height;
                    lastBadge=null;probe.Reset();sender.Recreate(device,Format,2,size);return;
                }
                image=await Scanner.WaitFor<SoftwareBitmap>(SoftwareBitmap.CreateCopyFromSurfaceAsync(frame.Surface));
            }
            try{
                if(ocr&&!stopped){
                    Volatile.Write(ref due,now+(economy?1250:430));
                    RankHud.Reading rpBadge=null;
                    if(Ranked)try{rpBadge=badge.Read(image);}catch{/* Retain window OCR on unavailable bitmap planes. */}
                    if(Ranked&&now<Volatile.Read(ref retryOCR)){BadgeOnly(rpBadge,now);return;}
                    SoftwareBitmap gray=null;
                    if(!useOriginal)try{gray=SoftwareBitmap.Convert(image,BitmapPixelFormat.Gray8);}catch{useOriginal=true;}
                    bool confirm=Interlocked.Exchange(ref confirmFrame,0)!=0;
                    // Changing just the tiny badge can leave every motion sample
                    // unchanged. Run the scene checks too (especially spectator).
                    bool lost=lastBadge!=null&&rpBadge==null;
                    bool shifted=rpBadge!=null&&(lastBadge==null||rpBadge.rp!=lastBadge.rp||
                         rpBadge.squads>=16&&rpBadge.squads>=lastBadge.squads+3);
                    if(gray!=null&&!PackOnly&&!probe.Inspect(gray)&&!confirm&&!shifted&&!lost&&now-Volatile.Read(ref lastStart)<(economy?3600:1650)){
                        gray.Dispose();
                        Volatile.Write(ref due,now+(economy?385:154));
                        return;
                    }
                    lastBadge=rpBadge;
                    Volatile.Write(ref lastStart,now);
                    // One quick look after a badge disappears can catch a very
                    // short summary. Bound this even if the badge flickers.
                    if(lost&&now>=nextTransition){
                        nextTransition=now+(economy?9000:5000);
                        Interlocked.Exchange(ref confirmFrame,1);
                    }
                    byte[] lobbyCrop=null;
                    if(Ranked&&rpBadge==null&&searchLobby&&now>=nextLobby)
                        try{lobbyCrop=RankHud.LobbyCrop(image);}catch{}
                    if(gray!=null)Read(gray,now,rpBadge,lobbyCrop);
                    else{Read(image,now,rpBadge,lobbyCrop);image=null;}
                }
            }finally{if(image!=null)image.Dispose();}
        }catch(Exception e){Failure(e);}
        finally{Interlocked.Exchange(ref working,0);}
    }
    void Failure(Exception e){
        if(!stopped&&Interlocked.Increment(ref failures)>=3)finished("窗口识别中断。"+e.Message);
    }
    int passes;
    long nextRetry,nextFocus,nextLobby,retryOCR;
    int ocrFailures;
    void BadgeOnly(RankHud.Reading badgeReading,long now){
        lastBadge=badgeReading;
        Volatile.Write(ref lastStart,now);
        Volatile.Write(ref due,now+(economy?1160:430));
        Interlocked.Exchange(ref confirmFrame,0);
        if(!stopped)callback(new {width=w,height=h,lines=new object[0],lag=clock.ElapsedMilliseconds-now,badge=badgeReading,badgeOnly=true});
    }
    async void Read(SoftwareBitmap image,long now,RankHud.Reading rpBadge,byte[] lobbyCrop){
        Interlocked.Exchange(ref reading,1);
        try{
            using(image){
                if(stopped)return;
                if(engine==null)engine=Scanner.CreateEngine();
                bool gray=!PackOnly&&image.BitmapPixelFormat==BitmapPixelFormat.Gray8;
                bool look=gray&&!economy&&Clips!=null&&Clips.AutoCues&&now>=nextFocus;
                probe.LobbyHint=false;
                probe.CheckRankLobby=Ranked&&rpBadge==null;
                var lines=await Scanner.Lines(image,engine,gray?probe:null,false,look);
                object lobby=null;
                bool requestLobby=false;
                if(Ranked&&rpBadge==null){
                    if(probe.LobbyHint&&!stopped){
                        if(lobbyCrop!=null){
                            try{lobby=await RankHud.ReadLobby(lobbyCrop,engine);}catch{}
                            nextLobby=now+(lobby!=null?0:economy?2400:1200);
                        }else if(!searchLobby)requestLobby=true;
                    }
                    searchLobby=probe.LobbyHint;
                }else searchLobby=false;
                object focus=null;
                if(look&&!probe.SkipFocus&&!stopped){
                    try{
                        focus=await probe.ReadBanner(engine);
                        if(focus!=null)nextFocus=now+620;
                    }catch{nextFocus=now+7000;}
                }
                // A busy backdrop can suppress every OCR line. Isolate bright HUD text on empty reads.
                if(!PackOnly&&!stopped&&(rpBadge==null||Clips!=null)&&now>=nextRetry&&((Array)lines).Length==0&&image.BitmapPixelFormat==BitmapPixelFormat.Gray8){
                    nextRetry=now+(economy?3000:1000);
                    if(probe.IsolateBrightText(image)){
                        lines=await Scanner.Lines(image,engine,!PackOnly&&image.BitmapPixelFormat==BitmapPixelFormat.Gray8?probe:null);
                        if(((Array)lines).Length>0)nextRetry=now;
                    }
                }
                // Avoid back-to-back full-window scans on a busy machine.
                long cost=clock.ElapsedMilliseconds-now;
                long interval;
                if(PackOnly)interval=sleep?8000:economy?Math.Max(2100,Math.Min(2450,5*cost)):Math.Max(1050,Math.Min(1350,3*cost));
                else {
                    bool quiet=passes++==0||probe.Still;
                    interval=economy?Math.Max(quiet?420:1210,Math.Min(2450,5*cost)):Math.Max(quiet?172:425,Math.Min(1450,3*cost));
                }
                Volatile.Write(ref due,now+Math.Max(interval,cost+75));
                failures=ocrFailures=0;
                if(requestLobby)ConfirmNext();
                if(!stopped)callback(new {width=image.PixelWidth,height=image.PixelHeight,lines=lines,lag=cost,focus=focus,badge=rpBadge,lobby=lobby});
            }
        }catch(Exception e){
            engine=null;probe.Reset();searchLobby=false;
            if(Ranked){
                // A missing OCR language pack or unsupported resolution must not
                // end the independent badge reader or the user's clip recorder.
                int n=++ocrFailures;useOriginal=n==1;
                Volatile.Write(ref retryOCR,now+(n<=1?1000:n==2?5000:20000));
                BadgeOnly(rpBadge,now);
            }else{useOriginal=true;Failure(e);}
        }finally{if(lobbyCrop!=null)Array.Clear(lobbyCrop,0,lobbyCrop.Length);Interlocked.Exchange(ref reading,0);}
    }
    public void Dispose(){
        if(stopped)return;stopped=true;
        if(windowCheck!=null)windowCheck.Dispose();
        if(Clips!=null)Clips.Dispose();
        if(item!=null)item.Closed-=OnClosed;
        if(pool!=null)pool.FrameArrived-=Frame;
        if(session!=null)session.Dispose();
        if(pool!=null)pool.Dispose();
        if(device!=null)device.Dispose();
    }
}
