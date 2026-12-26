using System;
using System.Runtime.InteropServices;
using Windows.Graphics.DirectX;
using Windows.Graphics.DirectX.Direct3D11;

// The only source is a frame already delivered by Windows Graphics Capture.
// Copy a corner of that surface into a reusable, CPU-readable texture on our
// own capture device. This reader never emits scores. A change merely asks
// Capture to run the usual scene, spectator and RP checks on the same frame.
sealed class QuickCorner : IDisposable {
    [ComImport,Guid("A9B3D012-3DF2-4EE3-B8D1-8695F457D3C1"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface ISurfaceAccess {
        [PreserveSig] int GetInterface(ref Guid iid,out IntPtr value);
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Texture {
        public int Width,Height,Mips,Items,Format,Samples,Quality,Usage,Bind,CpuAccess,Misc;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Box {public int Left,Top,Front,Right,Bottom,Back;}
    [StructLayout(LayoutKind.Sequential)]
    struct Mapped {public IntPtr Data;public uint Pitch,Depth;}
    // Subset of the Windows SDK d3d11.h COM interfaces. The unused methods
    // reserve their SDK positions and are never called.
    [ComImport,Guid("DB6F6DDB-AC77-4E88-8253-819DF9BBF140"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IDevice {
        void UnusedCreateBuffer();void UnusedCreateTexture1D();
        [PreserveSig] int CreateTexture2D(ref Texture desc,IntPtr initial,out IntPtr result);
    }
    [ComImport,Guid("C0BFA96C-E089-44FB-8EAF-26F8796190DA"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IContext {
        void Slot03();void Slot04();void Slot05();void Slot06(); // ID3D11DeviceChild
        void Slot07();void Slot08();void Slot09();void Slot10();void Slot11();void Slot12();void Slot13();
        [PreserveSig] int Map(IntPtr resource,int index,int access,int flags,out Mapped result);
        [PreserveSig] void Unmap(IntPtr resource,int index);
        void Slot16();void Slot17();void Slot18();void Slot19();void Slot20();void Slot21();
        void Slot22();void Slot23();void Slot24();void Slot25();void Slot26();void Slot27();
        void Slot28();void Slot29();void Slot30();void Slot31();void Slot32();void Slot33();
        void Slot34();void Slot35();void Slot36();void Slot37();void Slot38();void Slot39();
        void Slot40();void Slot41();void Slot42();void Slot43();void Slot44();void Slot45();
        [PreserveSig] void CopySubresourceRegion(IntPtr dest,int sub,int x,int y,int z,IntPtr source,int srcSub,ref Box bounds);
    }
    [ComImport,Guid("9B7E4E00-342C-4106-A19F-4F2704F689F0"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMultithread {
        void UnusedEnter();void UnusedLeave();
        [PreserveSig] int SetMultithreadProtected(int enabled);
        [PreserveSig] int GetMultithreadProtected();
    }
    readonly object gate=new object();
    readonly RankHud reader=new RankHud();
    IntPtr nativeDevice,nativeContext;
    IDevice device;
    IContext context;
    IntPtr tile;
    int width,height;
    byte[] pixels;
    public bool Available {get;private set;}
    public bool HasPanel {get{return reader.PanelFound;}}
    public void Open(IntPtr raw,IntPtr immediate){
        if(raw==IntPtr.Zero||immediate==IntPtr.Zero)return;
        Marshal.AddRef(raw);nativeDevice=raw;
        Marshal.AddRef(immediate);nativeContext=immediate;
        Available=true;
    }
    // WGC delivers frames on its free-threaded pool. Create our private COM
    // wrappers there, not in the WinForms STA (D3D11 has no STA proxy).
    void Bind(){
        if(context!=null)return;
        device=(IDevice)Marshal.GetUniqueObjectForIUnknown(nativeDevice);
        context=(IContext)Marshal.GetUniqueObjectForIUnknown(nativeContext);
        var sync=(IMultithread)context;
        if(sync.GetMultithreadProtected()==0)sync.SetMultithreadProtected(1);
        if(sync.GetMultithreadProtected()==0)throw new InvalidOperationException();
    }
    void ReleaseTile(){
        if(tile!=IntPtr.Zero){Marshal.Release(tile);tile=IntPtr.Zero;}
        pixels=null;
    }
    void Prepare(int nx,int ny){
        if(width==nx&&height==ny&&tile!=IntPtr.Zero)return;
        ReleaseTile();
        var desc=new Texture{Width=nx,Height=ny,Mips=1,Items=1,
            Format=(int)DirectXPixelFormat.B8G8R8A8UIntNormalized,Samples=1,
            Usage=3,CpuAccess=0x20000}; // D3D11_USAGE_STAGING, D3D11_CPU_ACCESS_READ
        Marshal.ThrowExceptionForHR(device.CreateTexture2D(ref desc,IntPtr.Zero,out tile));
        if(tile==IntPtr.Zero)throw new InvalidOperationException();
        pixels=new byte[checked(nx*ny*4)];
        width=nx;height=ny;
    }
    // After the badge leaves, the elimination banner can hide the actual
    // result for a few seconds. Compare narrow vertical samples across the
    // usual header and totals. No colour, score or glyph is inferred here.
    static readonly int[] columns={110,233,350,413,451,470,490,507,527,561,657,780,883};
    const int Slice=3;
    byte[] prior,strokeMap;
    public bool RepeatedStrokes {get;private set;}
    int previousWidth,previousHeight;
    static int Start(int h){return h/45;}
    static int Rows(int h){return h*86/100;}
    static int Column(int w,int j){return (int)((long)columns[j]*w/1000)-1;}
    public void Seed(byte[] gray,int w,int h){
        if(gray==null||w<700||h<480||h>4800||gray.Length!=(long)w*h){prior=null;return;}
        int n=Rows(h),size=columns.Length*n;
        if(prior==null||prior.Length!=size){
            prior=new byte[size];
            strokeMap=new byte[columns.Length*((n+1)/2)];
        }else Array.Clear(strokeMap,0,strokeMap.Length);
        RepeatedStrokes=false;
        previousWidth=w;previousHeight=h;
        for(int j=0;j<columns.Length;j++){
            int i=Start(h)*w+Column(w,j);
            for(int y=0;y<n;y+=2,i+=2*w)prior[j*n+y]=gray[i+1];
        }
    }
    int Luma(int i){return (pixels[i]*29+pixels[i+1]*150+pixels[i+2]*77)>>8;}
    // Motion on the elimination screen can persist for several seconds.
    // A moving flat surface can change many samples without adding text.
    // Give priority to new high-contrast strokes bounded above and below
    // by background. This is only a scheduling hint, never a score.
    bool Turned(int w,int h,out bool strokes){
        strokes=RepeatedStrokes=false;
        if(prior==null||previousWidth!=w||previousHeight!=h)return false;
        int n=Rows(h),change=0,marks=0,across=0,overlap=0,pos=0;
        int distance=Math.Max(3,(h+80)/166);
        int step=distance*width*4;
        for(int j=0;j<columns.Length;j++){
            int i=(j*Slice+1)*4,hits=0;
            for(int y=0;y<n;y+=2,i+=width*8,pos++){
                int a=prior[j*n+y],b=Luma(i);
                byte last=strokeMap[pos];
                strokeMap[pos]=0;
                if(Math.Abs(a-b)<53)continue;
                change++;
                if(y<distance||y+distance>=n)continue;
                byte side;
                if(b>=184&&b>a&&b-Luma(i-step)>=52&&b-Luma(i+step)>=52)side=1;
                else if(b<=86&&b<a&&Luma(i-step)-b>=52&&Luma(i+step)-b>=52)side=2;
                else continue;
                strokeMap[pos]=side;
                hits++;
                if(side==last)overlap++;
            }
            if(hits!=0){across++;marks+=hits;}
        }
        strokes=marks>=Math.Max(3,n/220)&&(across>=2||marks>=Math.Max(5,n/125));
        // Even thin moving highlights can look like text for one sample.
        // Use the last two attempts only for strokes in the same place on
        // successive samples. Keep only polarity, never a second image.
        RepeatedStrokes=strokes&&overlap>=3&&overlap*2>=marks;
        return strokes||change>=n/4;
    }
    public bool TryRead(IDirect3DSurface surface,int w,int h,bool bands,out RankHud.Reading sample,out bool changed,out bool strokes){
        sample=null;changed=false;strokes=false;
        if(!Available||w<700||h<480||h>4800)return false;
        lock(gate){
            if(!Available)return false;
            IntPtr source=IntPtr.Zero;
            try{
                double k=Math.Min(w/1440.0,h/1080.0);
                int nx=(int)(k*160+.5),ny=(int)(k*172+.5)+42;
                if(bands){nx=columns.Length*Slice;ny=Rows(h);}
                var d=surface.Description;
                if(d.Width!=w||d.Height!=h||d.Format!=DirectXPixelFormat.B8G8R8A8UIntNormalized||
                   d.MultisampleDescription.Count!=1||nx<=0||ny<=0||nx>w||ny>h)return false;
                Bind();
                Prepare(nx,ny);
                var id=new Guid("6F15AAF2-D208-4E89-9AB4-489535D34F9C"); // ID3D11Texture2D
                Marshal.ThrowExceptionForHR(((ISurfaceAccess)surface).GetInterface(ref id,out source));
                if(source==IntPtr.Zero)return false;
                if(bands){
                    for(int j=0;j<columns.Length;j++){
                        int x=Column(w,j),y=Start(h);
                        if(x<0||x+Slice>w||y+ny>h)return false;
                        var area=new Box{Left=x,Top=y,Right=x+Slice,Bottom=y+ny,Back=1};
                        context.CopySubresourceRegion(tile,0,j*Slice,0,0,source,0,ref area);
                    }
                }else{
                    var area=new Box{Left=w-nx,Right=w,Bottom=ny,Back=1};
                    context.CopySubresourceRegion(tile,0,0,0,0,source,0,ref area);
                }
                Mapped mapped;
                Marshal.ThrowExceptionForHR(context.Map(tile,0,1,0,out mapped)); // D3D11_MAP_READ
                try{
                    int pitch=checked((int)mapped.Pitch),row=nx*4;
                    if(mapped.Data==IntPtr.Zero||pitch<row||pitch>1048576)return false;
                    if(pitch==row)Marshal.Copy(mapped.Data,pixels,0,pixels.Length);
                    else for(int y=0;y<ny;y++)Marshal.Copy(IntPtr.Add(mapped.Data,y*pitch),pixels,y*row,row);
                }finally{context.Unmap(tile,0);}
                if(bands)changed=Turned(w,h,out strokes);
                else sample=reader.Inspect(pixels,nx,ny,k);
                return true;
            }catch{
                // Continue ordinary Windows capture on unsupported devices.
                Available=false;return false;
            }finally{
                if(pixels!=null)Array.Clear(pixels,0,pixels.Length);
                if(source!=IntPtr.Zero)Marshal.Release(source);
            }
        }
    }
    public void Dispose(){
        lock(gate){
            Available=false;
            prior=strokeMap=null;ReleaseTile();
            if(context!=null){Marshal.ReleaseComObject(context);context=null;}
            if(device!=null){Marshal.ReleaseComObject(device);device=null;}
            if(nativeContext!=IntPtr.Zero){Marshal.Release(nativeContext);nativeContext=IntPtr.Zero;}
            if(nativeDevice!=IntPtr.Zero){Marshal.Release(nativeDevice);nativeDevice=IntPtr.Zero;}
        }
    }
}
