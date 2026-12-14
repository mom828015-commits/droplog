using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

// AMF is tested only on request. No desktop, player or game data is read.
static class VideoEngines {
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct Display {
        public int size;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string device;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)]public string name;
        public int flags;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)]public string id;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)]public string key;
    }
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]
    static extern bool EnumDisplayDevices(string name,int i,ref Display device,int flags);
    static HashSet<int> Detect(){
        var set=new HashSet<int>();
        try{
            for(int i=0;i<64;i++){
                var d=new Display{size=Marshal.SizeOf(typeof(Display))};
                if(!EnumDisplayDevices(null,i,ref d,0))break;
                string key=(d.id+" "+d.name).ToUpperInvariant();
                if(key.Contains("VEN_1002")||key.Contains("RADEON"))set.Add(2);
                if(key.Contains("VEN_10DE")||key.Contains("NVIDIA"))set.Add(1);
                if(key.Contains("VEN_8086")||key.Contains("INTEL"))set.Add(3);
            }
        }catch{}
        return set;
    }
    public static int[] Order(int choice){
        if(choice==2)return new[]{2,5};
        if(choice!=0)return new[]{choice};
        var present=Detect();
        var order=new List<int>();
        // Inactive adapters (e.g. a notebook's discrete GPU) may not own a display.
        foreach(bool known in new[]{true,false})foreach(int i in new[]{1,2,3})
            if(present.Contains(i)==known){order.Add(i);if(i==2)order.Add(5);}
        return order.ToArray();
    }
    public static string[] Names(){
        var present=Detect();
        var result=new List<string>();
        if(present.Contains(1))result.Add("NVIDIA");
        if(present.Contains(2))result.Add("AMD Radeon");
        if(present.Contains(3))result.Add("Intel");
        return result.ToArray();
    }
    internal const string AmfCodec="h264_amf -usage lowlatency -quality speed -rc cbr -forced_idr 1 -force_key_frames expr:gte(n,n_forced*30)";
    static int testing;
    public static object TestAmd(int quality){
        string exe=ClipBuffer.EncoderPath();
        if(exe==null)throw new Exception("未找到 FFmpeg，请完整解压内测包。");
        if(quality<0||quality>2)throw new ArgumentOutOfRangeException();
        if(Interlocked.Exchange(ref testing,1)!=0)throw new Exception("自检正在运行。");
        try{
            var log=new List<string>();
            int mbps=new[]{18,28,40}[quality];
            foreach(int choice in new[]{2,5}){
                string fmt=choice==2?"bgra":"nv12";
                string args="-nostdin -hide_banner -loglevel error -xerror -init_hw_device d3d11va=cap:,vendor_id=0x1002 -filter_hw_device cap "+
                  "-f lavfi -i testsrc2=s=1920x1080:r=60,format="+fmt+" -frames:v 60 -an -c:v "+AmfCodec+
                  " -b:v "+mbps+"M -maxrate "+mbps+"M -bufsize "+mbps+"M -bf 0 -g 30 -f null -";
                using(var p=new Process()){
                    p.StartInfo=new ProcessStartInfo(exe,args){UseShellExecute=false,CreateNoWindow=true,RedirectStandardError=true};
                    p.Start();
                    var read=p.StandardError.ReadToEndAsync();
                    if(!p.WaitForExit(8000)){
                        try{p.Kill();}catch{}
                        log.Add("timeout");continue;
                    }
                    if(p.ExitCode==0){log.Add("ok");continue;}
                    string details=read.Result.ToLowerInvariant();
                    log.Add(details.Contains("no device")||details.Contains("no adapter")||details.Contains("device creation failed")?"adapter":
                        details.Contains("unknown encoder")||details.Contains("not found")?"missing":"driver");
                }
            }
            return new{fast=log[0],compat=log[1],mbps=mbps};
        }finally{Interlocked.Exchange(ref testing,0);}
    }
}
