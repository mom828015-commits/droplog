using System;
using System.IO;
using System.Globalization;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

// Input is an active-profile recording or one fixed local sample. Offsets are in milliseconds.
// The output location comes from the native picker. No input is replaced.
partial class Dashboard {
    CancellationTokenSource cutJob;
    void CancelCut(){if(cutJob!=null)cutJob.Cancel();}
    void CanCut(int owner){
        if(owner!=active||closing)throw new InvalidOperationException("档案已切换，请重新打开片段。");
        if(playing||capture!=null||RefreshPresence())throw new InvalidOperationException("请先结束游戏并停止录制，再另存选段。");
    }
    string ChooseCut(long stamp,bool muted){
        string label="跃点-"+DateTimeOffset.FromUnixTimeMilliseconds(stamp).LocalDateTime.ToString("yyyyMMdd-HHmmss",CultureInfo.InvariantCulture)+(muted?"-静音":"-选段");
#if CHECK
        string dir=Path.Combine(root,"cut-test");
        Directory.CreateDirectory(dir);
        return Path.Combine(dir,label+"-"+Guid.NewGuid().ToString("N").Substring(0,8)+".mp4");
#else
        using(var picker=new SaveFileDialog()){
            picker.Title="另存选段 · 请使用新文件名";
            picker.AddExtension=true;
            picker.OverwritePrompt=false;
            picker.CheckPathExists=true;
            picker.RestoreDirectory=true;
            picker.Filter="MP4 视频 (*.mp4)|*.mp4";picker.DefaultExt="mp4";
            picker.FileName=label+"-"+DateTime.Now.ToString("HHmmss",CultureInfo.InvariantCulture)+".mp4";
            picker.InitialDirectory=Environment.GetFolderPath(Environment.SpecialFolder.MyVideos);
            return picker.ShowDialog(this)==DialogResult.OK?picker.FileName:null;
        }
#endif
    }
    async Task<object> ExportSlice(Dictionary<string,object> req){
        int owner=Convert.ToInt32(req["slot"]);
        if(cutJob!=null)throw new InvalidOperationException("上一段还在导出。");
        CanCut(owner);
        string name=(string)req["name"];
        bool sample=req.ContainsKey("sample")&&(bool)req["sample"];
        if(sample&&(name!="flight.mp4"||!FlightAvailable()))throw new IOException("试飞样片不可用，请重新完整解压内测包。");
        if(!sample&&(!ClipBuffer.Valid(name)||!name.EndsWith(".mp4",StringComparison.Ordinal)))throw new ArgumentException("只能从本档案中的 MP4 录像另存选段。");
        int start=Convert.ToInt32(req["start"]),end=Convert.ToInt32(req["end"]);
        bool muted=(bool)req["muted"];
        string[] parts=name.Split('_');
        int duration=sample?18000:Int32.Parse(parts[2],CultureInfo.InvariantCulture);
        if(start<0||end>duration||end<start+500L||duration>120000||(!sample&&(parts[3]!="1920"||parts[4]!="1080")))
            throw new ArgumentException("请在 1080p 原片中选择至少 0.5 秒，最长支持 120 秒的原片。");
        var file=new FileInfo(Path.Combine(sample?SampleDir:ClipDir,name));
        if(!file.Exists||file.Length<200L||file.Length>1024L*1024*1024)throw new FileNotFoundException("原片不可用，请刷新录像列表。");
        foreach(FileSystemInfo item in new FileSystemInfo[]{file,file.Directory,file.Directory.Parent})
            if((item.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("不支持通过链接导出录像。");
        string exe=ClipBuffer.EncoderPath();
        if(exe==null)throw new IOException("未找到 FFmpeg，请重新完整解压内测包。");
        using(var source=new FileStream(file.FullName,FileMode.Open,FileAccess.Read,FileShare.Read))
        using(var task=new CancellationTokenSource()){
            cutJob=task;
            try{
                string target=ChooseCut(sample?DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():Int64.Parse(parts[0],CultureInfo.InvariantCulture),muted);
                if(String.IsNullOrEmpty(target))return new{saved=false};
                CanCut(owner);
                task.Token.ThrowIfCancellationRequested();
                string full=Path.GetFullPath(target),parent=Path.GetDirectoryName(full);
                if(!String.Equals(Path.GetExtension(full),".mp4",StringComparison.OrdinalIgnoreCase)||full.StartsWith(@"\\",StringComparison.Ordinal)||full.Substring(2).Contains(":"))
                    throw new ArgumentException("请选择本机上的 MP4 文件。");
                if(File.Exists(full)||Directory.Exists(full))throw new IOException("没有覆盖已有文件，请换一个文件名再保存。");
                if(new DriveInfo(Path.GetPathRoot(full)).AvailableFreeSpace<256L*1024*1024)throw new IOException("目标磁盘空间不足，请释放至少 256 MiB。");
                string temp=Path.Combine(parent,".droplog-"+Guid.NewGuid().ToString("N")+".mp4");
                try{
                    await Task.Run(()=>EncodeSlice(exe,file.FullName,temp,start,end,muted,task.Token));
                    CanCut(owner);
                    task.Token.ThrowIfCancellationRequested();
                    var result=new FileInfo(temp);
                    if(!result.Exists||result.Length<300)throw new IOException("未生成可用视频，请检查原片。");
                    long bytes=result.Length;
                    File.Move(temp,full);
                    return new{saved=true,title=Path.GetFileName(full),size=bytes};
                }finally{
                    try{if(File.Exists(temp))File.Delete(temp);}catch(IOException){}catch(UnauthorizedAccessException){}
                }
            }catch(OperationCanceledException){return new{saved=false,stopped=true};}
            finally{cutJob=null;}
        }
    }
    static void EncodeSlice(string exe,string path,string temp,int start,int end,bool muted,CancellationToken token){
        token.ThrowIfCancellationRequested();
        string begin=(start/1000.0).ToString("0.000",CultureInfo.InvariantCulture);
        string span=((end-start)/1000.0).ToString("0.000",CultureInfo.InvariantCulture);
        string audio=muted?"-an ":"-map 0:a:0? -c:a aac -b:a 192k -ac 2 -ar 48000 ";
        string args="-nostdin -n -hide_banner -loglevel error -xerror -filter_threads 1 -threads 2 -ss "+begin+
            " -protocol_whitelist file -f mov -i \""+path+"\" -t "+span+" -map 0:v:0 "+audio+
            "-map_metadata -1 -map_chapters -1 -sn -dn -c:v libx264 -pix_fmt yuv420p -threads 2 -preset veryfast -crf 16 -movflags +faststart -f mp4 \""+temp+"\"";
        using(var p=new Process{StartInfo=new ProcessStartInfo{FileName=exe,Arguments=args,UseShellExecute=false,CreateNoWindow=true,RedirectStandardError=true,WorkingDirectory=Path.GetDirectoryName(exe)}}){
            p.Start();
            try{
                try{p.PriorityClass=ProcessPriorityClass.BelowNormal;}catch(Exception ex){Debug.WriteLine(ex.Message);}
                p.ErrorDataReceived+=(s,e)=>{};
                p.BeginErrorReadLine();
                var timer=Stopwatch.StartNew();
                while(!p.WaitForExit(90)){
                    token.ThrowIfCancellationRequested();
                    if(timer.ElapsedMilliseconds>180000)throw new TimeoutException("导出超时，请尝试较短的片段。");
                }
                token.ThrowIfCancellationRequested();
                if(p.ExitCode!=0)throw new IOException("导出失败，请检查原片、存储空间及随包的 FFmpeg。");
            }finally{
                try{if(!p.HasExited){p.Kill();p.WaitForExit(3000);}}catch(InvalidOperationException){}
            }
        }
    }
}
