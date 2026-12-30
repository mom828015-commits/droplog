using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

// Fetch only these public leaderboard pages. No account, cookies, or service keys.
static class Ladder {
    static readonly Dictionary<string,string> Pages=new Dictionary<string,string>{
        {"PC","https://apexranked.com/"},
        {"PS4","https://apexranked.com/?platform=PS4"},
        {"X1","https://apexranked.com/?platform=X1"},
        {"all","https://apexlegendsstatus.com/points-for-predator"}
    };
    static readonly Dictionary<string,DateTime> next=new Dictionary<string,DateTime>();
    public static string Page(string key){
        if(key=="SWITCH")return "https://apexlegendsstatus.com/live-ranked-leaderboards/Battle_Royale/SWITCH";
        if(!Pages.ContainsKey(key))throw new Exception("未知榜单。");
        return Pages[key];
    }
    static Match Find(string text,string pattern){
        return Regex.Match(text,pattern,RegexOptions.IgnoreCase|RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(350));
    }
    static int? Number(string text,int limit=10000000){
        int n;
        return int.TryParse(text.Trim().Replace(",","").Replace("−","-"),NumberStyles.AllowLeadingSign,CultureInfo.InvariantCulture,out n)
            &&n>=-limit&&n<=limit?(int?)n:null;
    }
    static Exception Invalid(){return new Exception("暂未读到有效榜单，可能处于赛段重置或来源页面调整中。");}
    static string Split(string text){
        var m=Find(text,@"Season\s+(\d{1,3})\s+Split\s+(\d{1,2})\b");
        if(!m.Success)throw Invalid();
        return "S"+m.Groups[1].Value+" · 赛段 "+m.Groups[2].Value;
    }
    static long Stamp(string text,bool caps){
        DateTime value;
        if(caps){
            var time=Find(text,@"Updated\s+(\d{1,2} [a-z]{3} \d{4}, \d{1,2}:\d{2}) UTC");
            if(!DateTime.TryParseExact(time.Groups[1].Value,"d MMM yyyy, H:mm",CultureInfo.InvariantCulture,DateTimeStyles.None,out value))throw Invalid();
        }else{
            var time=Find(text,@"<span>\s*UPDATED\s+([a-z]{3} \d{1,2}, \d{1,2}:\d{2} [ap]m) (PST|PDT|UTC)\s*</span>");
            string zone=time.Groups[2].Value.ToUpperInvariant();
            int offset=zone=="PST"?8:zone=="PDT"?7:0;
            var now=DateTime.UtcNow;
            if(!DateTime.TryParseExact(time.Groups[1].Value+" "+now.AddHours(-offset).Year,"MMM d, h:mm tt yyyy",CultureInfo.InvariantCulture,DateTimeStyles.None,out value))throw Invalid();
            value=value.AddHours(offset);
            if(value>now.AddMonths(6))value=value.AddYears(-1);
        }
        if(value>DateTime.UtcNow.AddMinutes(15))throw Invalid();
        return new DateTimeOffset(value,TimeSpan.Zero).ToUnixTimeMilliseconds();
    }
    static object Overview(string html){
        var data=new Dictionary<string,object>();
        string[] blocks=html.Split(new[]{"class=\"pfp-card__plat\""},StringSplitOptions.None);
        for(int i=1;i<blocks.Length&&i<=6;i++){
            string s=blocks[i].Substring(0,Math.Min(2000,blocks[i].Length));
            var key=Find(s,@"pfp-pi--(PC|PS4|X1|SWITCH)\b").Groups[1].Value.ToUpperInvariant();
            var cut=Number(Find(s,@"pfp-card__val""\s*>\s*([\d,]+)\s*<small>RP").Groups[1].Value);
            var count=Number(Find(s,@"Masters and Preds\*?</span>\s*<b>([\d,]+)</b>").Groups[1].Value);
            if(key==""||!(cut>0)||!(count>=0))continue;
            var delta=Find(s,@"pfp-delta--(up|down|eq)""\s*>[^\d<]{0,25}([\d,]*)\s*in 24h");
            int? change=null;
            if(delta.Success){
                string dir=delta.Groups[1].Value;
                change=dir=="eq"?0:Number(delta.Groups[2].Value)*(dir=="down"?-1:1);
            }
            data[key]=new {cut=cut,combined=count,delta=change};
        }
        if(data.Count!=4)throw Invalid();
        return new {stamp=Stamp(html,true),split=Split(html),platforms=data};
    }
    static object Board(string key,string html,int page){
        if(!Find(html,@"href=""/\?platform="+key+@"""\s+aria-current=""true""").Success)throw Invalid();
        int? cut=Number(Find(html,@"PRED CUTOFF</span>\s*<strong class=""num"">([\d,]+)</strong>").Groups[1].Value);
        if(!cut.HasValue)cut=Number(Find(html,@"Cutoff <b>([\d,]+) RP</b>").Groups[1].Value);
        var masters=Number(Find(html,@"<b class=""num"">([\d,]+)</b>\s*Masters\s*<abbr").Groups[1].Value);
        if(!(cut>0))throw Invalid();
        // Treat a truncated page as a failed request. An explicitly untracked slot is valid.
        if(html.IndexOf("</html>",StringComparison.OrdinalIgnoreCase)<0)throw Invalid();
        var slots=Regex.Matches(html,@"ar2-r__n num tier-predator"">\s*(\d{1,3})</span>",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(350));
        if(slots.Count!=50)throw Invalid();
        var gaps=new HashSet<int>();
        for(int j=0;j<50;j++){
            int expected=(page-1)*50+j+1;
            if(Number(slots[j].Groups[1].Value,750)!=expected)throw Invalid();
            int start=slots[j].Index;
            int end=j==49?html.Length:slots[j+1].Index;
            string block=html.Substring(start,Math.Min(5200,end-start));
            if(block.IndexOf("Untracked slot",StringComparison.OrdinalIgnoreCase)>=0
                &&Find(block,@"ar2-r__rp num"">\s*(?:—|&mdash;)</span>").Success)gaps.Add(expected);
        }
        var rows=new List<object>();
        var seen=new HashSet<int>();
        string[] parts=html.Split(new[]{"<a class=\"ar2-r ","<a class=\"ar2-r\""},StringSplitOptions.None);
        for(int i=1;i<parts.Length&&i<=60;i++){
            var s=parts[i];
            int stop=s.IndexOf("</a>",StringComparison.Ordinal);
            if(stop<0||stop>10000)continue;
            s=s.Substring(0,stop);
            int? pos=Number(Find(s,@"ar2-r__n num tier-predator"">\s*(\d{1,3})</span>").Groups[1].Value,750);
            var rp=Number(Find(s,@"ar2-r__rp num"">\s*([\d,]+)</span>").Groups[1].Value);
            var delta=Number(Find(s,@"ar2-r__d num [^""]{1,30}"">\s*([+\-−\d,]+)</span>").Groups[1].Value);
            string name=WebUtility.HtmlDecode(Find(s,@"ar2-r__nm"">\s*<b>([^<]{1,300})</b>").Groups[1].Value).Trim();
            if(!(rp>0)||!(pos>(page-1)*50&&pos<=page*50)||!seen.Add(pos.Value))continue;
            name=Regex.Replace(name,@"[\p{Cc}\p{Cf}]","");
            if(name.Length==0||name.Length>96)name="未公开昵称";
            rows.Add(new {pos=pos,rp=rp,delta=delta,name=name});
        }
        if(rows.Count==0||rows.Count+gaps.Count!=50||seen.Overlaps(gaps))throw Invalid();
        return new {stamp=Stamp(html,false),split=Split(html),cut=cut,masters=masters,rows=rows,page=page,key=key};
    }
    public static object Parse(string key,string html,int page=1){
        if(!Pages.ContainsKey(key)||page<1||page>15||key=="all"&&page!=1||String.IsNullOrEmpty(html)||html.Length>1200000)throw Invalid();
        return key=="all"?Overview(html):Board(key,html,page);
    }
    public static async Task<object> Fetch(string key,int page=1){
        if(!Pages.ContainsKey(key)||page<1||page>15||key=="all"&&page!=1)throw Invalid();
        string id=key+"-"+page;
        string host=key=="all"?"status":"ranked";
        lock(next){
            DateTime until;
            if(next.TryGetValue(host,out until)&&until>DateTime.UtcNow)throw new Exception("来源暂时限制访问，请 10 分钟后再试。");
            if(next.TryGetValue(id,out until)&&until>DateTime.UtcNow)throw new Exception("刚刚查询过，请稍后刷新。");
            next[id]=DateTime.UtcNow.AddSeconds(30);
        }
        string url=page==1?Page(key):"https://apexranked.com/?platform="+key+"&page="+page;
        var req=(HttpWebRequest)WebRequest.Create(url);
        req.Proxy=null;
        req.Method="GET";req.Accept="text/html,application/xhtml+xml,*/*;q=0.8";req.UserAgent="DroplogApex/5.4.15-beta.1";
        req.AllowAutoRedirect=false;req.UseDefaultCredentials=false;req.CookieContainer=null;
        req.AutomaticDecompression=DecompressionMethods.Deflate|DecompressionMethods.GZip;
        req.CachePolicy=new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
        try{
            using(var timer=new System.Threading.Timer(_=>req.Abort(),null,11000,System.Threading.Timeout.Infinite))
            using(var resp=(HttpWebResponse)await req.GetResponseAsync().ConfigureAwait(false)){
                if(resp.StatusCode!=HttpStatusCode.OK||(!resp.ContentType.StartsWith("text/html",StringComparison.OrdinalIgnoreCase)&&!resp.ContentType.StartsWith("application/xhtml+xml",StringComparison.OrdinalIgnoreCase)))throw Invalid();
                using(var reader=new StreamReader(resp.GetResponseStream(),Encoding.UTF8)){
                    var text=new StringBuilder();var buf=new char[8192];int n;
                    while((n=await reader.ReadAsync(buf,0,buf.Length).ConfigureAwait(false))>0){
                        if(text.Length+n>1200000)throw Invalid();
                        text.Append(buf,0,n);
                    }
                    return Parse(key,text.ToString(),page);
                }
            }
        }catch(WebException e){
            using(var resp=e.Response as HttpWebResponse){
                if(resp!=null&&((int)resp.StatusCode==403||(int)resp.StatusCode==429)){
                    lock(next){next[host]=DateTime.UtcNow.AddMinutes(10);}
                    throw new Exception("来源暂时限制访问，请 10 分钟后再试。");
                }
                if(resp!=null||e.Status==WebExceptionStatus.TrustFailure||e.Status==WebExceptionStatus.SecureChannelFailure)
                    throw new Exception("榜单直连未成功，保留已有数据。");
            }
        }
        try{return Parse(key,await PublicData.Read(url,true).ConfigureAwait(false),page);}
        catch{throw new Exception("榜单直连未成功，保留已有数据。");}
    }
}
