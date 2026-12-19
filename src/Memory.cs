using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;

// Local view state. Only an enumerated set of bounded integer arrays is accepted.
// It cannot carry a credential, document, path, screenshot, clip or executable action.
sealed partial class Store {
    static readonly string[] MemoryKeys={
        "off","resume","page","recent","layout","home","history","analysis","legend",
        "board","clips","zone","ring","series","budget","nav","record","draft","tool","detail"
    };
    static readonly Dictionary<string,string[]> MemoryReset=new Dictionary<string,string[]>{
        {"preferences",new[]{"layout","home","history","analysis","legend","board","clips","nav","budget","record","resume"}},
        {"recording",new[]{"record"}},
        {"training",new[]{"ring","series","budget"}},
        {"routes",new[]{"zone"}},
        {"matches",new[]{"detail","draft","history","analysis"}}
    };
    Dictionary<string,int[]> SafeViews(string text,bool strict){
        try{
            if(!String.IsNullOrEmpty(text)&&text.Length<=4096){
                var state=json.Deserialize<Dictionary<string,int[]>>(text);
                if(state!=null && state.Count<=MemoryKeys.Length&&
                    state.All(x=>MemoryKeys.Contains(x.Key)&&x.Value!=null&&x.Value.Length<=48&&x.Value.All(i=>i>=-9999&&i<=100000000))){
                    if(state.ContainsKey("off"))return new Dictionary<string,int[]>{{"off",new[]{1}}};
                    return state;
                }
            }
        }catch{}
        if(strict)throw new ArgumentException("使用记忆内容无效，请清空后重试。");
        return new Dictionary<string,int[]>();
    }
    public object UiState(){return SafeViews(Get("view52"),false);}
    public string CheckedState(object state){return json.Serialize(SafeViews(json.Serialize(state),true));}
    // Called inside the match transaction. A crash must never offer the
    // newly filed draft again, nor lose it if the actual insert failed.
    void EraseViewDraft(string key){
        var state=SafeViews(Get(key),false);
        if(state.Remove("draft"))Run("INSERT OR REPLACE INTO config VALUES(?,?)",key,json.Serialize(state));
    }
    public void WriteViews(string data,bool erase,bool onlyDraft=false){
        if(!erase){Run("INSERT OR REPLACE INTO config VALUES('view52',?)",data);return;}
        Run("BEGIN IMMEDIATE");
        try{
            if(onlyDraft)EraseViewDraft("oldView52");
            else Run("DELETE FROM config WHERE key='oldView52'");
            Run("INSERT OR REPLACE INTO config VALUES('view52',?)",data);
            Run("COMMIT");
        }catch{Run("ROLLBACK");throw;}
    }
    // Runs inside the same transaction as the selected reset, including on undo.
    void ChangeViews(string scope,bool undo){
        var state=SafeViews(Get("view52"),false);
        bool enabled=!state.ContainsKey("off");
        if(undo){
            var old=SafeViews(Get("oldView52"),false);
            if(enabled)foreach(var item in old)if(!state.ContainsKey(item.Key))state[item.Key]=item.Value;
            Run("DELETE FROM config WHERE key='oldView52'");
        }else{
            var old=new Dictionary<string,int[]>();
            string[] keys;
            if(!MemoryReset.TryGetValue(scope,out keys))keys=scope=="all"?MemoryKeys:new string[0];
            if(enabled)foreach(string k in keys)if(state.ContainsKey(k)){
                old[k]=state[k];state.Remove(k);
            }
            Run("INSERT OR REPLACE INTO config VALUES('oldView52',?)",json.Serialize(old));
        }
        WriteViews(json.Serialize(state),false);
    }
}
partial class Dashboard {
    readonly System.Windows.Forms.Timer memoryDelay=new System.Windows.Forms.Timer{Interval=260};
    int memoryEpoch,memoryOwner;
    string stagedViews;
    void InitializeMemory(){
        memoryDelay.Tick+=(s,e)=>FlushViews(false);
        FormClosing+=(s,e)=>FlushViews(false);
        FormClosed+=(s,e)=>memoryDelay.Dispose();
    }
    void FlushViews(bool strict){
        memoryDelay.Stop();
        if(stagedViews==null)return;
        if(store==null||memoryOwner!=active){stagedViews=null;return;}
        try{
            store.WriteViews(stagedViews,false);
            stagedViews=null;
        }catch{
            if(strict)throw;
            if(!closing&&!IsDisposed)try{Send(new{evt="memoryError",slot=active});}catch{}
        }
    }
    object RememberView(Dictionary<string,object> req){
        AccountGuard(req);
        if(store==null||Convert.ToInt32(req["epoch"])!=memoryEpoch)throw new Exception("档案已改变，未保存旧的浏览位置。");
        string next=store.CheckedState(req["state"]);
        bool clear=req.ContainsKey("erase")&&(bool)req["erase"];
        memoryDelay.Stop();
        if(clear){
            store.WriteViews(next,true,req.ContainsKey("onlyDraft")&&(bool)req["onlyDraft"]);
            stagedViews=null;
        }else{
            memoryOwner=active;stagedViews=next;
            memoryDelay.Start();
        }
        return true;
    }
}
