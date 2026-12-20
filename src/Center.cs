using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

partial class Dashboard {
    bool liveAllowed,gamePresent;
    ReleaseChannel releases;
    void InitCenter(){
        releases=new ReleaseChannel(root);
        var monitor=new Timer{Interval=1600};
        monitor.Tick+=(s,e)=>RefreshPresence();
        FormClosed+=(s,e)=>monitor.Dispose();
        monitor.Start();
    }
    void PublishPresence(bool present){
        if(gamePresent==present)return;
        gamePresent=present;
        if(present)CancelCut();
        Send(new{evt="gamePresent",active=present});
    }
    bool RefreshPresence(){
        bool present;
        try{present=global::Capture.GamePresent();}catch{present=true;}
        PublishPresence(present);
        return present;
    }
    void RequireLive(){
        if(!liveAllowed)throw new Exception("仅限复盘模式已开启。需要录制或悬浮窗时，请到「全部工具 → 安全与更新」手动授权本次使用。");
    }
    void SetLiveAccess(bool allow,bool? showHud=null){
        liveAllowed=allow;
        overlay.Restrict(!allow,allow?showHud:null);
        Send(new{evt="liveAccessChanged",active=allow});
        if(!allow&&capture!=null){
            int run=capture.Run;
            StopWatching();
            Send(new{evt="ended",run=run,reason="已切换至仅限复盘，停止识别及录像。"});
        }
    }
    object Community(string raw){
        const int limit=256*1024;
        string path=Path.Combine(root,"community-v1.json");
        if(raw==null){
            if(!File.Exists(path))return new{raw=""};
            if(new FileInfo(path).Length>limit)throw new Exception("本地插件文件超过 256 KiB。");
            return new{raw=File.ReadAllText(path,Encoding.UTF8)};
        }
        if(Encoding.UTF8.GetByteCount(raw)>limit || !raw.StartsWith("[") || !raw.EndsWith("]"))
            throw new Exception("插件格式不正确或超过 256 KiB。");
        // The WebView validates each card against the schema on import and again on load.
        AtomicText.Save(path,raw);
        return true;
    }
}
static class AtomicText {
    internal static void Save(string path,string text){
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            File.WriteAllText(temp,text,new UTF8Encoding(false,true));
            if(File.Exists(path))File.Replace(temp,path,null);
            else File.Move(temp,path);
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
}
// The only foreign input we use is a strict release tag. Never run installers or follow asset URLs.
sealed class ReleaseChannel {
    readonly string file,pinned;
    readonly Version current=typeof(Entry).Assembly.GetName().Version;
    static readonly Regex Slug=new Regex(@"\A[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?/[a-zA-Z0-9_][a-zA-Z0-9._-]{0,99}\z");
    static readonly Regex Tag=new Regex(@"\Av?(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}\z");
    string repo="",latest="";
    bool automatic,busy;
    long checkedAt;
    static bool ValidRepo(string value){
        return value!=null&&Slug.IsMatch(value)&&!value.Contains("..")&&!value.EndsWith(".")&&!value.EndsWith(".git",StringComparison.OrdinalIgnoreCase);
    }
    static Version Parse(string label){
        Version v;
        return label!=null&&Tag.IsMatch(label)&&Version.TryParse(label.TrimStart('v'),out v)?v:null;
    }
    internal ReleaseChannel(string root){
        file=Path.Combine(root,"release-channel-v1.ini");
        pinned=Entry.Html("repository").Trim();
        if(pinned!=""&&!ValidRepo(pinned))throw new Exception("构建时指定的发布仓库无效。");
        repo=pinned;
        automatic=repo!="";
        try{
            if(!File.Exists(file)||new FileInfo(file).Length>1024)return;
            var a=File.ReadAllLines(file);
            if(a.Length!=4||!ValidRepo(a[0])||pinned!=""&&!pinned.Equals(a[0],StringComparison.OrdinalIgnoreCase))return;
            repo=a[0];automatic=a[1]=="1";
            long n;
            if(Parse(a[2])!=null&&Int64.TryParse(a[3],out n)&&n>0&&n<=DateTime.UtcNow.Ticks){
                latest=a[2];checkedAt=n;
            }
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    object State(){
        var v=Parse(latest);
        return new{repo=repo,pinned=pinned!="",automatic=automatic,version=current.ToString(3),latest=latest,
            newer=v!=null&&v>current,checkedAt=checkedAt==0?"":new DateTime(checkedAt,DateTimeKind.Utc).ToLocalTime().ToString("yyyy-MM-dd HH:mm")};
    }
    void Persist(string name,bool enabled,string tag,long time){
        AtomicText.Save(file,name+"\n"+(enabled?"1":"0")+"\n"+tag+"\n"+time);
        repo=name;automatic=enabled;latest=tag;checkedAt=time;
    }
    internal object Settings(Dictionary<string,object> args){
        if(args.ContainsKey("repo")){
            if(busy)throw new Exception("正在检查版本，请稍后再试。");
            string name=((string)args["repo"]).Trim();
            if(pinned!=""&&name!=pinned)throw new Exception("此版本的发布仓库已固定。");
            if(name!=""&&!ValidRepo(name))throw new Exception("请填写 GitHub 用户名/仓库名，不含网址或 .git 后缀。");
            Persist(name,name!=""&&(bool)args["automatic"],name==repo?latest:"",name==repo?checkedAt:0);
        }
        return State();
    }
    internal object Open(bool project){
        if(!ValidRepo(repo))throw new Exception("尚未设置 GitHub 仓库。");
        string link="https://github.com/"+repo+(project?"":Parse(latest)==null?"/releases":"/releases/tag/"+latest);
#if !CHECK
        Process.Start(new ProcessStartInfo(link){UseShellExecute=true});
#endif
        return link;
    }
    static string Fetch(string name){
        var req=(HttpWebRequest)WebRequest.Create("https://api.github.com/repos/"+name+"/releases/latest");
        req.Method="GET";req.UserAgent="Droplog-Release-Check";req.Accept="application/vnd.github+json";
        req.AllowAutoRedirect=false;req.Timeout=6500;req.ReadWriteTimeout=4500;
        const int limit=512*1024;
        using(var resp=(HttpWebResponse)req.GetResponse()){
            if(resp.StatusCode!=HttpStatusCode.OK||resp.ContentLength>limit)throw new Exception("GitHub 响应异常。");
            using(var stream=resp.GetResponseStream())
            using(var data=new MemoryStream()){
                byte[] buffer=new byte[8192];int n;
                var timer=Stopwatch.StartNew();
                while((n=stream.Read(buffer,0,buffer.Length))>0){
                    if(data.Length+n>limit||timer.ElapsedMilliseconds>8000)throw new Exception("版本信息过大或响应超时。");
                    data.Write(buffer,0,n);
                }
                return Encoding.UTF8.GetString(data.ToArray());
            }
        }
    }
    internal async Task<object> Check(Dictionary<string,object> args){
        bool silent=(bool)args["silent"];
        if(silent&&(!automatic||checkedAt>DateTime.UtcNow.AddHours(-24).Ticks))return State();
        if(!ValidRepo(repo))throw new Exception("请先设置发布仓库。");
        if(busy)throw new Exception("正在检查更新。");
        busy=true;
        try{
            string text;
#if CHECK
            await Task.Yield();
            text=(string)args["fixture"];
#else
            text=await Task.Run(()=>Fetch(repo));
#endif
            var result=new JavaScriptSerializer{MaxJsonLength=524288,RecursionLimit=16}.Deserialize<Dictionary<string,object>>(text);
            string tag=result["tag_name"] as string;
            if(!Object.Equals(result["draft"],false)||!Object.Equals(result["prerelease"],false)||Parse(tag)==null)
                throw new Exception("未发现格式有效的正式发布版本。");
            Persist(repo,automatic,tag,DateTime.UtcNow.Ticks);
            return State();
        }catch(WebException e){
            using(var response=e.Response as HttpWebResponse){
                if(response!=null&&response.StatusCode==HttpStatusCode.NotFound)throw new Exception("仓库不存在或尚无公开正式版。");
            }
            throw new Exception("GitHub 暂时无法访问，已保留上次结果。可稍后重试或手动下载新版。");
        }finally{busy=false;}
    }
}
