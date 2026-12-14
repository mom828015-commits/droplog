using System;
using System.IO;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Windows.Forms;

// This per-session folder is chosen by the user. Never enumerate existing images,
// recurse, follow links, start screen capture, or accept a path from page messages.
partial class Dashboard {
    NotifyIcon tray;
    ContextMenuStrip trayMenu;
    void ClearTray(){
        if(tray!=null){tray.Visible=false;tray.Dispose();tray=null;}
        if(trayMenu!=null){trayMenu.Dispose();trayMenu=null;}
    }
    void ShowFromTray(){
        Show();WindowState=FormWindowState.Normal;Activate();ClearTray();UpdateBudget(playing);
    }
    void HideToTray(){
#if !CHECK
        if(tray!=null)return;
        trayMenu=new ContextMenuStrip();
        trayMenu.Items.Add("打开跃点",null,(s,e)=>ShowFromTray());
        trayMenu.Items.Add("停止游戏联动",null,(s,e)=>SetLiveAccess(false));
        trayMenu.Items.Add("退出跃点",null,(s,e)=>Close());
        tray=new NotifyIcon{Icon=Icon,Text="跃点 · 双击打开，右键可停止联动",ContextMenuStrip=trayMenu,Visible=true};
        tray.DoubleClick+=(s,e)=>ShowFromTray();
        WindowState=FormWindowState.Minimized;
        Hide();
#endif
    }
    FileSystemWatcher inbox;
    readonly List<string> pendingImages=new List<string>();
    readonly HashSet<string> consumed=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    bool readingInbox;
    int inboxSkipped;
    object InboxState(){
        return new{enabled=inbox!=null,pending=pendingImages.Count,skipped=inboxSkipped,
            folder=inbox==null?"":new DirectoryInfo(inbox.Path).Name};
    }
    void StopInbox(){
        var previous=inbox;inbox=null;
        if(previous!=null)previous.Dispose();
        pendingImages.Clear();consumed.Clear();inboxSkipped=0;
    }
    static bool PhotoPath(string name){
        return !String.IsNullOrEmpty(name)&&Regex.IsMatch(name,@"\A[^\\/:*?""<>|]+\.(?:jpe?g|webp|bmp|png)\z",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
    }
    void QueueInbox(FileSystemWatcher w,string name){
        if(inbox!=w||!PhotoPath(name)||consumed.Contains(name)||pendingImages.Contains(name,StringComparer.OrdinalIgnoreCase))return;
        if(pendingImages.Count>=20)inboxSkipped++;
        else pendingImages.Add(name);
        Send(new{evt="inboxChanged",status=InboxState()});
    }
    object ChooseInbox(int slot){
        if(slot!=active)throw new Exception("请重新选择档案。");
        string path;
#if CHECK
        path=Path.Combine(root,"ImageFixtures");
        Directory.CreateDirectory(path);
#else
        using(var picker=new FolderBrowserDialog{Description="选择只存放游戏截图的本地文件夹。仅本次运行监听新图片，不扫描历史文件或子目录。",ShowNewFolderButton=true}){
            if(picker.ShowDialog(this)!=DialogResult.OK)return InboxState();
            path=picker.SelectedPath;
        }
#endif
        if(slot!=active)throw new Exception("档案已切换，未启用自动导入。");
        var dir=new DirectoryInfo(path);
        if(!dir.Exists||dir.Parent==null||dir.FullName.StartsWith(@"\\")||new DriveInfo(dir.Root.FullName).DriveType!=DriveType.Fixed||
           (dir.Attributes&FileAttributes.ReparsePoint)!=0)
            throw new Exception("请选择本地磁盘中单独的截图文件夹。");
        var w=new FileSystemWatcher(dir.FullName){
            NotifyFilter=NotifyFilters.FileName,IncludeSubdirectories=false,Filter="*"
        };
        w.Created+=(s,e)=>OnUI(()=>QueueInbox(w,e.Name));
        w.Renamed+=(s,e)=>OnUI(()=>QueueInbox(w,e.Name));
        w.Error+=(s,e)=>OnUI(()=>{
            if(inbox!=w)return;
            StopInbox();
            Send(new{evt="inboxChanged",status=InboxState(),error="截图目录已不可用，自动导入已停止。"});
        });
        try{w.EnableRaisingEvents=true;}catch{w.Dispose();throw;}
        StopInbox();inbox=w;return InboxState();
    }
    static async Task<string> ReadInboxPhoto(string folder,string name){
        if(!PhotoPath(name))return null;
        string path=Path.Combine(folder,name);
        for(int i=0;i<12;i++){
            await Task.Delay(190).ConfigureAwait(false);
            try{
                if((File.GetAttributes(folder)&FileAttributes.ReparsePoint)!=0||
                    (File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0)return null;
                using(var fs=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)){
                    if(fs.Length<16)continue;
                    if(fs.Length>14*1024*1024)return null;
                    byte[] bytes=new byte[(int)fs.Length];
                    int offset=0;
                    while(offset<bytes.Length){
                        int n=fs.Read(bytes,offset,bytes.Length-offset);
                        if(n==0)return null;
                        offset+=n;
                    }
                    return Convert.ToBase64String(bytes);
                }
            }catch(IOException){}catch(UnauthorizedAccessException){return null;}
        }
        return null;
    }
    async Task<object> NextInbox(int slot){
        var w=inbox;
        if(w==null||readingInbox||slot!=active||pendingImages.Count==0||RefreshPresence())return null;
        readingInbox=true;
        try{
            string name=pendingImages[0],data=await ReadInboxPhoto(w.Path,name);
            if(inbox!=w||slot!=active||RefreshPresence())return null;
            pendingImages.RemoveAt(0);
            if(consumed.Count>300)consumed.Clear();
            consumed.Add(name);
            if(data==null)inboxSkipped++;
            long at=0;
            if(data!=null)try{
                at=new DateTimeOffset(File.GetLastWriteTimeUtc(Path.Combine(w.Path,name))).ToUnixTimeMilliseconds();
            }catch(IOException){}catch(UnauthorizedAccessException){}
            return new{name=name,raw=data,modified=at,status=InboxState()};
        }finally{readingInbox=false;}
    }

    // These bookmarks never leave this device, including when exporting stats.
    object ClipStars(Dictionary<string,object> args){
        if(Convert.ToInt32(args["slot"])!=active)throw new Exception("档案已变更，请重试。");
        string path=Path.Combine(root,"clip-stars-"+active+".txt");
        var saved=new HashSet<string>(StringComparer.Ordinal);
        if(File.Exists(path)&&new FileInfo(path).Length<256*1024)
            foreach(var line in File.ReadLines(path).Take(1200))if(ClipBuffer.Valid(line))saved.Add(line);
        if(args.ContainsKey("name")){
            string name=(string)args["name"];
            if(!ClipBuffer.Valid(name))throw new Exception("片段名无效。");
            if((bool)args["starred"]){
                if(!File.Exists(Path.Combine(ClipDir,name)))throw new Exception("找不到片段，请刷新。");
                saved.Add(name);
            }else saved.Remove(name);
            saved.RemoveWhere(x=>!File.Exists(Path.Combine(ClipDir,x)));
            if(saved.Count>1000)throw new Exception("收藏夹已满。");
            AtomicText.Save(path,String.Join("\n",saved));
        }
        return saved.ToArray();
    }
}
