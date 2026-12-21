using System;
using System.IO;
using System.Globalization;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;

partial class Dashboard {
    // Only the selected recording in this local account, never while capturing.
    // Reuse the editor job lifetime, including cancellation on game launch,
    // profile change, closing the player and quitting the app.
    async Task<object> ReplayRank(Dictionary<string,object> req){
        int owner=Convert.ToInt32(req["slot"]);
        if(active!=owner||closing)throw new InvalidOperationException("档案已变化，请重新打开片段。");
        if(playing||capture!=null||RefreshPresence())throw new InvalidOperationException("请先结束游戏并停止录制，再查录像中的 RP。");
        if(cutJob!=null)throw new InvalidOperationException("上一项回放任务还在进行。");
        string name=(string)req["name"];
        if(!ClipBuffer.Valid(name)||!name.EndsWith(".mp4",StringComparison.Ordinal))throw new ArgumentException("只能查看本档案的 MP4 录像。");
        var parts=name.Split('_');
        int length;
        if(parts.Length<5||parts[3]!="1920"||parts[4]!="1080"||!Int32.TryParse(parts[2],NumberStyles.None,CultureInfo.InvariantCulture,out length)||length<500||length>120000)
            throw new ArgumentException("请使用跃点录制的 1080p 原片。");
        var file=new FileInfo(Path.Combine(ClipDir,name));
        if(!file.Exists||file.Length<200||file.Length>1073741824L)throw new IOException("原片不可用，请刷新列表。");
        foreach(var item in new FileSystemInfo[]{file,file.Directory,file.Directory.Parent})
            if((item.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("不能通过链接读取录像。");
        string exe=ClipBuffer.EncoderPath();
        if(exe==null)throw new IOException("查看回放 RP 需要 FFmpeg，请检查安装目录。");
        using(var fileLock=new FileStream(file.FullName,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var job=new CancellationTokenSource()){
            cutJob=job;
            try{
                job.CancelAfter(45000);
                var result=await Task.Run(()=>ScanRecordedRanks(exe,file.FullName,length,job.Token));
                if(active!=owner||closing||capture!=null||job.IsCancellationRequested)throw new OperationCanceledException();
                return result;
            }catch(OperationCanceledException){throw new IOException("已停止查找回放 RP。");}
            finally{cutJob=null;}
        }
    }
    static object ScanRecordedRanks(string exe,string path,int length,CancellationToken token){
        token.ThrowIfCancellationRequested();
        const int frequency=3;
        string args="-nostdin -hide_banner -loglevel error -filter_threads 1 -threads 2 -protocol_whitelist file -f mov -i \""+
                    path+"\" -t 120 -map 0:v:0 -an -sn -dn -vf fps=3,crop=160:150:1760:0 -pix_fmt bgra -threads 1 -f rawvideo pipe:1";
        var engine=new RankHud();
        var changes=new List<int[]>();
        var bytes=new byte[160*150*4];
        int? candidate=null,prior=null;int sighting=-1;
        using(var worker=new Process{StartInfo=new ProcessStartInfo{FileName=exe,Arguments=args,UseShellExecute=false,CreateNoWindow=true,
                RedirectStandardOutput=true,RedirectStandardError=true,WorkingDirectory=Path.GetDirectoryName(exe)}}){
            worker.Start();
            try{
                try{worker.PriorityClass=ProcessPriorityClass.BelowNormal;}catch{}
                worker.ErrorDataReceived+=(s,e)=>{};worker.BeginErrorReadLine();
                using(token.Register(()=>{try{if(!worker.HasExited)worker.Kill();}catch{}}))
                using(var stream=worker.StandardOutput.BaseStream){
                    for(int i=0;i<120*frequency+1;i++){
                        token.ThrowIfCancellationRequested();
                        int n=0;
                        while(n<bytes.Length){
                            int step=stream.Read(bytes,n,bytes.Length-n);
                            if(step==0)break;
                            n+=step;
                        }
                        if(n!=bytes.Length)break;
                        var result=engine.Inspect(bytes,160,150,1);
                        if(result==null)continue;
                        if(candidate==result.rp&&i-sighting<=3&&prior!=candidate){
                            int at=(1000*sighting+500)/frequency;
                            if(at<=length)changes.Add(new[]{at,result.rp});
                            prior=candidate;
                        }
                        sighting=i;candidate=result.rp;
                    }
                    token.ThrowIfCancellationRequested();
                    if(!worker.WaitForExit(3200)||worker.ExitCode!=0)throw new IOException("无法完整读取原片，请确认录像能正常播放。");
                }
            }finally{
                Array.Clear(bytes,0,bytes.Length);
                try{if(!worker.HasExited){worker.Kill();worker.WaitForExit(1400);}}catch{}
            }
        }
        return changes;
    }
}
