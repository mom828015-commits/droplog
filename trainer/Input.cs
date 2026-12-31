using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Diagnostics;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Collections.Generic;

[assembly: AssemblyTitle("脉场 · Pulse Range")]
[assembly: AssemblyProduct("脉场 / PULSE RANGE")]
[assembly: AssemblyVersion("2.12.0.0")]
[assembly: AssemblyFileVersion("2.12.0.0")]
[assembly: AssemblyInformationalVersion("2.12.0")]

static class EntryPoint {
    internal static byte[] Asset(string key){
        using(var r=Assembly.GetExecutingAssembly().GetManifestResourceStream(key))
        using(var b=new MemoryStream()){
            if(r==null)throw new FileNotFoundException(key);
            r.CopyTo(b);return b.ToArray();
        }
    }
    [STAThread] static void Main(){
        AppDomain.CurrentDomain.AssemblyResolve+=(s,e)=>{
            var n=new AssemblyName(e.Name).Name;
            return n=="Microsoft.Web.WebView2.Core"||n=="Microsoft.Web.WebView2.WinForms"?Assembly.Load(Asset(n+".dll")):null;
        };
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
        try{
#if CHECK
            Run();
#else
            bool created;
            using(var instance=new Mutex(false,@"Local\PulseRange_Training_v1",out created)){
                if(!created){MessageBox.Show("脉场已经打开。请从任务栏返回训练窗口。","脉场");return;}
                Run();
            }
#endif
        }catch(Exception ex){Fail(ex);}
    }
    [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
    static void Run(){using(var f=new RangeWindow())Application.Run(f);}
    public static void Fail(Exception e){
#if CHECK
        File.AppendAllText("qa.log","ERROR "+e+Environment.NewLine);
#else
        MessageBox.Show("无法启动脉场。请检查 WebView2 运行时和显卡驱动。\n"+e.Message,"脉场");
#endif
    }
}
// Read a player's own input only in the foreground. No mappings, global
// hooks or controller writes. The display consumes a read-only 32-slot ring.
sealed class PadSampler:IDisposable {
    [StructLayout(LayoutKind.Sequential)]
    internal struct State{
        public uint packet;
        public ushort buttons;
        public byte lt,rt;
        public short lx,ly,rx,ry;
    }
    [DllImport("xinput1_4.dll")]internal static extern uint XInputGetState(uint index,out State state);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern IntPtr CreateWaitableTimerEx(IntPtr security,string name,uint flags,uint access);
    [DllImport("kernel32.dll")]static extern bool SetWaitableTimer(IntPtr timer,ref long due,int period,IntPtr proc,IntPtr data,bool resume);
    [DllImport("kernel32.dll")]static extern uint WaitForSingleObject(IntPtr h,uint ms);
    [DllImport("kernel32.dll")]static extern bool CloseHandle(IntPtr h);
    [DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();
    internal volatile bool Active,FullRate;
    internal volatile int Want=-1;
    volatile bool stop;
    readonly IntPtr address,window;
    readonly Thread loop;
    readonly Stopwatch sw=Stopwatch.StartNew();
    int written;
    public PadSampler(IntPtr a,IntPtr owner){
        address=a;window=owner;
        loop=new Thread(Poll){IsBackground=true,Name="Pulse input"};
        loop.Start();
    }
    void Put(int index,State v,int mask){
        int seq=(++written)&0x3fffffff,p=32+40*(seq&31);
        Marshal.WriteInt32(address,p,0);
        Thread.MemoryBarrier();
        Marshal.WriteInt32(address,p+4,index);
        Marshal.WriteInt32(address,p+8,unchecked((int)v.packet));
        Marshal.WriteInt32(address,p+12,v.buttons);
        Marshal.WriteInt32(address,p+16,v.lt|(v.rt<<8));
        Marshal.WriteInt32(address,p+20,(ushort)v.lx|(v.ly<<16));
        Marshal.WriteInt32(address,p+24,(ushort)v.rx|(v.ry<<16));
        Marshal.WriteInt32(address,p+28,unchecked((int)(long)(sw.ElapsedTicks*1000000.0/Stopwatch.Frequency)));
        Marshal.WriteInt32(address,p+32,mask);
        Thread.MemoryBarrier();Marshal.WriteInt32(address,p,seq);Thread.MemoryBarrier();
        Marshal.WriteInt32(address,0,seq);
    }
#if CHECK
    // Exercise the production serializer without opening a controller or thread.
    private PadSampler(IntPtr a){address=a;}
    public static void WriteFixture(IntPtr address){
        var writer=new PadSampler(address);
        writer.Put(2,new State{packet=1,buttons=0x1200,lt=80,rt=213,lx=-32768,ly=32767,rx=16384,ry=-12288},4);
    }
#endif
    void Poll(){
        IntPtr timer=IntPtr.Zero;
        try{
            timer=CreateWaitableTimerEx(IntPtr.Zero,null,2,0x100002);
            int index=-1,priorChoice=-2,mask=0;long probe=0;
            bool awake=false;
            while(!stop){
                if(!Active||GetForegroundWindow()!=window){
                    if(awake){Put(-1,new State(),0);awake=false;probe=0;}
                    Thread.Sleep(45);continue;
                }
                awake=true;
                long now=sw.ElapsedMilliseconds;
                int preference=Want;
                if(now>=probe||preference!=priorChoice){
                    mask=0;priorChoice=preference;
                    for(int i=0;i<4;i++){
                        State check;
                        if(XInputGetState((uint)i,out check)==0)mask|=1<<i;
                    }
                    if(preference>=0)index=preference;
                    else if(index<0||(mask&(1<<index))==0){
                        index=-1;
                        for(int i=0;i<4;i++)if((mask&(1<<i))!=0){index=i;break;}
                    }
                    probe=now+(mask==0?425:1350);
                }
                var state=new State();
                bool ok=index>=0&&(mask&(1<<index))!=0&&XInputGetState((uint)index,out state)==0;
                if(!ok&&index>=0&&(mask&(1<<index))!=0){mask&=~(1<<index);probe=now+90;}
                Put(ok?index:-1,state,mask);
                int ms=ok?(FullRate?2:7):32;
                long due=-ms*10000L;
                if(timer!=IntPtr.Zero&&SetWaitableTimer(timer,ref due,0,IntPtr.Zero,IntPtr.Zero,false))WaitForSingleObject(timer,(uint)(ms+40));
                else Thread.Sleep(ms);
            }
        }catch{Put(-1,new State(),0);}
        finally{if(timer!=IntPtr.Zero)CloseHandle(timer);}
    }
    public void Dispose(){stop=true;loop.Join();}
}
// No paths from web content. No bindings, ids, player names or arbitrary
// text. Only a numeric subset of the local controller profile is read.
static class ProfileSettings {
    const string Fields=@"^(?:cl_fovScale|joy_inverty|joy_rumble|player_setting_(?:autosprint|holdtosprint)|gamepad_(?:button_layout|aim_assist_(?:melee|(?:hip|ads)_(?:low|high)_power_scopes)|aim_speed|aim_speed_ads_[0-7]|ads_advanced_sensitivity_scalar_[0-7]|look_curve|deadzone_index_(?:move|look)|stick_layout|toggle_ads|togglecrouch_hold|trigger_threshold|use_per_scope_(?:ads_settings|sensitivity_scalars)|custom_(?:enabled|deadzone_in|deadzone_out|curve|assist_on|assist_melee|(?:ads|hip)_(?:pitch|yaw|turn_(?:delay|pitch|time|yaw)))))$";
    public static Dictionary<string,double> Read(){
        var result=new Dictionary<string,double>();
        try{
            var file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@"Saved Games\Respawn\Apex\profile\profile.cfg");
            var info=new FileInfo(file);
            if(!info.Exists||info.Length>2000000||(info.Attributes&FileAttributes.ReparsePoint)!=0)return result;
            using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete))
            using(var sr=new StreamReader(stream)){
                for(string line;(line=sr.ReadLine())!=null;){
                    if(line.Length>128)continue;
                    var rgb=Regex.Match(line.Trim(),"^reticle_color\\s+\"([0-9]{1,3}) ([0-9]{1,3}) ([0-9]{1,3})\"$");
                    if(rgb.Success){
                        int r=int.Parse(rgb.Groups[1].Value),g=int.Parse(rgb.Groups[2].Value),b=int.Parse(rgb.Groups[3].Value);
                        if(r<=255&&g<=255&&b<=255)result["sightRGB"]=(r<<16)|(g<<8)|b;
                        continue;
                    }
                    var m=Regex.Match(line.Trim(),"^([a-zA-Z0-9_]+)\\s+\"?(-?[0-9]{1,4}(?:\\.[0-9]{1,10})?)\"?$");
                    double v;
                    if(m.Success&&Regex.IsMatch(m.Groups[1].Value,Fields)&&Double.TryParse(m.Groups[2].Value,System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out v)){
                        var field=m.Groups[1].Value;
                        // -1 means "inherit" only in secondary ADS tiers.
                        if(v>=0||(v==-1&&Regex.IsMatch(field,@"^gamepad_aim_speed_ads_[1-7]$")))result[field]=v;
                    }
                }
            }
            var video=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@"Saved Games\Respawn\Apex\local\videoconfig.txt");
            var config=new FileInfo(video);
            if(config.Exists&&config.Length<200000&&(config.Attributes&FileAttributes.ReparsePoint)==0){
                using(var vs=new FileStream(video,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete))
                using(var sr=new StreamReader(vs)){
                    for(string line;(line=sr.ReadLine())!=null;){
                        if(line.Length>128)continue;
                        var m=Regex.Match(line.Trim(),"^\"setting\\.defaultres(height)?\"\\s+\"([0-9]{3,4})\"$");
                        if(m.Success)result[m.Groups[1].Success?"screenHeight":"screenWidth"]=int.Parse(m.Groups[2].Value);
                    }
                }
            }
        }catch{}
        return result;
    }
}
