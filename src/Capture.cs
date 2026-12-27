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
    readonly QuickCorner corner=new QuickCorner();
    IDirect3DDevice MakeDevice() {
        IntPtr raw=IntPtr.Zero,context=IntPtr.Zero,dxgi=IntPtr.Zero,dev=IntPtr.Zero;
        uint level;
        try{
            Marshal.ThrowExceptionForHR(D3D11CreateDevice(IntPtr.Zero,1,IntPtr.Zero,32,IntPtr.Zero,0,7,out raw,out level,out context));
            var iid=new Guid("54ec77fa-1377-44e6-8c32-88fd5f44c84c");
            Marshal.ThrowExceptionForHR(Marshal.QueryInterface(raw,ref iid,out dxgi));
            Marshal.ThrowExceptionForHR(CreateDirect3D11DeviceFromDXGIDevice(dxgi,out dev));
            if(Ranked&&!PackOnly)corner.Open(raw,context);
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
    volatile bool stopped,ending;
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
    volatile bool watching,transition;
    long fastUntil,nextTransitionRefresh;
    bool ShortWindow(long now){return !anchored&&now<fastUntil&&!pressured&&!PackOnly;}
    bool anchored;
    int requestBand;
    // Separate small, recoverable bursts from sustained readback pressure.
    // This scheduler cannot request a frame; it only delays existing probes.
    sealed class CornerSchedule {
        public long ResumeAt, Earliest;
        long priorStall=-15000,expire;
        int slow,clusters;
        public void Observe(bool ok,long start,long end,bool economy){
            long cost=end-start;
            bool stall=cost>=35,repeat=stall&&start-priorStall<5000;
            if(stall)priorStall=end;
            if(!ok||cost>=180||repeat){
                ResumeAt=end+15000;slow=clusters=0;
                return;
            }
            if(cost<(economy?7:10)){
                if(slow>0)--slow;
                return;
            }
            Earliest=end+(economy?190:98);
            if(++slow<3)return;
            slow=0;
            if(end>=expire)clusters=0;
            expire=end+12000;
            ++clusters;
            // Three 7 ms copies during a scene cut should not suppress
            // the only scorecard for 15 seconds. Require repeated clusters.
            if(clusters==1)Earliest=end+(economy?245:155);
            else ResumeAt=end+(clusters==2?1800:15000);
        }
#if CHECK
        public static void Validate(){
            foreach(bool eco in new[]{false,true}){
                var c=new CornerSchedule();
                int limit=eco?7:10;
                for(int i=0;i<18;i++)c.Observe(true,i*100,i*100+limit-1,eco);
                if(c.Earliest!=0||c.ResumeAt!=0)throw new Exception("Unexpected throttle under budget");
                for(int i=0;i<3;i++)c.Observe(true,2000+i*220,2000+i*220+limit,eco);
                if(c.Earliest<=2440+limit||c.Earliest>2700||c.ResumeAt!=0)throw new Exception("Short hitch recovery");
                for(int i=0;i<3;i++)c.Observe(true,2800+i*220,2800+i*220+limit,eco);
                if(c.ResumeAt!=3240+limit+1800)throw new Exception("Repeated hitch throttle");
                for(int i=0;i<3;i++)c.Observe(true,5200+i*220,5200+i*220+limit,eco);
                if(c.ResumeAt!=5640+limit+15000)throw new Exception("Sustained load fallback");
                c=new CornerSchedule();
                c.Observe(true,0,36,eco);c.Observe(true,4700,4736,eco);
                if(c.ResumeAt!=19736)throw new Exception("Repeated stall fallback");
                c=new CornerSchedule();c.Observe(true,0,180,eco);
                if(c.ResumeAt!=15180)throw new Exception("Long stall fallback");
                c=new CornerSchedule();c.Observe(false,0,0,eco);
                if(c.ResumeAt!=15000)throw new Exception("Unsupported device fallback");
                c=new CornerSchedule();
                for(int j=0;j<2;j++)for(int i=0;i<3;i++)c.Observe(true,j*15000+i*240,j*15000+i*240+limit,eco);
                if(c.ResumeAt!=0)throw new Exception("Expired load should not throttle new match");
            }
        }
#endif
    }
    readonly CornerSchedule schedule=new CornerSchedule();
    long nextPeek,linger,nextCut,resetCuts;
    int cuts;
    volatile bool pressured;
    int Cadence{get{return PackOnly?(sleep?1950:economy?650:320):
        watching?(transition?(economy?72:42):(economy?114:58)):(economy?285:120);}}
    void WatchCorner(bool on){
        on=on&&corner.Available&&!stopped&&!pressured;
        bool fast=on&&ShortWindow(clock.ElapsedMilliseconds);
        if(watching==on&&transition==fast)return;
        transition=fast;watching=on;
        try{session.MinUpdateInterval=TimeSpan.FromMilliseconds(Cadence);}catch{}
    }
#if CHECK
    int peeks,whole,triggered,held;
    long spent;
    object Counters(){return new {peeks=peeks,whole=whole,triggered=triggered,held=held,spent=spent,available=corner.Available,resumeAt=schedule.ResumeAt,earliest=schedule.Earliest};}
#endif
    bool Changed(IDirect3DSurface surface,long now){
        RankHud.Reading small;
        bool bands=!anchored,changed,strokes;
        if(bands&&(now>=linger||cuts<=0))return false;
        // Time just the small read. A delayed callback or a frame waiting
        // behind OCR says nothing about the cost of copying the corner.
        long start=clock.ElapsedMilliseconds;
        bool ok=corner.TryRead(surface,w,h,bands,out small,out changed,out strokes);
        long end=clock.ElapsedMilliseconds;
        nextPeek=end+(transition?(economy?60:32):(economy?99:48));
        schedule.Observe(ok,start,end,economy);
        if(end<schedule.ResumeAt)WatchCorner(false);
#if CHECK
        peeks++;spent+=end-start;
#endif
        if(!ok)return false;
        if(!bands)return !corner.HasPanel||small!=null&&(lastBadge==null||small.rp!=lastBadge.rp);
        // The background can move just before the text arrives. Keep two
        // attempts for a new stroke pattern, even during the scene cooldown.
        // A short transition budget is replenished only after cooldown.
        if(!changed||((cuts<=2||now<nextCut)&&!corner.RepeatedStrokes&&!(transition&&strokes&&cuts>=2&&now>=nextCut)))return false;
        --cuts;
        nextCut=now+(transition?(strokes?(economy?135:78):(economy?225:138)):(strokes?(economy?210:120):(economy?380:215)));
        return true;
    }
    public void PackSleep(bool value){
        if(!PackOnly||stopped)return;
        sleep=value;
        Volatile.Write(ref due,clock.ElapsedMilliseconds+(sleep?8000:200));
        try{session.MinUpdateInterval=TimeSpan.FromMilliseconds(Cadence);}catch{}
    }
    bool configured;
    volatile bool economy;
    public void Conserve(bool protect){
        pressured=protect;
        if(protect&&watching)WatchCorner(false);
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
    public void ConfirmNext(bool summary=false){
        if(summary&&Ranked&&!PackOnly)Interlocked.Exchange(ref requestBand,1);
        long previous=Volatile.Read(ref due);
        Interlocked.Exchange(ref confirmFrame,1);
        long earlier=Volatile.Read(ref lastStart)+(PackOnly?(economy?340:215):watching?(economy?102:50):(economy?258:112));
        if(earlier<previous)Interlocked.CompareExchange(ref due,earlier,previous);
    }
    int w,h;
    readonly Action<object> callback;
    readonly Action<string> finished;
    const DirectXPixelFormat Format=DirectXPixelFormat.B8G8R8A8UIntNormalized;
    public Capture(Action<object> callback,Action<string> finished){this.callback=callback;this.finished=finished;}
    public void Start(string key,int run,bool lowPower){
#if CHECK
        CornerSchedule.Validate();
#endif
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
            if(!stopped&&!ending&&(!IsWindow(window)||!Eligible(Title(window))))finished("游戏窗口已关闭或发生变化，自动记录已停止。");
        },null,400,400);
    }
    void OnClosed(GraphicsCaptureItem sender,object args){if(!stopped&&!ending)finished("游戏窗口已关闭，自动记录已停止。");}
    // WGC owns its frame only inside Frame(). An abrupt change can arrive
    // while the previous OCR job is still pending. Hold at most one changed
    // bitmap in memory, never a stream of frames and never a file on disk.
    sealed class Shot {
        public SoftwareBitmap image;
        public long at;
        public bool quick;
    }
    readonly object passGate=new object();
    Shot queued;
    async void Frame(Direct3D11CaptureFramePool sender,object args){
        if(stopped||ending)return;
        if(Interlocked.CompareExchange(ref working,1,0)!=0){
            try{using(var ignored=sender.TryGetNextFrame()){} }catch{}
            return;
        }
        SoftwareBitmap image=null;
        try{
            bool quick=false;
            long now=clock.ElapsedMilliseconds;
            using(var frame=sender.TryGetNextFrame()){
                if(stopped||frame==null)return;
                lock(passGate){
                    if(stopped||queued!=null)return;
                    bool busy=reading!=0;
                    bool regular=!busy&&now>=Volatile.Read(ref due);
                    if(!regular&&(!watching||pressured||now<nextPeek||now<schedule.Earliest||now<schedule.ResumeAt))return;
                    if(busy&&(long)w*h>4200000)return;
                    if(!Eligible(Title(window))){finished("窗口标题已变化，已停止识别。");return;}
                    if(IsIconic(window)||frame.ContentSize.Width<360||frame.ContentSize.Height<240)return;
                    if(frame.ContentSize.Width!=w||frame.ContentSize.Height!=h){
                        if(busy)return;
                        var size=frame.ContentSize;w=size.Width;h=size.Height;
                        lastBadge=null;anchored=false;linger=fastUntil=0;WatchCorner(false);probe.Reset();sender.Recreate(device,Format,2,size);return;
                    }
                    if(!regular){
                        if(!Changed(frame.Surface,now))return;
                        quick=true;
                    }
#if CHECK
                    whole++;if(quick)triggered++;
#endif
                }
                image=await Scanner.WaitFor<SoftwareBitmap>(SoftwareBitmap.CreateCopyFromSurfaceAsync(frame.Surface));
            }
            Shot shot;
            lock(passGate){
                if(stopped||image==null||queued!=null)return;
                shot=new Shot{image=image,at=now,quick=quick};
                image=null;
                if(reading!=0){
                    queued=shot;
#if CHECK
                    held++;
#endif
                    return;
                }
                reading=1;
            }
            RunPasses(shot);
        }catch(Exception e){Failure(e);}
        finally{if(image!=null)image.Dispose();Interlocked.Exchange(ref working,0);}
    }
    async void RunPasses(Shot shot){
        while(shot!=null){
            try{
                Task work;
                lock(passGate){work=Inspect(shot);}
                if(work!=null)await work;
            }catch(Exception e){Failure(e);}
            finally{
                lock(passGate){
                    shot=queued;queued=null;
                    if(shot==null)reading=0;
                }
            }
        }
    }
    Task Inspect(Shot shot){
        var image=shot.image;
        long now=shot.at;
        bool quick=shot.quick;
        try{
            if(stopped||clock.ElapsedMilliseconds-now>2000)return null;
            Volatile.Write(ref due,now+(economy?1250:430));
            RankHud.Reading rpBadge=null;
            if(Ranked)try{rpBadge=badge.Read(image);}catch{/* Retain window OCR on unavailable bitmap planes. */}
            if(Ranked&&now<Volatile.Read(ref retryOCR)){BadgeOnly(rpBadge,now);return null;}
            SoftwareBitmap gray=null;
            if(!useOriginal)try{gray=SoftwareBitmap.Convert(image,BitmapPixelFormat.Gray8);}catch{useOriginal=true;}
            bool confirm=Interlocked.Exchange(ref confirmFrame,0)!=0;
            // Changing just the tiny badge can leave every motion sample
            // unchanged. Run the scene checks too (especially spectator).
            bool panel=Ranked&&(rpBadge!=null||badge.PanelFound);
            bool lost=anchored&&!panel;
            anchored=panel;
            bool shifted=rpBadge!=null&&(lastBadge==null||rpBadge.rp!=lastBadge.rp||
                 rpBadge.squads>=16&&rpBadge.squads>=lastBadge.squads+3);
            if(Ranked){
                bool requested=Interlocked.Exchange(ref requestBand,0)!=0;
                if(lost||requested){
                    linger=now+(economy?8500:11200);
                    if(now>=resetCuts){
                        cuts=economy?6:8;
                        // A late total often appears after the elimination card and its animation.
                        // Never boost regular play, the pressure fallback, or the pack observer.
                        if(!pressured&&now>=nextTransitionRefresh){
                            fastUntil=now+(economy?3550:4850);
                            nextTransitionRefresh=now+(economy?7900:6700);
                        }
                        resetCuts=now+(economy?5600:3900);
                    }
                }
                nextPeek=now+(ShortWindow(now)?(economy?60:32):(economy?99:48));
                WatchCorner(now>=schedule.ResumeAt&&(panel||now<linger&&cuts>0));
            }
            bool same=gray!=null&&!PackOnly&&!probe.Inspect(gray);
            if(watching&&!panel&&gray!=null)probe.SeedCorner(corner);
            if(same&&!confirm&&!shifted&&!lost&&!quick&&now-Volatile.Read(ref lastStart)<(economy?3600:1650)){
                gray.Dispose();
                Volatile.Write(ref due,now+(ShortWindow(now)?(economy?227:125):watching&&Clips==null?(economy?965:453):(economy?385:154)));
                return null;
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
            if(gray!=null)return Read(gray,now,rpBadge,lobbyCrop,quick);
            var original=image;image=null;
            return Read(original,now,rpBadge,lobbyCrop,quick);
        }finally{if(image!=null)image.Dispose();}
    }
    void Failure(Exception e){
        if(!stopped&&Interlocked.Increment(ref failures)>=3)finished("窗口识别中断。"+e.Message);
    }
    int passes;
    long nextRetry,nextFocus,nextLobby,retryOCR,nextLabels;
    int ocrFailures;
    void BadgeOnly(RankHud.Reading badgeReading,long now){
        lastBadge=badgeReading;anchored=false;WatchCorner(false);
        Volatile.Write(ref lastStart,now);
        Volatile.Write(ref due,now+(economy?1160:430));
        Interlocked.Exchange(ref confirmFrame,0);
        if(!stopped)callback(new {width=w,height=h,lines=new object[0],lag=clock.ElapsedMilliseconds-now,sampled=now,badge=badgeReading,badgeOnly=true});
    }
    async Task Read(SoftwareBitmap image,long now,RankHud.Reading rpBadge,byte[] lobbyCrop,bool quick){
        try{
            using(image){
                if(stopped)return;
                if(engine==null)engine=Scanner.CreateEngine();
                bool gray=!PackOnly&&image.BitmapPixelFormat==BitmapPixelFormat.Gray8;
                bool look=gray&&!economy&&Clips!=null&&Clips.AutoCues&&now>=nextFocus;
                probe.LobbyHint=false;
                probe.CheckRankLobby=Ranked&&rpBadge==null;
                probe.UsedLabels=false;
                probe.InspectLabels=gray&&!economy&&!PackOnly&&rpBadge==null&&!quick&&now>=nextLabels;
                var lines=await Scanner.Lines(image,engine,gray?probe:null,false,look);
                if(probe.UsedLabels)nextLabels=now+(clock.ElapsedMilliseconds-now>190?1600:380);
                probe.InspectLabels=false;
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
                    // Backstop a caption that appeared between narrow sample columns.
                    // Only after the panel is gone. Slow OCR and battery pressure take priority.
                    if(rpBadge==null&&ShortWindow(now)&&cost<(economy?97:110))
                        interval=Math.Min(interval,Math.Max(economy?300:164,3*cost));
                    // Reserve the extra work for the small probes. Stable
                    // gameplay needs no increase in full-frame OCR frequency.
                    if(watching&&rpBadge!=null&&Clips==null&&!quiet)interval=Math.Max(interval,economy?1460:571);
                }
                Volatile.Write(ref due,now+Math.Max(interval,cost+75));
                failures=ocrFailures=0;
                if(requestLobby||Volatile.Read(ref confirmFrame)!=0)ConfirmNext();
                if(!stopped)callback(new {width=image.PixelWidth,height=image.PixelHeight,lines=lines,lag=cost,sampled=now,focus=focus,badge=rpBadge,lobby=lobby,quick=quick
#if CHECK
                    ,costs=Counters()
#endif
                });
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
        }finally{if(lobbyCrop!=null)Array.Clear(lobbyCrop,0,lobbyCrop.Length);}
    }
    // A normal stop has a short, bounded drain. Access revocation and
    // account changes still dispose immediately and discard pending pixels.
    public async Task<bool> CompleteFrames(){
        if(stopped)return true;
        ending=true;
        long limit=clock.ElapsedMilliseconds+1450;
        while(!stopped&&(Volatile.Read(ref working)!=0||Volatile.Read(ref reading)!=0)){
            if(clock.ElapsedMilliseconds>=limit)return false;
            await Task.Delay(12);
        }
        // Let the UI process the frame callback before the stop response.
        await Task.Yield();
        return true;
    }
    public void Dispose(){
        if(stopped)return;stopped=true;
        if(windowCheck!=null)windowCheck.Dispose();
        if(Clips!=null)Clips.Dispose();
        if(item!=null)item.Closed-=OnClosed;
        if(pool!=null)pool.FrameArrived-=Frame;
        lock(passGate){
            if(queued!=null){queued.image.Dispose();queued=null;}
        }
        if(session!=null)session.Dispose();
        if(pool!=null)pool.Dispose();
        corner.Dispose();
        if(device!=null)device.Dispose();
    }
}
