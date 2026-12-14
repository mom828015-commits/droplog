using System;
using System.Diagnostics;
using System.Threading;
using System.Runtime.InteropServices;

// Shared-mode Windows Audio Session API. Game recording never opens a render endpoint.
[ComVisible(true),Guid("41D949AB-9862-444A-80F6-C261334DA5EB"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioReady {
    [PreserveSig] int ActivateCompleted(IAudioOperation op);
}
[ComImport,Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioOperation {
    [PreserveSig] int GetActivateResult(out int hr,[MarshalAs(UnmanagedType.IUnknown)]out object result);
}
[ComVisible(true),Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAgileAudio {}
[ComVisible(true),ClassInterface(ClassInterfaceType.None)]
public sealed class AudioReady : IAudioReady,IAgileAudio {
    internal readonly ManualResetEventSlim ready=new ManualResetEventSlim(false);
    public int ActivateCompleted(IAudioOperation op){ready.Set();return 0;}
}
sealed class ReplayAudio : IDisposable {
    [StructLayout(LayoutKind.Sequential,Pack=2)]
    struct WaveFormat {
        public ushort tag,channels;
        public uint rate,bytes;
        public ushort align,bits,extra;
    }
    [StructLayout(LayoutKind.Explicit,Size=24)]
    struct Activation {
        [FieldOffset(0)]public ushort type;
        [FieldOffset(8)]public uint length;
        [FieldOffset(16)]public IntPtr blob;
    }
    [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
    [DllImport("Mmdevapi.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int ActivateAudioInterfaceAsync(string id,ref Guid iid,ref Activation value,IAudioReady handler,out IAudioOperation op);
    [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IEndpoints {
        void Enum();
        void Default(int flow,int role,out IEndpoint endpoint);
    }
    [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IEndpoint {
        void Activate(ref Guid iid,uint context,IntPtr unused,[MarshalAs(UnmanagedType.IUnknown)]out object client);
    }
    [ComImport,Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient {
        void Initialize(int mode,uint flags,long duration,long period,ref WaveFormat format,IntPtr session);
        void BufferSize();void Latency();void Padding();void Supported();void Format();void Period();
        void Start();void Stop();void Reset();void SetEventHandle(IntPtr handle);
        void GetService(ref Guid id,[MarshalAs(UnmanagedType.IUnknown)]out object service);
    }
    [ComImport,Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCapture {
        void GetBuffer(out IntPtr data,out uint frames,out uint flags,out ulong device,out ulong qpc);
        void ReleaseBuffer(uint frames);
        void GetNextPacketSize(out uint frames);
    }
    static void Release(object o){if(o!=null&&Marshal.IsComObject(o))Marshal.ReleaseComObject(o);}
    static IAudioClient Open(uint pid){
        Guid id=typeof(IAudioClient).GUID;
        object raw;
        if(pid==0){
            var devices=(IEndpoints)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")));
            IEndpoint microphone=null;
            try{
                devices.Default(1,1,out microphone);
                microphone.Activate(ref id,23,IntPtr.Zero,out raw);
            }finally{Release(microphone);Release(devices);}
        }else{
            var cb=new AudioReady();
            var pin=GCHandle.Alloc(new uint[]{1,pid,0},GCHandleType.Pinned);
            IAudioOperation op=null;
            try{
                var prop=new Activation{type=65,length=12,blob=pin.AddrOfPinnedObject()};
                Marshal.ThrowExceptionForHR(ActivateAudioInterfaceAsync(@"VAD\Process_Loopback",ref id,ref prop,cb,out op));
                if(!cb.ready.Wait(5000))throw new TimeoutException();
                int hr;
                Marshal.ThrowExceptionForHR(op.GetActivateResult(out hr,out raw));
                Marshal.ThrowExceptionForHR(hr);
            }finally{Release(op);pin.Free();GC.KeepAlive(cb);}
        }
        return (IAudioClient)raw;
    }
    public static long Now{get{return (long)(Stopwatch.GetTimestamp()*(48000.0/Stopwatch.Frequency));}}
    // Absolute (QPC) sample positions keep the two clocks aligned. Cache PCM only for
    // the configured history plus event tail, with no allocations per packet.
    sealed class Track {
        internal readonly uint pid;
        internal readonly short[] ring;
        readonly Action<string> fail;
        readonly object gate=new object();
        readonly ManualResetEvent cancel=new ManualResetEvent(false);
        bool ended;
        long end,begin,signal;
        internal volatile bool running;
        internal bool Signal {get{return Now-Interlocked.Read(ref signal)<96000;}}
        internal Track(uint process,int seconds,Action<string> failure){
            pid=process;fail=failure;
            ring=new short[(seconds+8)*96000];
        }
        internal void Start(){new Thread(Run){Name=pid==0?"Replay mic":"Replay game",IsBackground=true}.Start();}
        internal void Close(){lock(cancel){if(!ended)cancel.Set();}}
        void Push(IntPtr data,int n,long pos){
            long now=Now;
            if(Math.Abs(pos-now)>48000)pos=now-n;
            if(Math.Abs(pos-end)<960)pos=end;
            lock(gate){
                if(end==0||pos<end||pos-end>=ring.Length/2)begin=pos;
                else if(pos>end)Copy(IntPtr.Zero,end,(int)(pos-end));
                Copy(data,pos,n);
                end=pos+n;begin=Math.Max(begin,end-ring.Length/2);
                if(data!=IntPtr.Zero){
                    int offset=(int)(pos%(ring.Length/2))*2;
                    for(int i=0;i<2*n;i++){
                        if(offset==ring.Length)offset=0;
                        int value=ring[offset++];
                        if(value>4||value< -4){Interlocked.Exchange(ref signal,now);break;}
                    }
                }
            }
        }
        void Copy(IntPtr data,long pos,int n){
            int start=(int)(pos%(ring.Length/2))*2;
            int len=Math.Min(ring.Length-start,n*2);
            if(data==IntPtr.Zero){
                Array.Clear(ring,start,len);
                if(len<2*n)Array.Clear(ring,0,2*n-len);
            }else{
                Marshal.Copy(data,ring,start,len);
                if(len<2*n)Marshal.Copy(IntPtr.Add(data,len*2),ring,0,2*n-len);
            }
        }
        internal void Read(short[] target,int index,long first,int n){
            lock(gate){
                long from=Math.Max(first,begin),until=Math.Min(end,first+n);
                if(until<=from)return;
                int i=(int)(from%(ring.Length/2))*2,j=(int)(from-first)*2+index;
                int size=(int)(until-from)*2,part=Math.Min(size,ring.Length-i);
                Array.Copy(ring,i,target,j,part);
                if(part<size)Array.Copy(ring,0,target,j+part,size-part);
            }
        }
        void Run(){
            IAudioClient client=null;
            IAudioCapture capture=null;
            string error=null;
            using(var samples=new AutoResetEvent(false)){
                try{
                    client=Open(pid);
                    var fmt=new WaveFormat{tag=1,channels=2,rate=48000,bytes=192000,bits=16,align=4};
                    client.Initialize(0,0x80040000u|(pid==0?0u:0x20000u),200000,0,ref fmt,IntPtr.Zero);
                    client.SetEventHandle(samples.SafeWaitHandle.DangerousGetHandle());
                    Guid id=typeof(IAudioCapture).GUID;object svc;client.GetService(ref id,out svc);
                    capture=(IAudioCapture)svc;
                    if(cancel.WaitOne(0))return;
                    client.Start();running=true;
                    var waits=new WaitHandle[]{cancel,samples};
                    while(WaitHandle.WaitAny(waits,250)!=0){
                        uint n,flags;ulong device,time;IntPtr data;
                        while(!cancel.WaitOne(0)){
                            capture.GetNextPacketSize(out n);if(n==0)break;
                            capture.GetBuffer(out data,out n,out flags,out device,out time);
                            try{
                                if(n>0)Push((flags&2)==0?data:IntPtr.Zero,(int)n,(flags&4)!=0?Now-n:(long)(time*.0048));
                            }finally{capture.ReleaseBuffer(n);}
                        }
                    }
                }catch(Exception ex){
                    if(!cancel.WaitOne(0))error=(pid==0?"麦克风不可用，请检查 Windows 默认输入设备和麦克风权限，或关闭麦克风。":"无法单独录制游戏声，请使用已更新的 Windows 11，或关闭游戏声。")+" ("+ex.HResult.ToString("X8")+")";
#if CHECK
                    System.IO.File.AppendAllText("audio-log.txt",ex.ToString()+Environment.NewLine);
#endif
                }finally{
                    if(running)try{client.Stop();}catch{}
                    running=false;
                    Release(capture);Release(client);
                    lock(cancel){ended=true;cancel.Dispose();}
                }
            }
            if(error!=null)fail(error);
        }
    }
    readonly Track game,mic;
    public ReplayAudio(IntPtr hwnd,int seconds,bool system,bool voice,Action<string> error){
        if(system){
            uint pid;
            if(GetWindowThreadProcessId(hwnd,out pid)==0||pid==0)throw new Exception("游戏窗口已关闭，无法录制游戏声。");
            game=new Track(pid,seconds,error);
        }
        if(voice)mic=new Track(0,seconds,error);
    }
    public void Start(){if(game!=null)game.Start();if(mic!=null)mic.Start();}
    public void Dispose(){if(game!=null)game.Close();if(mic!=null)mic.Close();}
    static string Status(Track t){return t==null?"off":!t.running?"init":t.Signal?"signal":"quiet";}
    public object Stats(){return new{game=Status(game),mic=Status(mic)};}
    public int Bytes{get{return (game==null?0:game.ring.Length*2)+(mic==null?0:mic.ring.Length*2);}}
    public byte[] Mix(long[] ends,int[] counts,int frames){
        short[] a=new short[frames*1600],b=game!=null&&mic!=null?new short[a.Length]:null;
        int index=0;
        for(int i=0;i<ends.Length;i++){
            int n=counts[i]*800;
            if(game!=null)game.Read(a,index,ends[i]-n,n);
            if(mic!=null)mic.Read(b??a,index,ends[i]-n,n);
            index+=n*2;
        }
        if(b!=null)for(int i=0;i<a.Length;i++){
            int sum=a[i]+b[i];
            int v=Math.Abs(sum);
            if(v>27000)sum=Math.Sign(sum)*(27000+((v-27000)*5767)/(5767+v-27000));
            a[i]=(short)sum;
        }
        var bytes=new byte[a.Length*2];
        Buffer.BlockCopy(a,0,bytes,0,bytes.Length);return bytes;
    }
}
