using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Runtime.InteropServices;
using System.Threading.Tasks;

// Preferences are attached to a local slot, never to a Steam or EA authentication session.
sealed partial class Store {
    void EnsureDirectory(){
        Run("CREATE TABLE IF NOT EXISTS account_meta(slot INTEGER PRIMARY KEY,alias TEXT NOT NULL DEFAULT '',launcher TEXT NOT NULL DEFAULT '',pinned INTEGER NOT NULL DEFAULT 0,hidden INTEGER NOT NULL DEFAULT 0,touched INTEGER NOT NULL DEFAULT 0)");
    }
    public void TouchProfile(int slot){
        EnsureDirectory();
        Run("BEGIN IMMEDIATE");
        try{
            Run("INSERT OR IGNORE INTO account_meta(slot) VALUES(?)",slot);
            Run("UPDATE account_meta SET touched=?,hidden=0 WHERE slot=?",DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),slot);
            Remember(slot);
            Run("COMMIT");
        }catch{Run("ROLLBACK");throw;}
    }
    public object DirectoryData(int active){
        EnsureDirectory();
        var list=new List<object>();
        Query("SELECT slot,alias,launcher,pinned,hidden,touched FROM account_meta",s=>list.Add(new{
            slot=Number(s,0),label=Col(s,1),client=Col(s,2),pin=Number(s,3)==1,hidden=Number(s,4)==1,used=Number(s,5)
        }));
        return list;
    }
    public static void CheckLabel(string name,string app){
        if(name==null||name.Length>24||Regex.IsMatch(name,@"[\p{Cc}\p{Cf}<>@]|(?i)\b(?:bp_|ghp_|github_pat_)")||
           !new[]{"","steam","ea"}.Contains(app))throw new Exception("备注最多 24 字，请勿填写邮箱或密钥。");
    }
    public void SetDetails(int active,int slot,string alias,string launcher,bool pin,bool hidden){
        CheckLabel(alias,launcher);
        if(!Exists(slot)||slot==0&&hidden||active==slot&&hidden)throw new Exception("默认或当前档案不能收起。");
        if(slot!=0&&launcher!=""&&Profile(slot).platform!="PC")throw new Exception("只有 PC 档案可以指定电脑客户端。");
        EnsureDirectory();
        Run("BEGIN IMMEDIATE");
        try{
            Run("INSERT OR IGNORE INTO account_meta(slot) VALUES(?)",slot);
            Run("UPDATE account_meta SET alias=?,launcher=?,pinned=?,hidden=? WHERE slot=?",alias.Trim(),launcher,pin&&!hidden?1:0,hidden?1:0,slot);
            Run("COMMIT");
        }catch{Run("ROLLBACK");throw;}
    }
    [DllImport(dll,CallingConvention=CallingConvention.Cdecl)]
    static extern int sqlite3_open_v2(byte[] name,out IntPtr db,int flags,IntPtr vfs);
    Store(string file,bool readOnly){
        if(!readOnly)throw new ArgumentException();
        int rc=sqlite3_open_v2(Encoding.UTF8.GetBytes(file+"\0"),out db,1,IntPtr.Zero);
        if(rc!=0){if(db!=IntPtr.Zero)sqlite3_close(db);throw new Exception("暂时无法查看该档案。");}
    }
    // Opened only on a deliberate preview. No saved tokens, private notes, screenshots or match rows are returned.
    public static object QuickLook(string path,int slot,long from,long now){
        if(!File.Exists(path)||(File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)throw new Exception("未找到本机档案文件。");
        using(var other=new Store(path,true)){
            object result=null;
            other.Query(@"SELECT COUNT(*),SUM(CASE WHEN pending THEN 1 ELSE 0 END),
                SUM(CASE WHEN NOT pending AND mode='排位' AND rp IS NOT NULL THEN 1 ELSE 0 END),
                SUM(CASE WHEN NOT pending AND mode='排位' THEN rp ELSE NULL END),
                MAX(played_at),
                SUM(CASE WHEN NOT pending AND placement<=5 THEN 1 ELSE 0 END),
                COUNT(CASE WHEN NOT pending THEN placement ELSE NULL END),
                ROUND(AVG(CASE WHEN NOT pending THEN damage ELSE NULL END))
                FROM (SELECT m.mode,m.rp,m.played_at,m.placement,m.damage,COALESCE(e.review,0) AS pending
                FROM matches m LEFT JOIN match_extra e ON m.id=e.id WHERE m.played_at>=? AND m.played_at<=?)",s=>{
                    string dmg=Col(s,7);
                    result=new{slot=slot,total=Number(s,0)??0,waiting=Number(s,1)??0,ranked=Number(s,2)??0,rp=Number(s,3),last=Number(s,4),
                        top=Number(s,5)??0,placed=Number(s,6)??0,damage=dmg==null?(int?)null:(int)Double.Parse(dmg,System.Globalization.CultureInfo.InvariantCulture)};
                },from,now);
            return result;
        }
    }
    // Reset and recovery are scoped to this database. API keys, contacts, clips, other profiles and HUD grants are not copied.
    static readonly Dictionary<string,string[]> scopes=new Dictionary<string,string[]>{
        {"recording",new[]{"capture","clipPrefs"}},
        {"preferences",new[]{"capture","clipPrefs","pins","fav","hideGuide","reminder","lossLimit","rotation","s31","season","plan"}},
        {"training",new[]{"ringLog"}},
        {"routes",new[]{"routesBook","evoMarks"}},
        {"packs",new[]{"packs","packLog"}},
        {"matches",new[]{"receipts","inbox","ranks","plan","rankDrafts","rankEvidence"}}
    };
    // Move a single unrelated local result atomically between two on-device slots.
    // Never transfer media, tokens, or rows with identity-specific online receipts.
    public object Reassign(string peer,string key,int rev){
        if(!File.Exists(peer)||(File.GetAttributes(peer)&FileAttributes.ReparsePoint)!=0||
           !Regex.IsMatch(key??"",@"\A[a-zA-Z0-9_-]{1,64}\z")||Regex.IsMatch(key,@"\A(uid|check|gap)_"))
            throw new Exception("这条记录需要留在原档案。");
        Run("ATTACH DATABASE ? AS target",peer);
        try{
            Run("BEGIN IMMEDIATE");
            try{
                if(rev!=int.Parse(Get("revision")))throw new Exception("档案已更新，请重新打开对局。");
                foreach(var label in new[]{"main","target"}){
                    string journal="";
                    Query("PRAGMA "+label+".journal_mode",s=>journal=Col(s,0));
                    if(!new[]{"delete","truncate","persist"}.Contains(journal))throw new Exception("档案暂不支持跨库移动。");
                    string cfgText=null;
                    Query("SELECT value FROM "+label+".config WHERE key='cfg'",s=>cfgText=Col(s,0));
                    var cfg=json.Deserialize<Dictionary<string,object>>(cfgText??"{}");
                    object receipts;
                    if(cfg.TryGetValue("receipts",out receipts)&&receipts!=null){
                        foreach(Dictionary<string,object> line in (System.Collections.IEnumerable)receipts)
                            if((string)line["id"]==key)throw new Exception("已经按 UID 核对过的记录不能跨账号移动。");
                    }
                }
                long? stamp=null;
                Query("SELECT played_at FROM main.matches WHERE id=?",s=>stamp=Number(s,0),key);
                if(stamp==null)throw new Exception("未找到原对局，请重新打开。");
                bool duplicate=false;
                Query("SELECT 1 FROM target.matches WHERE id=? OR (played_at BETWEEN ? AND ?) LIMIT 1",s=>duplicate=true,key,stamp-60000,stamp+60000);
                Query("SELECT 1 FROM target.match_extra WHERE id=?",s=>duplicate=true,key);
                if(duplicate)throw new Exception("对方档案已有相同编号或一分钟内的记录，请先核对。");
                Run("INSERT INTO target.matches SELECT * FROM main.matches WHERE id=?",key);
                Run("INSERT INTO target.match_extra SELECT * FROM main.match_extra WHERE id=?",key);
                Run("DELETE FROM main.match_extra WHERE id=?",key);
                Run("DELETE FROM main.matches WHERE id=?",key);
                Run("UPDATE main.config SET value=CAST(value AS INTEGER)+1 WHERE key='revision'");
                Run("UPDATE target.config SET value=CAST(value AS INTEGER)+1 WHERE key='revision'");
                Run("COMMIT");
            }catch{Run("ROLLBACK");throw;}
        }finally{Run("DETACH DATABASE target");}
        return Read();
    }
    public object RecoveryInfo(){
        string scope=Get("beforeScope");
        if(String.IsNullOrEmpty(scope))return null;
        return new{scope=scope,at=long.Parse(Get("beforeAt")),matches=int.Parse(Get("beforeCount")??"0")};
    }
    public object ChangeScope(string op,int rev,bool confirm,long previous,int epoch){
        bool undo=op=="undo";
        if(!confirm||(!undo&&op!="all"&&!scopes.ContainsKey(op)))throw new Exception("请选择重置范围并确认。");
        Run("BEGIN IMMEDIATE");
        int kept=0;
        try{
            int v=int.Parse(Get("revision"));
            if(rev!=v||long.Parse(Get("beforeAt")??"0")!=previous)throw new Exception("档案刚刚有变化，请重新查看后再操作。");
            var cfg=json.Deserialize<Dictionary<string,object>>(Get("cfg")??"{}");
            string scope=undo?Get("beforeScope"):op;
            if(String.IsNullOrEmpty(scope))throw new Exception("当前档案没有可撤销的重置。");
            bool withMatches=scope=="all"||scope=="matches";
            ChangeViews(scope,undo);
            if(undo){
                var saved=json.Deserialize<Dictionary<string,object>>(Get("beforeCfg")??"{}");
                foreach(var p in saved){
                    if(!cfg.ContainsKey(p.Key))cfg[p.Key]=p.Value;
                    else kept++;
                }
                if(withMatches){
                    // A new record with the same ID always wins, including its extra information.
                    Run("INSERT OR IGNORE INTO match_extra SELECT e.* FROM previous_extra e WHERE NOT EXISTS(SELECT 1 FROM matches m WHERE m.id=e.id)");
                    Run("INSERT OR IGNORE INTO matches SELECT * FROM previous_matches ORDER BY rowid");
                }
                Run("DELETE FROM config WHERE key IN ('beforeScope','beforeCfg','beforeAt','beforeCount')");
                Run("DROP TABLE IF EXISTS previous_extra");Run("DROP TABLE IF EXISTS previous_matches");
            }else{
                long n=0;
                if(withMatches)Query("SELECT COUNT(*) FROM matches",s=>n=Number(s,0)??0);
                var old=new Dictionary<string,object>();
                foreach(var key in scope=="all"?cfg.Keys.ToArray():scopes[scope]){
                    if(cfg.ContainsKey(key)){old[key]=cfg[key];cfg.Remove(key);}
                }
                if(n==0&&old.Count==0)throw new Exception("这部分已经是初始状态，无需重置。");
                Run("DROP TABLE IF EXISTS previous_extra");Run("DROP TABLE IF EXISTS previous_matches");
                if(withMatches){
                    Run("CREATE TABLE previous_matches AS SELECT * FROM matches ORDER BY rowid");
                    Run("CREATE TABLE previous_extra AS SELECT * FROM match_extra");
                    Run("DELETE FROM match_extra");Run("DELETE FROM matches");
                }
                Run("INSERT OR REPLACE INTO config VALUES('beforeScope',?),('beforeAt',?),('beforeCfg',?),('beforeCount',?)",scope,DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),json.Serialize(old),n);
            }
            Run("INSERT OR REPLACE INTO config VALUES('cfg',?),('revision',?)",json.Serialize(cfg),++v);
            Run("COMMIT");
        }catch{Run("ROLLBACK");throw;}
        return new{kept=kept,data=Read(),backup=RecoveryInfo(),views=UiState(),epoch=epoch};
    }
}
partial class Dashboard {
    void AccountGuard(Dictionary<string,object> p){
        if(Convert.ToInt32(p["slot"])!=active||closing)throw new Exception("档案已改变，请重新打开账号面板。");
    }
    object EditLocalAccount(Dictionary<string,object> p){
        AccountGuard(p);
        master.SetDetails(active,Convert.ToInt32(p["target"]),(string)p["label"],(string)p["client"],(bool)p["pin"],(bool)p["hidden"]);
        return master.DirectoryData(active);
    }
    async Task<object> InspectAccount(Dictionary<string,object> p){
        AccountGuard(p);
        int target=Convert.ToInt32(p["target"]),days=Convert.ToInt32(p["days"]);
        if(!master.Exists(target)||!new[]{0,7,30}.Contains(days))throw new Exception("请选择已有的本机档案。");
        var now=DateTimeOffset.Now;
        long from=days==0?0:new DateTimeOffset(DateTime.Today.AddDays(1-days)).ToUnixTimeMilliseconds();
        string path=Path.Combine(root,target==0?"matches.sqlite3":"player-"+target+".sqlite3");
        object result=await Task.Run(()=>Store.QuickLook(path,target,from,now.ToUnixTimeMilliseconds()));
        AccountGuard(p);
        return result;
    }
    object MoveLocalResult(Dictionary<string,object> p){
        AccountGuard(p);
        int target=Convert.ToInt32(p["target"]);
        if(!(bool)p["confirm"]||target==active||!master.Exists(target))throw new Exception("请核对目标档案。");
        if(capture!=null||liveAllowed||RefreshPresence())throw new Exception("请先退出游戏并停止联动。");
        string peer=Path.Combine(root,target==0?"matches.sqlite3":"player-"+target+".sqlite3");
        return store.Reassign(peer,(string)p["match"],Convert.ToInt32(p["rev"]));
    }
    object ChangeAccountData(Dictionary<string,object> p){
        AccountGuard(p);
        if(capture!=null||liveAllowed||RefreshPresence())throw new Exception("请先退出游戏、关闭联动，再调整档案。");
        FlushViews(true);
        object result=store.ChangeScope((string)p["scope"],Convert.ToInt32(p["rev"]),(bool)p["confirm"],Convert.ToInt64(p["previous"]),memoryEpoch+1);
        memoryEpoch++;
        return result;
    }
}
