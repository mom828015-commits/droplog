using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Collections;
using System.Security.Cryptography;
using System.Web.Script.Serialization;

sealed partial class Store : IDisposable
{
    const string dll="winsqlite3.dll";
    [DllImport(dll,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_open16(string path,out IntPtr db);
    [DllImport(dll)] static extern int sqlite3_close(IntPtr db);
    [DllImport(dll)] static extern IntPtr sqlite3_errmsg16(IntPtr db);
    [DllImport(dll,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_prepare16_v2(IntPtr db,string sql,int len,out IntPtr stmt,IntPtr tail);
    [DllImport(dll,CharSet=CharSet.Unicode,ExactSpelling=true)] static extern int sqlite3_bind_text16(IntPtr stmt,int i,string text,int len,IntPtr release);
    [DllImport(dll)] static extern int sqlite3_step(IntPtr stmt);
    [DllImport(dll)] static extern IntPtr sqlite3_column_text16(IntPtr stmt,int i);
    [DllImport(dll)] static extern int sqlite3_finalize(IntPtr stmt);
    readonly IntPtr db;
    static JavaScriptSerializer json=new JavaScriptSerializer(){MaxJsonLength=32000000,RecursionLimit=32};
    void Check(int rc) {if(rc!=0) throw new Exception("数据库操作失败 "+Marshal.PtrToStringUni(sqlite3_errmsg16(db)));}
    public Store(string path) {
        Check(sqlite3_open16(path,out db));
        Run("PRAGMA busy_timeout=3500");
        Run("CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY,played_at INTEGER NOT NULL,mode TEXT NOT NULL,legend TEXT NOT NULL,map TEXT NOT NULL,placement INTEGER,kills INTEGER,assists INTEGER,damage INTEGER,rp INTEGER,tag TEXT,note TEXT)");
        Run("CREATE INDEX IF NOT EXISTS game_time ON matches(played_at DESC)");
        Run("CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY,value TEXT NOT NULL)");
        Run("INSERT OR IGNORE INTO config VALUES ('revision','0')");
        Run("CREATE TABLE IF NOT EXISTS players(id INTEGER PRIMARY KEY AUTOINCREMENT,identity TEXT UNIQUE,platform TEXT,kind TEXT,player TEXT)");
        Run("CREATE TABLE IF NOT EXISTS match_extra(id TEXT PRIMARY KEY,deaths INTEGER,origin TEXT,review INTEGER)");
    }
    void Query(string sql,Action<IntPtr> row,params object[] args) {
        IntPtr st;
        Check(sqlite3_prepare16_v2(db,sql,-1,out st,IntPtr.Zero));
        try {
            for(int i=0;i<args.Length;i++) if(args[i]!=null)
                Check(sqlite3_bind_text16(st,i+1,args[i].ToString(),-1,new IntPtr(-1)));
            int rc;
            while((rc=sqlite3_step(st))==100){if(row!=null)row(st);}
            if(rc!=101) Check(rc);
        } finally {sqlite3_finalize(st);}
    }
    void Run(string sql,params object[] args){Query(sql,null,args);}
    static string Col(IntPtr st,int i){return Marshal.PtrToStringUni(sqlite3_column_text16(st,i));}
    string Get(string key) {
        string s=null;
        Query("SELECT value FROM config WHERE key=?",st=>s=Col(st,0),key);
        return s;
    }
    static long? Number(IntPtr st,int i){string v=Col(st,i);return v==null?(long?)null:long.Parse(v);}
    public int Last(){int n;return int.TryParse(Get("last"),out n)?n:0;}
    public object Profiles(int active) {
        var list=new List<object>();
        Query("SELECT id,platform,kind,player FROM players ORDER BY id DESC",s=>list.Add(new {slot=Number(s,0),platform=Col(s,1),kind=Col(s,2),player=Col(s,3)}));
        return new {active=active,list=list,meta=DirectoryData(active)};
    }
    public int Register(Player p) {
        int id=0;
        Run("INSERT OR IGNORE INTO players(identity,platform,kind,player) VALUES (?,?,?,?)",p.Key,p.platform,p.kind,p.player);
        Query("SELECT id FROM players WHERE identity=?",s=>id=int.Parse(Col(s,0)),p.Key);
        if(id<1)throw new Exception("无法建立档案。");
        return id;
    }
    public bool Exists(int id){
        bool ok=id==0;
        if(!ok)Query("SELECT id FROM players WHERE id=?",s=>ok=true,id);
        return ok;
    }
    public void Remember(int id){Run("INSERT OR REPLACE INTO config VALUES('last',?)",id);}
    public Player Profile(int id){
        Player p=null;
        Query("SELECT platform,kind,player FROM players WHERE id=?",s=>p=new Player(Col(s,0),Col(s,1),Col(s,2)),id);
        if(p==null)throw new Exception("请先创建自己的玩家档案。");
        return p;
    }
    public string Service(){return Get("rankService")??"";}
    public void ForgetKey(){Run("DELETE FROM config WHERE key IN ('rankService','protectedRankKey')");}
    static byte[] ContextFor(Player p,string service){return Encoding.UTF8.GetBytes("Droplog/2/"+p.Key+"/"+service);}
    public void Link(Player p,string service,string key){
        var data=Encoding.UTF8.GetBytes(key);
        try{
            var secret=ProtectedData.Protect(data,ContextFor(p,service),DataProtectionScope.CurrentUser);
            Run("INSERT OR REPLACE INTO config(key,value) VALUES('rankService',?),('protectedRankKey',?)",service,Convert.ToBase64String(secret));
        } finally {Array.Clear(data,0,data.Length);}
    }
    public string Unlock(Player p,string service){
        try{
            var data=ProtectedData.Unprotect(Convert.FromBase64String(Get("protectedRankKey")),ContextFor(p,service),DataProtectionScope.CurrentUser);
            try{return Encoding.UTF8.GetString(data);}finally{Array.Clear(data,0,data.Length);}
        }catch{throw new Exception("无法解密本机密钥，请重新配置段位同步。");}
    }
    public object Read() {
        var rows=new List<object>();
        Run("BEGIN");
        try {
            Query("SELECT m.id,played_at,mode,legend,map,placement,kills,assists,damage,rp,tag,note,e.deaths,e.origin,e.review FROM matches m LEFT JOIN match_extra e ON m.id=e.id ORDER BY played_at DESC,m.rowid DESC",st=>{
                rows.Add(new {id=Col(st,0),at=Number(st,1),mode=Col(st,2),legend=Col(st,3),map=Col(st,4),place=Number(st,5),
                    kills=Number(st,6),assists=Number(st,7),damage=Number(st,8),rp=Number(st,9),tag=Col(st,10),note=Col(st,11),deaths=Number(st,12),origin=Col(st,13)??"manual",review=Number(st,14)==1});
            });
            var result=new {rows=rows,cfg=json.DeserializeObject(Get("cfg")??"{}"),rev=int.Parse(Get("revision"))};
            Run("COMMIT");
            return result;
        } catch {Run("ROLLBACK");throw;}
    }
    public int Write(Dictionary<string,object> req) {
        Run("BEGIN IMMEDIATE");
        try {
            int v=int.Parse(Get("revision"));
            if(Convert.ToInt32(req["rev"])!=v)throw new Exception("记录已在其他窗口更新，请重启工具后重试。");
            if(req.ContainsKey("del")){
                Run("DELETE FROM matches WHERE id=?",req["del"]);
                Run("DELETE FROM match_extra WHERE id=?",req["del"]);
            }
            if(req.ContainsKey("cfg")) Run("INSERT OR REPLACE INTO config VALUES('cfg',?)",json.Serialize(req["cfg"]));
            if(req.ContainsKey("rows")){
                foreach(Dictionary<string,object> r in (IEnumerable)req["rows"]){
                    Run("INSERT OR REPLACE INTO matches(id,played_at,mode,legend,map,placement,kills,assists,damage,rp,tag,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                        r["id"],r["at"],r["mode"],r["legend"],r["map"],r["place"],r["kills"],r["assists"],r["damage"],r["rp"],r["tag"],r["note"]);
                    Run("INSERT OR REPLACE INTO match_extra(id,deaths,origin,review) VALUES(?,?,?,?)",r["id"],r.ContainsKey("deaths")?r["deaths"]:null,r.ContainsKey("origin")?r["origin"]:"manual",r.ContainsKey("review")&&Convert.ToBoolean(r["review"])?1:0);
                }
            }
            if(req.ContainsKey("draftEpoch")&&req.ContainsKey("rows")){
                EraseViewDraft("view52");
                EraseViewDraft("oldView52");
            }
            Run("UPDATE config SET value=? WHERE key='revision'",++v);
            Run("COMMIT");
            return v;
        }catch {Run("ROLLBACK");throw;}
    }
    public void Dispose(){sqlite3_close(db);}
}
