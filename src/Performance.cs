using System;
using System.IO;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// Two-second counters, no in-game hooks or GPU polling. Only the helper's own processes are inspected.
sealed class Budget:IDisposable {
    [StructLayout(LayoutKind.Sequential)]
    struct Memory {
        public uint length,load;
        public ulong total,free,page,freePage,virtualSize,freeVirtual,extra;
    }
    [DllImport("kernel32.dll")]static extern bool GlobalMemoryStatusEx(ref Memory data);
    [DllImport("kernel32.dll")]static extern bool GetSystemTimes(out long idle,out long kernel,out long user);
    readonly Timer timer=new Timer{Interval=2000};
    readonly Func<Capture> capture;
    readonly Action<string> signal;
    readonly string path;
    readonly Process self=Process.GetCurrentProcess();
    readonly Stopwatch clock=Stopwatch.StartNew();
    long previousIdle,previousTotal,previousOwn,previousVideo,when,inspectUntil;
    int cpu=-1,hot,cool,critical;
    double own=-1;
    long ram,free,appMiB;
    bool enabled=true,busy;
    ClipBuffer previous;
    public Budget(string folder,Func<Capture> current,Action<string> notify){
        path=Path.Combine(folder,"guard.txt");capture=current;signal=notify;
        try{enabled=!File.Exists(path)||File.ReadAllText(path)!="0";}catch{}
        timer.Tick+=(s,e)=>Sample();
        Sample();
    }
    public void Wake(){Sample();timer.Start();}
    void Sample(){
        var c=capture();
        if(c==null&&timer.Enabled&&clock.ElapsedMilliseconds>inspectUntil){
            timer.Stop();busy=false;hot=cool=critical=0;previous=null;return;
        }
        try{
            long idle,kernel,user,now=clock.ElapsedMilliseconds;
            if(when!=0&&now-when<550)return;
            if(GetSystemTimes(out idle,out kernel,out user)){
                long total=kernel+user,elapsed=total-previousTotal;
                if(previousTotal!=0&&elapsed>0)cpu=Math.Max(0,Math.Min(100,100-(int)Math.Round(100.0*(idle-previousIdle)/elapsed)));
                previousTotal=total;previousIdle=idle;
            }
            Memory mem=new Memory{length=(uint)Marshal.SizeOf(typeof(Memory))};
            if(GlobalMemoryStatusEx(ref mem)){free=(long)(mem.free>>20);ram=(long)(mem.total>>20);}
            var encoder=c==null?null:c.Clips;
            long encTime=0,encMemory=0;
            if(encoder!=null)encoder.Usage(out encTime,out encMemory);
            self.Refresh();long mine=self.TotalProcessorTime.Ticks;
            appMiB=(self.PrivateMemorySize64+encMemory)>>20;
            if(when>0&&now>when&&now-when<6000&&previous==encoder){
                long cost=mine-previousOwn+Math.Max(0,encTime-previousVideo);
                own=Math.Min(100,Math.Round(cost/100.0/Environment.ProcessorCount/(now-when),1));
            }else own=-1;
            previous=encoder;previousVideo=encTime;previousOwn=mine;when=now;
            if(c==null||!enabled)return;
            bool limited=Pressure(cpu,ram==0?long.MaxValue:free,encoder!=null&&encoder.Late);
            if(limited!=busy){busy=limited;signal(busy?"已降低识别频率和录像缓存上限":"已恢复常规识别和缓存上限");}
            c.Conserve(busy);if(encoder!=null)encoder.Conserve(busy);
            if(critical>=6&&encoder!=null&&encoder.Active)encoder.Protect();
        }catch(Exception err){Debug.WriteLine(err.Message);}
    }
    bool Pressure(int percent,long available,bool late){
        bool high=percent>=88||available<1200||late;
        critical=percent>=97||available<480?critical+1:0;
        hot=high?hot+1:0;
        cool=!late&&percent<76&&available>=1600?cool+1:0;
        return busy?cool<5:hot>=3;
    }
#if CHECK
    public static bool Verify(){
        using(var b=new Budget(".",()=>null,x=>{})){
            b.busy=false;
            if(b.Pressure(90,6000,false)||b.Pressure(90,6000,false)||!b.Pressure(90,6000,false))return false;
            b.busy=true;
            for(int i=0;i<4;i++)if(!b.Pressure(40,5200,false))return false;
            if(b.Pressure(40,5200,false))return false;
            for(int i=0;i<6;i++)b.Pressure(99,460,false);
            return b.critical==6;
        }
    }
#endif
    long panelTime,panelCost;
    string panelSignature="";
    double panelCpu=-1;
    ClipBuffer panelEncoder;
    public object Read(bool? change,List<int> webIds=null){
        if(change.HasValue){
            File.WriteAllText(path,change.Value?"1":"0");enabled=change.Value;
            if(!enabled){busy=false;hot=cool=critical=0;var c=capture();if(c!=null){c.Conserve(false);if(c.Clips!=null)c.Clips.Conserve(false);}}
        }
        inspectUntil=clock.ElapsedMilliseconds+3800;
        if(!timer.Enabled)Wake();
        var live=capture();var clips=live!=null?live.Clips:null;
        double measured=own;
        long totalMiB=appMiB;
        int views=0;
        if(webIds!=null&&webIds.Count>0){
            // The lightweight guard stays independent of this UI-only measurement.
            long video=0,videoMemory=0,then=clock.ElapsedMilliseconds;
            if(clips!=null)clips.Usage(out video,out videoMemory);
            self.Refresh();
            long ticks=self.TotalProcessorTime.Ticks+video,bytes=self.PrivateMemorySize64+videoMemory;
            webIds.Sort();
            string signature="";
            foreach(int id in webIds){
                if(id==self.Id)continue;
                try{
                    using(var proc=Process.GetProcessById(id)){
                        long part=proc.TotalProcessorTime.Ticks,privateBytes=proc.PrivateMemorySize64;
                        ticks+=part;bytes+=privateBytes;views++;signature+="/"+id;
                    }
                }catch(ArgumentException){}catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
            }
            long elapsed=then-panelTime;
            bool same=signature==panelSignature&&panelEncoder==clips&&elapsed<6200&&ticks>=panelCost;
            if(!same||elapsed>=550){
                panelCpu=same&&elapsed>0?Math.Min(100,Math.Round((ticks-panelCost)/100.0/Environment.ProcessorCount/elapsed,2)):-1;
                panelTime=then;panelCost=ticks;panelSignature=signature;panelEncoder=clips;
            }
            if(views>0){measured=panelCpu;totalMiB=bytes>>20;}
        }
        return new{cpu=cpu,cores=Environment.ProcessorCount,total=ram,available=free,app=measured,memory=totalMiB,views=views,
            enabled=enabled,reduced=busy,watch=live!=null,engine=clips!=null&&clips.Active?clips.Engine:"未录制",
            ff=ClipBuffer.EncoderPath()!=null};
    }
    public void Dispose(){timer.Dispose();self.Dispose();}
}
