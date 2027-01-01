using System;
using System.Linq;
using System.Collections.Generic;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.IO;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

sealed class Player {
    public string platform { get;set; }
    public string kind { get;set; }
    public string player { get;set; }
    public string Key { get { return platform+"-"+kind+"-"+player.ToUpperInvariant(); } }
    public Player(string platform,string kind,string player) {
        this.platform=platform;this.kind=kind;this.player=(player??"").Trim();
        if(Regex.IsMatch(this.player,@"\Abp_[A-Za-z0-9_.~-]{12,}\z"))
            throw new Exception("该内容疑似接口密钥，请不要填进玩家 ID 栏。");
        if(!new[]{"PC","PS4","X1","SWITCH"}.Contains(platform)||
           (kind!="name"&&kind!="uid")||(platform=="SWITCH"&&kind!="uid"))
            throw new Exception("请选择有效平台。Switch 仅支持数字 UID。");
        if(kind=="uid"?!Regex.IsMatch(this.player,@"^[0-9]{1,24}$"):
           !Regex.IsMatch(this.player,@"^[\p{L}\p{M}\p{N}_#.-][\p{L}\p{M}\p{N}_# .-]{0,47}$")||this.player.Trim('.',' ').Length==0)
            throw new Exception("请检查 ID 格式，数字 UID 只可包含数字。");
    }
    public static Player From(Dictionary<string,object> req) {
        return new Player((string)req["platform"],(string)req["kind"],(string)req["player"]);
    }
    public string Website(bool recent) {
        string val=Uri.EscapeDataString(player);
        if(recent&&kind=="name"){
            string p=platform=="PC"?"origin":platform=="PS4"?"psn":"xbl";
            return "https://apex.tracker.gg/apex/profile/"+p+"/"+val+"/matches";
        }
        return "https://apexlegendsstatus.com/profile/"+(kind=="uid"?"uid/":"")+platform+"/"+val;
    }
    static bool fetching;
    static DateTime next=DateTime.MinValue;
    static string Error(int status){
        switch(status){
            case 401:case 403:return "该 API 密钥未获授权，请检查密钥或套餐。";
            case 402:return "服务商要求有效套餐。也可直接使用公开网页。";
            case 404:return "未收录此玩家，或玩家未公开这部分记录。";
            case 429:return "查询频率或配额达到限制，请稍后再试。";
            default:return "战绩服务暂时不可用，请稍后再试。";
        }
    }
    public async Task<object> Fetch(string key,string op){
        if(fetching)throw new Exception("已有查询正在进行。");
        bool als=op=="als";
        if(als&&(String.IsNullOrEmpty(key)||key.StartsWith("bp_")||!Regex.IsMatch(key,@"\A[A-Za-z0-9_.+~=/:-]{8,256}\z")))
            throw new Exception("请输入 Apex Legends Status 开发者密钥。不要输入 EA 账号信息。");
        if(!als&&(key==null||key.Length>256||!Regex.IsMatch(key,@"\Abp_[A-Za-z0-9_.~-]{6,253}\z")))
            throw new Exception("需使用 Apex Ban Tracker 的 bp_ 接口密钥，请勿输入游戏密码。");
        string arg=Uri.EscapeDataString(player);
        string endpoint;
        if(als)endpoint="bridge?version=5&platform="+platform+(kind=="uid"?"&uid=":"&player=")+arg;
        else if(op=="search"&&kind=="name")endpoint="players/search?q="+arg+"&limit=25";
        else if(op=="rank"&&kind=="uid")endpoint="player/"+arg+"?platform="+platform;
        else if(op=="games"&&kind=="uid")endpoint="player/"+arg+"/matches?limit=25";
        else throw new Exception("请先确认平台和 UID。");
        fetching=true;
        try{
            var wait=next-DateTime.UtcNow;
            if(wait.TotalMilliseconds>0)await Task.Delay((int)Math.Min(2500,wait.TotalMilliseconds)+1);
            next=DateTime.UtcNow.AddMilliseconds(als?2200:650);
            ServicePointManager.SecurityProtocol=SecurityProtocolType.SystemDefault;
            var req=(HttpWebRequest)WebRequest.Create((als?"https://api.apexlegendsstatus.com/":"https://api.apexbantracker.com/api/v1/")+endpoint);
            req.Proxy=null;req.Method="GET";req.Accept="application/json";req.UserAgent="DroplogApex/5.4.20-beta.1";
            req.AllowAutoRedirect=false;req.UseDefaultCredentials=false;req.CookieContainer=null;
            req.CachePolicy=new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
            req.Headers[HttpRequestHeader.Authorization]=(als?"":"Bearer ")+key;
            req.AutomaticDecompression=DecompressionMethods.Deflate|DecompressionMethods.GZip;
            using(var timer=new System.Threading.Timer(_=>req.Abort(),null,10000,System.Threading.Timeout.Infinite))
            using(var resp=(HttpWebResponse)await req.GetResponseAsync()){
                if(resp.StatusCode!=HttpStatusCode.OK)throw new InvalidDataException();
                using(var reader=new StreamReader(resp.GetResponseStream(),Encoding.UTF8)){
                    var buffer=new char[4096];var text=new StringBuilder();int n;
                    while((n=await reader.ReadAsync(buffer,0,buffer.Length))>0){
                        if(text.Length+n>512000)throw new InvalidDataException();
                        text.Append(buffer,0,n);
                    }
                    return FormatResponse(op,text.ToString());
                }
            }
        }catch(WebException e){
            using(var resp=e.Response as HttpWebResponse){
                throw new Exception(resp==null?"连接超时或网络不可用，可改用公开网页。":Error((int)resp.StatusCode));
            }
        }catch(Exception){throw new Exception("返回格式异常或服务未响应，未保存任何在线数据。");}
        finally{fetching=false;}
    }
    public static object FormatResponse(string op,string text) {
        var root=new JavaScriptSerializer(){MaxJsonLength=512000,RecursionLimit=16}.DeserializeObject(text);
        if(op=="als"){
            var g=(Dictionary<string,object>)((Dictionary<string,object>)root)["global"];
            var rank=(Dictionary<string,object>)g["rank"];
            var d=new Dictionary<string,object>();
            d["uid"]=Convert.ToString(g["uid"]);d["platform"]=g["platform"];d["username"]=g["name"];
            d["rankScore"]=rank["rankScore"];d["rankTier"]=rank["rankName"];
            if(rank.ContainsKey("rankDiv"))d["division"]=rank["rankDiv"];
            return d;
        }
        string[] keys=op=="games"?new[]{"rpChange","finalRp","legend","matchTime"}:
            new[]{"uid","username","platform","rankScore","rankTier","rankLadderPosition","lastUpdated"};
        Func<object,object> keep=o=>{
            var dict=(Dictionary<string,object>)o;
            var safe=new Dictionary<string,object>();
            foreach(string k in keys){
                object x;if(!dict.TryGetValue(k,out x)||x==null)continue;
                if(x is string||x is int||x is long||x is decimal||x is double)
                    safe[k]=k=="uid"?x.ToString():x;
            }
            return safe;
        };
        if(op=="rank")return keep(root);
        return ((object[])root).Take(25).Select(keep).ToArray();
    }
}
