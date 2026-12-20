using System;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Text.RegularExpressions;

// Retain complete, independently decodable half-second GOPs in RAM.
// Gfxcapture -> D3D11 -> selected encoder. Only compressed data crosses the pipe.
sealed class ClipBuffer:IDisposable {
    sealed class Chunk {
        public byte[] header,body;
        public int count;
        public long soundEnd;
        public int Size{get{return header.Length+body.Length;}}
        public void Write(Stream s){s.Write(header,0,header.Length);s.Write(body,0,body.Length);}
    }
    sealed class Pending {
        internal int reason;
        internal long at,until,limit;
        internal List<Chunk> data;
        // Only event code and playback offset are saved. OCR text stays in RAM.
        internal readonly List<int[]> marks=new List<int[]>();
        internal void AddMark(int code,long delay,int age){
            int offset=Math.Max(0,data.Sum(item=>item.count)*1000/60+(int)Math.Min(500,Math.Max(0,delay))-age);
            if(marks.Count>=16||marks.Any(m=>m[0]==code&&offset-m[1]<((code==7||code==8)?250:1200)))return;
            marks.Add(new[]{code,offset});
        }
        internal Chunk cover;
        internal ReplayAudio sound;
    }
    readonly object gate=new object();
    readonly Queue<Chunk> ring=new Queue<Chunk>();
    readonly Action<string,string> report;
    readonly string dir,exe;
    readonly int seconds,rate,cap;
    readonly bool good,bad,game,mic;
    ReplayAudio audio;
    long lastEnd;
    readonly Stopwatch clock=Stopwatch.StartNew();
    Process encoder;
    IntPtr target;
    readonly int requested;
    volatile int selected;
    static readonly string[] EngineNames={"检测中","NVENC","AMD AMF","Intel QSV","CPU x264","AMD AMF 兼容"};
    public string Engine{get{return EngineNames[selected];}}
    int[] sequence;
    int attempt;
    long launched;
    Pending pending;
    Timer watchdog;
    byte[] ftyp,moov;
    long last;
    int frames,bytes;
    static int jobs;
    int previousFrames,previousDuplicates,totalFrames,totalDuplicates,updates;
    volatile bool off;
    volatile bool reduced;
    volatile int late;
    long checkClock;
    public bool Late{get{return late>=2;}}
    public void Conserve(bool value){reduced=value;}
    public void Protect(){Pause("系统负载持续过高，为保障游戏已暂停录像。请在负载恢复后重新开启。");}
    public void Usage(out long time,out long memory){
        time=memory=0;
        try{
            var proc=encoder;
            if(proc==null||off)return;
            proc.Refresh();
            time=proc.TotalProcessorTime.Ticks;memory=proc.PrivateMemorySize64;
        }catch{}
    }
    public bool Active{get{return !off;}}
    public bool AutoCues{get{return !off&&(good||bad);}}
    public int Updates{get{return Volatile.Read(ref updates);}}
    public static int Jobs{get{return Volatile.Read(ref jobs);}}
    public static string EncoderPath(){
        // Use explicit local locations only. Do not invoke a command shell or search the working directory.
        string[] candidates={Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"ffmpeg.exe"),@"C:\ffmpeg\bin\ffmpeg.exe",Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"ffmpeg","bin","ffmpeg.exe")};
        return candidates.FirstOrDefault(File.Exists);
    }
    public ClipBuffer(string folder,int sec,int level,bool highlights,bool fails,Action<string,string> callback,int engine=0,bool gameSound=true,bool microphone=false){
        if((sec!=8&&sec!=15&&sec!=25)||level<0||level>2)throw new Exception("请检查录像设置。");
        if(engine<0||engine>5)throw new ArgumentException("未知录像编码器");
        requested=engine;game=gameSound;mic=microphone;
        dir=folder;seconds=sec;rate=new[]{18,28,40}[level];report=callback;good=highlights;bad=fails;
        cap=(sec+1)*(rate+6)*125000;
        exe=EncoderPath();
        if(exe==null)throw new Exception("未找到 FFmpeg。请将支持 gfxcapture 的 ffmpeg.exe 放在助手旁边，或使用「自动记录」仅识别结算。");
        Directory.CreateDirectory(dir);CheckSpace();
    }
    void CheckSpace(){
        if(new DriveInfo(Path.GetPathRoot(dir)).AvailableFreeSpace<512L*1024*1024)
            throw new IOException("磁盘可用空间不足 512 MB，无法保存新片段。");
        if(new DirectoryInfo(dir).EnumerateFiles().Where(f=>Valid(f.Name)).Sum(f=>f.Length)>=5L*1024*1024*1024)
            throw new IOException("本档案的片段已达 5 GB，请先移出部分录像。");
    }
    Process Create(string args,bool record){
        var info=new ProcessStartInfo{
            FileName=exe,Arguments="-nostdin -hide_banner -nostats -loglevel error "+args,
            UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=record,RedirectStandardError=true,RedirectStandardInput=!record
        };
        return new Process{StartInfo=info};
    }
    public void Start(IntPtr hwnd){
        target=hwnd;
        watchdog=new Timer(Check,null,2000,1000);
        try{
            sequence=VideoEngines.Order(requested);
            if(game||mic){
                // Include the bounded combat tail and mux scheduling margin.
                audio=new ReplayAudio(hwnd,seconds+5,game,mic,Pause);
                audio.Start();
            }
            Launch(sequence[0]);
        }
        catch{Dispose();throw;}
    }
    void Launch(int choice){
        bool nv=choice==1,cpu=choice==4;
        bool amd=choice==2||choice==5;
        string vendor=nv?"0x10DE":amd?"0x1002":"0x8086";
        string init="-init_hw_device d3d11va=cap"+(cpu?"":":,vendor_id="+vendor)+" -filter_hw_device cap ";
        string graph="gfxcapture=hwnd="+target.ToInt64()+":capture_cursor=0:width=1920:height=1080:resize_mode=scale_aspect:max_framerate=144,setpts='if(isnan(PREV_INPTS),0,PREV_OUTPTS+min(PTS-PREV_INPTS,0.25/TB))'";
        // Rate-limit the texture reads. Newer AMF drivers accept BGRA, avoiding
        // a full-resolution software conversion per frame. NV12 is the fallback.
        if(!nv){
            graph+=",fps=60,hwdownload,format=bgra";
            if(choice!=2)graph+=cpu?",format=yuv420p":",format=nv12";
        }
        string codec;
        if(nv)codec="h264_nvenc -preset p3 -tune ll -rc vbr -cq "+(rate==18?22:rate==28?19:16)+" -rc-lookahead 0 -zerolatency 1 -surfaces 4 -delay 0";
        else if(amd)codec=VideoEngines.AmfCodec;
        else if(choice==3)codec="h264_qsv -preset veryfast -look_ahead 0 -async_depth 3 -forced_idr 1 -force_key_frames expr:gte(n,n_forced*30)";
        else codec="libx264 -preset ultrafast -tune zerolatency -threads 3 -sc_threshold 0";
        string args="-stats_period 1 -progress pipe:2 "+init+(nv?"":"-filter_complex_threads 2 ")+"-filter_complex \""+graph+"[v]\" -map [v] -an -r 60 -fps_mode cfr -c:v "+codec+" -b:v "+rate+"M -maxrate "+(amd?rate:rate+4)+"M -bufsize "+rate+"M -bf 0 -g 30 -movflags +frag_keyframe+empty_moov+default_base_moof -video_track_timescale 60000 -flush_packets 1 -f mp4 pipe:1";
        lock(gate){
            if(off)return;
            selected=choice;previousFrames=previousDuplicates=totalFrames=totalDuplicates=0;
            checkClock=0;late=0;launched=clock.ElapsedMilliseconds;
            ftyp=null;moov=null;
            var p=Create(args,true);
            encoder=p;
            p.ErrorDataReceived+=Progress;
            p.Start();
            if(cpu)try{p.PriorityClass=ProcessPriorityClass.BelowNormal;}catch{}
            p.BeginErrorReadLine();
            Task.Factory.StartNew(()=>Pump(p),CancellationToken.None,TaskCreationOptions.LongRunning,TaskScheduler.Default);
        }
    }
    void Progress(object sender,DataReceivedEventArgs e){
        string line=e.Data;if(line==null||off||sender!=encoder)return;
        int n;
        if(line.StartsWith("frame=")&&int.TryParse(line.Substring(6),out n))totalFrames=n;
        else if(line.StartsWith("dup_frames=")&&int.TryParse(line.Substring(11),out n))totalDuplicates=n;
        else if(line.StartsWith("progress=")){
            int delta=totalFrames-previousFrames;
            long now=clock.ElapsedMilliseconds,span=now-checkClock;
            late=checkClock!=0&&span>650&&delta*1000L<span*48&&delta>0?late+1:0;
            checkClock=now;
            if(delta>0)Volatile.Write(ref updates,selected!=1?-1:Math.Max(0,60-(int)Math.Round(60.0*(totalDuplicates-previousDuplicates)/delta)));
            previousFrames=totalFrames;previousDuplicates=totalDuplicates;
        }
#if CHECK
        else if(!line.Contains("="))DebugLog(line);
#endif
    }
#if CHECK
    static void DebugLog(string s){try{File.AppendAllText("encoder-log.txt",s+Environment.NewLine);}catch{}}
#endif
    static int Number(byte[] b,int i){return (b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3];}
    static void Read(Stream s,byte[] b,int i){
        while(i<b.Length){
            int n=s.Read(b,i,b.Length-i);
            if(n==0)throw new EndOfStreamException();
            i+=n;
        }
    }
    static int Count(byte[] moof){
        for(int i=4;i<=moof.Length-12;i++){
            if(Number(moof,i)!=0x7472756e)continue;
            int n=Number(moof,i+8);
            if(n>=1&&n<=60)return n;
        }
        throw new InvalidDataException("帧分组无效");
    }
    void Pump(Process p){
        try{
            using(var s=p.StandardOutput.BaseStream){
                var first=new byte[8];byte[] head=null;
                while(!off){
                    Read(s,first,0);
                    int size=Number(first,0),kind=Number(first,4);
                    if(size<8||size>12000000)throw new InvalidDataException();
                    var b=new byte[size];Buffer.BlockCopy(first,0,b,0,8);Read(s,b,8);
                    if(kind==0x66747970)ftyp=b;
                    else if(kind==0x6d6f6f76)moov=b;
                    else if(kind==0x6d6f6f66)head=b;
                    else if(kind==0x6d646174&&head!=null&&ftyp!=null&&moov!=null){
                        Receive(new Chunk{header=head,body=b,count=Count(head)});head=null;
                    }
                }
            }
        }catch(Exception ex){
#if CHECK
            if(!off)DebugLog(ex.ToString());
#endif
            if(!off&&last==0&&attempt+1<sequence.Length&&Capture.Matches(target)){
                try{
                    if(!p.HasExited)p.Kill();
                    Launch(sequence[++attempt]);
                    return;
                }catch(Exception retry){Debug.WriteLine(retry.Message);}
            }
            if(!off)Pause(lockedMessage());
            Debug.WriteLine(ex.Message);
        }finally{p.Dispose();}
    }
    string lockedMessage(){
        if(last!=0)return "录像意外停止，请检查显卡负载和窗口状态。";
        if(requested==2||requested==5)return "AMD AMF 启动失败。请运行 AMD 自检，检查 Radeon 驱动及其他录制程序。";
        return requested==0?"没有找到可用的硬件编码器。可在录像设置中手动选择 CPU。":"所选编码器启动失败，请改用自动选择或检查显卡驱动。";
    }
    void Receive(Chunk c){
        lock(gate){
            if(off)return;
            if(last!=0&&clock.ElapsedMilliseconds-last>3000){
                Flush();ring.Clear();frames=bytes=0;
            }
            last=clock.ElapsedMilliseconds;
            // The next key frame flushes this fragment. Keep adjacent GOPs sample-contiguous,
            // but re-anchor on a long stall instead of saving unrelated audio from the pause.
            long boundary=ReplayAudio.Now-1440,expected=lastEnd+c.count*800;
            c.soundEnd=lastEnd!=0&&Math.Abs(boundary-expected)<4800?expected:boundary;
            lastEnd=c.soundEnd;
            ring.Enqueue(c);bytes+=c.Size;frames+=c.count;
            while(ring.Count>1&&(frames>(reduced?8:seconds)*60||bytes>cap)){
                var old=ring.Dequeue();bytes-=old.Size;frames-=old.count;
            }
            if(pending!=null){
                pending.data.Add(c);
                if(pending.cover==null)pending.cover=c;
                if(last>=pending.until||pending.data.Count>(seconds+11)*2||pending.data.Sum(part=>part.count)>(seconds+10)*60)Flush();
            }
        }
    }
    void Check(object state){
        if(off)return;
        lock(gate){
            if(off)return;
            var age=clock.ElapsedMilliseconds-last;
            if(age>2500)Volatile.Write(ref updates,0);
            if(pending!=null&&clock.ElapsedMilliseconds>pending.until+1100)Flush();
            if(last!=0||clock.ElapsedMilliseconds-launched<8000)return;
            if(encoder!=null&&attempt+1<sequence.Length&&Capture.Matches(target)){
                try{if(!encoder.HasExited)encoder.Kill();return;}catch{}
            }
        }
        Pause("未收到编码画面，请检查游戏是否最小化，或关闭占用硬件编码器的其他录制程序。");
    }
    public object Stats(){
        lock(gate)return new{on=!off,frames=frames,bytes=Math.Max(bytes,pending==null?0:pending.data.Sum(c=>c.Size))+(audio==null?0:audio.Bytes),sound=audio==null?null:audio.Stats(),span=frames*1000/60,w=1920,h=1080,fps=60,engine=Engine,limit=reduced?8:seconds,source=Updates,mbps=rate,writing=pending!=null||Jobs>0};
    }
    // Prefer the action over a later scoreboard. The first mark anchors the
    // lead-in. Related marks move the end; very long fights split into
    // overlapping clips instead of pinning the encoder ring indefinitely.
    static int Priority(int code){
        switch(code){
            case 1:return 8;
            case 9:return 7;
            case 7:return 6;
            case 8:return 5;
            case 4:return 4;
            case 6:return 3;
            case 5:case 3:case 2:return 2;
            default:return 1;
        }
    }
    public bool Mark(int reason,int age=0){
        bool failure=reason==5||reason==6;
        if(reason<0||reason>9||reason>0&&!(failure?bad:good)||age<0||age>1800)return false;
        lock(gate){
            long now=clock.ElapsedMilliseconds;
            if(off||reason==0&&ring.Count==0||now-last>4000)return false;
            bool fight=reason==4||reason>=6;
            int tail=reason==0?0:fight?4250:3000;
            if(pending!=null&&reason!=0&&(now>pending.until+550||now+tail>pending.limit))Flush();
            if(pending==null){
                if(Jobs>=2){report("error","正在处理前两个片段，请稍后再试。");return false;}
                pending=new Pending{reason=reason,at=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),until=now+tail,limit=now+9650,data=ring.ToList()};
            }
            pending.AddMark(reason,now-last,age);
            if(Priority(reason)>=Priority(pending.reason)){
                pending.reason=reason;
                if(fight&&pending.data.Count>0)pending.cover=pending.data.Last();
            }
            pending.until=Math.Max(pending.until,now+tail);
            return true;
        }
    }
    void Flush(){
        var p=pending;pending=null;
        if(p==null)return;
        if(p.data.Count==0){report("error","没有可保存的画面。");return;}
        p.sound=audio;
        Interlocked.Increment(ref jobs);
        Task.Run(()=>{
            try{Export(p);}
            catch(Exception e){report("error","片段未保存。"+e.Message);}
            finally{p.data.Clear();Interlocked.Decrement(ref jobs);}
        });
    }
    void Pause(string notice){
        if(Stop())report("paused",notice+" 结算识别继续。");
    }
    bool Stop(){
        lock(gate){
            if(off)return false;
            off=true;
            if(watchdog!=null)watchdog.Dispose();
            if(audio!=null)audio.Dispose();
            Flush();ring.Clear();frames=bytes=0;
            audio=null;
        }
        try{if(encoder!=null&&!encoder.HasExited)encoder.Kill();}catch(InvalidOperationException){}catch(System.ComponentModel.Win32Exception){}
        return true;
    }
    public void Dispose(){Stop();}
    // Supply PCM through a one-use pipe. No scratch audio files or continuously running AAC encoder.
    void SaveFile(List<Chunk> parts,string options,string destination,byte[] sound=null){
        string name="Droplog-"+Guid.NewGuid().ToString("N");
        using(var channel=sound==null?null:new NamedPipeServerStream(name,PipeDirection.Out,1,PipeTransmissionMode.Byte,PipeOptions.Asynchronous))
        using(var cancel=new CancellationTokenSource()){
            string input=sound==null?"-an ":"-f s16le -ar 48000 -ac 2 -i \"\\\\.\\pipe\\"+name+"\" -map 0:v:0 -map 1:a:0 -c:a aac -b:a 192k -movflags +faststart ";
            var args="-y -threads 1 -probesize 512k -analyzeduration 500000 -f mp4 -i pipe:0 "+input+options+" \""+destination+"\"";
            Task transfer=null;
            if(channel!=null)transfer=SendPcm(channel,sound,cancel.Token);
            try{
                RunExport(args,destination,parts);
                if(transfer!=null)transfer.GetAwaiter().GetResult();
            }finally{
                cancel.Cancel();
                if(transfer!=null&&transfer.IsFaulted)Debug.WriteLine(transfer.Exception);
            }
        }
    }
    static async Task SendPcm(NamedPipeServerStream channel,byte[] sound,CancellationToken token){
        await channel.WaitForConnectionAsync(token).ConfigureAwait(false);
        await channel.WriteAsync(sound,0,sound.Length,token).ConfigureAwait(false);
        // FFmpeg reads the raw stream until EOF before finalizing the movie.
        channel.WaitForPipeDrain();
        channel.Dispose();
    }
    void RunExport(string args,string destination,List<Chunk> parts){
        using(var p=Create(args,false)){
            p.Start();
            try{
                try{p.PriorityClass=ProcessPriorityClass.BelowNormal;}catch{}
                var errors=p.StandardError.ReadToEndAsync();
                using(var pipe=p.StandardInput.BaseStream){
                    pipe.Write(ftyp,0,ftyp.Length);pipe.Write(moov,0,moov.Length);
                    foreach(var c in parts)c.Write(pipe);
                }
                if(!p.WaitForExit(15000)||p.ExitCode!=0||!File.Exists(destination)||new FileInfo(destination).Length<200){
#if CHECK
                    if(errors.IsCompleted)DebugLog(errors.Result);
#endif
                    throw new IOException("封装视频失败，请检查本地空间。");
                }
            }finally{if(!p.HasExited)p.Kill();}
        }
    }
    void Export(Pending p){
        try{CheckSpace();}catch(IOException err){if(off)throw;Pause(err.Message);return;}
        int count=p.data.Sum(c=>c.count),duration=count*1000/60;
        byte[] sound=p.sound==null?null:p.sound.Mix(p.data.Select(c=>c.soundEnd).ToArray(),p.data.Select(c=>c.count).ToArray(),count);
        string stem=p.at+"_"+p.reason+"_"+duration+"_1920_1080_"+Guid.NewGuid().ToString("N").Substring(0,10);
        string path=Path.Combine(dir,stem),tmp=path+".work.mp4";
        try{
            SaveFile(p.data,"-c:v copy -video_track_timescale 60000 -f mp4",tmp,sound);
            try{SaveFile(new List<Chunk>{p.cover??p.data.Last()},"-frames:v 1 -vf scale=640:360 -threads 1 -q:v 3 -update 1",path+".jpg");}
            catch(Exception ex){Debug.WriteLine(ex.Message);}
            File.Move(tmp,path+".mp4");
            try{
                using(var f=new FileStream(path+".marks",FileMode.CreateNew,FileAccess.Write,FileShare.Read))
                using(var writer=new StreamWriter(f))
                    foreach(var m in p.marks)writer.WriteLine(m[0]+","+Math.Min(Math.Max(0,duration-17),m[1]));
            }catch(Exception ex){Debug.WriteLine(ex.Message);}
            report("saved",stem+".mp4");
        }finally{try{if(File.Exists(tmp))File.Delete(tmp);}catch(IOException){}}
    }
    public static bool Valid(string name){
        return name!=null&&Regex.IsMatch(name,@"^\d{13}_[0-9]_\d{1,7}_\d{1,4}_\d{1,4}_[0-9a-f]{10}\.(mp4|avi)\z");
    }
    public static int[][] Markers(string dir,string name){
        if(!Valid(name))throw new ArgumentException("片段名称无效。");
        var list=new List<int[]>();
        var f=new FileInfo(Path.ChangeExtension(Path.Combine(dir,name),".marks"));
        if(!f.Exists||f.Length>512||(f.Attributes&FileAttributes.ReparsePoint)!=0)return list.ToArray();
        foreach(string line in File.ReadLines(f.FullName).Take(16)){
            if(!Regex.IsMatch(line,@"^[0-9],[0-9]{1,7}\z"))continue;
            var v=line.Split(',');list.Add(new[]{Int32.Parse(v[0]),Int32.Parse(v[1])});
        }
        return list.ToArray();
    }
    // Keep human bookmarks separate from detector metadata, using a distinct
    // signature and the complete source filename for old libraries.
    const string PinHeader="DL-PINS-1";
    static int[] ReadPins(string path,int duration){
        var f=new FileInfo(path);
        if(!f.Exists)return new int[0];
        if((f.Attributes&FileAttributes.ReparsePoint)!=0||f.Length>200)throw new IOException("标记文件不可用。");
        string[] list=File.ReadAllLines(path);
        if(list.Length<1||list.Length>9||list[0]!=PinHeader)throw new IOException("标记格式不受支持，已保留原文件。");
        var values=new List<int>();
        foreach(string line in list.Skip(1)){
            int ms;
            if(!Regex.IsMatch(line,@"^[0-9]{1,7}\z")||!Int32.TryParse(line,out ms)||ms>=duration||
                (values.Count>0&&ms-values.Last()<250))throw new IOException("时间标记异常，已保留原文件。");
            values.Add(ms);
        }
        return values.ToArray();
    }
    public static int[] UserPins(string dir,string name,int? at=null,bool add=false,string expected=null){
        if(!Valid(name)||!name.EndsWith(".mp4",StringComparison.Ordinal))throw new ArgumentException("不支持这个片段。");
        var folder=new DirectoryInfo(dir);
        var movie=new FileInfo(Path.Combine(folder.FullName,name));
        if(!folder.Exists||!movie.Exists||(movie.Attributes&FileAttributes.ReparsePoint)!=0||
           (folder.Attributes&FileAttributes.ReparsePoint)!=0||(folder.Parent.Attributes&FileAttributes.ReparsePoint)!=0)
            throw new IOException("请先刷新当前档案的录像。");
        int duration=Int32.Parse(name.Split('_')[2]);
        if(duration<1||duration>120000)throw new IOException("当前片段时长不支持标记。");
        string path=movie.FullName+".pins";
        bool existed=File.Exists(path);
        var list=new List<int>(ReadPins(path,duration));
        if(!at.HasValue)return list.ToArray();
        if(at.Value<0||at.Value>=duration)throw new ArgumentException("标记时间超出原片。");
        if(String.Join(",",list)!=expected)throw new IOException("标记已经变化，请重新打开片段。");
        if(add){
            if(list.Count>=8)throw new ArgumentException("每个片段最多添加 8 个标记。");
            if(list.Any(n=>Math.Abs(n-at.Value)<250))throw new ArgumentException("这里已有手动标记。");
            list.Add(at.Value);
            list.Sort();
        }else if(!list.Remove(at.Value))throw new ArgumentException("没有找到对应的手动标记。");
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        using(var locked=new FileStream(movie.FullName,FileMode.Open,FileAccess.Read,FileShare.Read)){
            try{
                using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                using(var writer=new StreamWriter(file)){
                    writer.WriteLine(PinHeader);
                    foreach(int ms in list)writer.WriteLine(ms);
                    writer.Flush();file.Flush(true);
                }
                if(existed)File.Replace(temp,path,null);else File.Move(temp,path);
            }finally{
                try{if(File.Exists(temp))File.Delete(temp);}catch(IOException){}catch(UnauthorizedAccessException){}
            }
        }
        return list.ToArray();
    }

    public static bool Trash(string dir,string name){
        if(!Valid(name))throw new ArgumentException("片段名称无效。");
        var folder=new DirectoryInfo(dir);
        if(!folder.Exists)return false;
        var file=new FileInfo(Path.Combine(folder.FullName,name));
        var thumb=new FileInfo(Path.ChangeExtension(file.FullName,".jpg"));
        var marks=new FileInfo(Path.ChangeExtension(file.FullName,".marks"));
        if(!file.Exists)return false;
        if((folder.Attributes&FileAttributes.ReparsePoint)!=0||(folder.Parent.Attributes&FileAttributes.ReparsePoint)!=0||
            (file.Attributes&FileAttributes.ReparsePoint)!=0||(marks.Exists&&(marks.Attributes&FileAttributes.ReparsePoint)!=0)||(thumb.Exists&&(thumb.Attributes&FileAttributes.ReparsePoint)!=0))
            throw new IOException("为避免误删，无法处理链接到其他位置的文件。");
        string pins=file.FullName+".pins";
        bool ownPins=false;
        if(File.Exists(pins))try{
            ReadPins(pins,Int32.Parse(name.Split('_')[2]));ownPins=true;
        }catch(IOException){}catch(UnauthorizedAccessException){}
        Recycle(file.FullName);
        if(ownPins)try{Recycle(pins);}catch(Exception ex){Debug.WriteLine(ex.Message);}
        if(marks.Exists)try{Recycle(marks.FullName);}catch(Exception ex){Debug.WriteLine(ex.Message);}
        if(thumb.Exists)try{Recycle(thumb.FullName);}catch(Exception){throw new IOException("视频已移至回收站，封面被占用，请在片段文件夹中清理。");}
        return true;
    }
    static void Recycle(string path){
#if CHECK
        File.Move(path,path+".test-trash");
#else
        Microsoft.VisualBasic.FileIO.FileSystem.DeleteFile(path,Microsoft.VisualBasic.FileIO.UIOption.OnlyErrorDialogs,
            Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin,Microsoft.VisualBasic.FileIO.UICancelOption.ThrowException);
#endif
    }
    public static object Library(string dir){
        if(!Directory.Exists(dir))return new object[0];
        return new DirectoryInfo(dir).EnumerateFiles().Where(f=>Valid(f.Name)).OrderByDescending(f=>f.Name)
            .Select(f=>new{name=f.Name,size=f.Length}).Take(500).ToArray();
    }
}


