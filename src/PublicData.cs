using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading.Tasks;

static class PublicData {
    static readonly string[] pages={
        "https://apexlegendsstatus.com/current-map/battle_royale/ranked",
        "https://apexlegendsstatus.com/current-map/battle_royale/pubs",
        "https://apexlegendsstatus.com/current-map/wildcard/pubs",
        "https://apexlegendsstatus.com/current-map/mixtape/pubs",
        "https://apexlegendsstatus.com/points-for-predator",
        "https://apexlegendsstatus.com/new-season-countdown",
        "https://www.ea.com/games/apex-legends/apex-legends/news",
        "https://www.ea.com/games/apex-legends/apex-legends/news/winter-express-event",
        "https://tools.skycraft.cn/apex/en-US/maprotation"
    };
    internal static string Page(int i){
        if(i<0||i>=pages.Length)throw new ArgumentException("未知来源");
        return pages[i];
    }
    internal static Task<string> Fetch(int i){
        if(i<0||i>5&&i!=8)throw new ArgumentException("未知来源");
#if CHECK
        var path=new []{"ranked","pubs","wildall","mixall","cap","new","","","robot"}[i]+".html";
        if(!File.Exists("verify-network.txt"))return Task.FromResult(File.Exists(path)?File.ReadAllText(path):"");
#endif
        return Read(Page(i));
    }
    internal static async Task<object> Probe(int i){
        string[] urls={Page(8),Ladder.Page("PC"),Page(4),MatchViewer.Url(8),MatchViewer.Url(0)};
        if(i<0||i>=urls.Length)throw new ArgumentException("未知数据源");
        var sw=Stopwatch.StartNew();
        try{
            string data=await Read(urls[i],i==1||i==2);
            bool ok=false;
            switch(i){
                case 0:ok=data.Contains("__NUXT_DATA__")&&data.Contains("rankedSchedule");break;
                case 1:ok=Ladder.Parse("PC",data)!=null;break;
                case 2:ok=Ladder.Parse("all",data)!=null;break;
                case 3:ok=data.Contains("APEX赛事")||data.Contains("APEX英雄赛事");break;
                case 4:ok=data.Contains("champs-2027")||data.Contains("ALGS");break;
            }
            return new{ok=ok,ms=sw.ElapsedMilliseconds};
        }catch{return new{ok=false,ms=sw.ElapsedMilliseconds};}
    }
    internal static Task<string> Read(string url,bool ranking=false){
        return Task.Run(()=>{
            // Windows curl supports modern TLS even on machines with legacy .NET defaults.
            // No shell, user URL, redirects, optional config file or saved session.
            var start=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"curl.exe"),
                "-q --noproxy * --silent --fail "+(ranking?"--http1.1 --compressed --connect-timeout 11 --max-time 32 ":"--connect-timeout 3 --max-time 7 ")+"--max-filesize 3000000 \""+url+"\""){
                UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8
            };
            using(var p=Process.Start(start)){
                var result=new StringBuilder();var data=new char[8192];int count;
                while((count=p.StandardOutput.Read(data,0,data.Length))>0){
                    if(result.Length+count>3000000){
                        if(!p.HasExited)p.Kill();
                        throw new IOException("公开数据页面过大");
                    }
                    result.Append(data,0,count);
                }
                if(!p.WaitForExit(1000)||p.ExitCode!=0)throw new IOException("公开数据暂时无法获取");
                return result.ToString();
            }
        });
    }

}
