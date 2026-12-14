using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Diagnostics;
using System.Security.Cryptography.X509Certificates;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Win32;

// Only start the official client UI. No arguments, URI handlers or launch commands from the web view.
static class GameClients {
    internal const string Steam="steam", EA="ea";
    static string Executable(string kind){
        if(kind==Steam)return "steam.exe";
        if(kind==EA)return "EADesktop.exe";
        throw new ArgumentException("不支持的客户端。");
    }
    internal static string Download(string kind){
        Executable(kind);
        return kind==Steam?"https://store.steampowered.com/about/":"https://www.ea.com/ea-app";
    }
    static string Registered(string key,string name){
        try{return Registry.GetValue(key,name,"") as string;}catch{return null;}
    }
    static IEnumerable<string> Candidates(string kind){
        string exe=Executable(kind);
        if(kind==Steam){
            yield return Registered(@"HKEY_CURRENT_USER\Software\Valve\Steam","SteamExe");
            foreach(string dir in new[]{
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Valve\Steam","InstallPath"),
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\Valve\Steam","InstallPath"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),"Steam")})
                if(!String.IsNullOrEmpty(dir))yield return Path.Combine(dir,exe);
        }else{
            foreach(string dir in new[]{
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Electronic Arts\EA Desktop","InstallLocation"),
                Registered(@"HKEY_LOCAL_MACHINE\SOFTWARE\Electronic Arts\EA Desktop","InstallLocation"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"Electronic Arts\EA Desktop")})
                if(!String.IsNullOrEmpty(dir)){
                    yield return Path.Combine(dir,"EA Desktop",exe);
                    yield return Path.Combine(dir,exe);
                }
        }
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct FileInfoNative {
        public uint size;
        [MarshalAs(UnmanagedType.LPWStr)]public string path;
        public IntPtr file,subject;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Trust {
        public uint size;
        public IntPtr policy,sip;
        public uint ui,revocation,kind;
        public IntPtr target;
        public uint action;
        public IntPtr state,url;
        public uint flags,context;
        public IntPtr signature;
    }
    [DllImport("wintrust.dll",ExactSpelling=true,PreserveSig=true)]
    static extern int WinVerifyTrust(IntPtr window,ref Guid action,ref Trust data);
    static bool ValidSignature(string path){
        var info=new FileInfoNative{size=(uint)Marshal.SizeOf(typeof(FileInfoNative)),path=path};
        var ptr=Marshal.AllocHGlobal((int)info.size);
        try{
            Marshal.StructureToPtr(info,ptr,false);
            // WTD_UI_NONE | WTD_CHOICE_FILE, local Windows trust store only. Do not contact a login service.
            var data=new Trust{size=(uint)Marshal.SizeOf(typeof(Trust)),ui=2,kind=1,target=ptr,flags=0x1000|0x10};
            var id=new Guid("00aac56b-cd44-11d0-8cc2-00c04fc295ee");
            return WinVerifyTrust(new IntPtr(-1),ref id,ref data)==0;
        }finally{Marshal.DestroyStructure(ptr,typeof(FileInfoNative));Marshal.FreeHGlobal(ptr);}
    }
    static string Validate(string kind,string candidate){
        string exe=Executable(kind);
        if(String.IsNullOrWhiteSpace(candidate))return null;
        try{
            string path=candidate.Trim().Trim('"').Replace('/','\\');
            if(path.Length<4||!Char.IsLetter(path[0])||path[1]!=':'||path[2]!='\\'||path.IndexOf(':',2)>=0)return null;
            path=Path.GetFullPath(path);
            if(!Path.GetFileName(path).Equals(exe,StringComparison.OrdinalIgnoreCase)||
                new DriveInfo(Path.GetPathRoot(path)).DriveType!=DriveType.Fixed||!File.Exists(path))return null;
            if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0||!ValidSignature(path))return null;
            using(var cert=new X509Certificate2(X509Certificate.CreateFromSignedFile(path))){
                string who=cert.GetNameInfo(X509NameType.SimpleName,false);
                string[] publishers=kind==Steam?new[]{"Valve Corp.","Valve Corporation","Valve Corp"}:new[]{"Electronic Arts, Inc.","Electronic Arts Inc.","Electronic Arts Inc"};
                if(!publishers.Contains(who,StringComparer.OrdinalIgnoreCase))return null;
            }
            var ver=FileVersionInfo.GetVersionInfo(path);
            string name=ver.OriginalFilename??"";
            if(!String.IsNullOrWhiteSpace(name)&&!name.Equals(exe,StringComparison.OrdinalIgnoreCase)
                &&!name.Equals(Path.GetFileNameWithoutExtension(exe),StringComparison.OrdinalIgnoreCase))return null;
            return path;
        }catch{return null;}
    }
    static readonly Dictionary<string,string> picked=new Dictionary<string,string>();
    internal static string Find(string kind,string selected=null){
        Executable(kind);
        if(selected!=null)return Validate(kind,selected);
        string cached;
        lock(picked){picked.TryGetValue(kind,out cached);}
        foreach(var item in new[]{cached}.Concat(Candidates(kind)).Distinct(StringComparer.OrdinalIgnoreCase)){
            string result=Validate(kind,item);
            if(result!=null)return result;
        }
        return null;
    }
    internal static string Pick(IWin32Window owner,string kind){
        string name=Executable(kind);
        using(var d=new OpenFileDialog{Title="选择已安装的 "+name,Filter=name+"|"+name,FileName=name,CheckFileExists=true,Multiselect=false,RestoreDirectory=true,DereferenceLinks=false}){
            return d.ShowDialog(owner)==DialogResult.OK?d.FileName:"";
        }
    }
    internal static void Remember(string kind,string trusted){lock(picked){picked[kind]=trusted;}}
    internal static void Open(string path){
#if !CHECK
        using(var proc=Process.Start(new ProcessStartInfo(path){UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(path),Arguments=""})){
            if(proc==null)throw new Exception("客户端未响应，请从开始菜单打开。");
        }
#endif
    }
}
partial class Dashboard {
    bool clientStarting;
    async Task<object> ClientCommand(Dictionary<string,object> req){
        string kind=(string)req["client"],op=(string)req["op"];
        var uri=GameClients.Download(kind);
        if(clientStarting)throw new Exception("正在验证客户端，请稍候。");
        int slot=Convert.ToInt32(req["slot"]);
        Action guard=()=>{
            if(slot!=active)throw new Exception("当前档案已更改，请重新选择。");
            if(closing||RefreshPresence()||capture!=null)throw new Exception("请先退出 Apex 并停止记录，再换游戏账号。");
        };
        guard();clientStarting=true;
        try{
            if(op=="install"){
#if !CHECK
                Process.Start(new ProcessStartInfo(uri){UseShellExecute=true});
#endif
                return new{status="web"};
            }
            if(op!="check"&&op!="pick"&&op!="open")throw new Exception("不支持的客户端操作。");
            string pick=null;
            if(op=="pick"){
#if CHECK
                return new{status="cancel"};
#else
                pick=GameClients.Pick(this,kind);
                if(String.IsNullOrEmpty(pick))return new{status="cancel"};
#endif
            }
            string path=await Task.Run(()=>GameClients.Find(kind,pick));
            guard();
            if(path==null)return new{status=pick!=null?"untrusted":"missing"};
            if(pick!=null)GameClients.Remember(kind,path);
            if(op!="open")return new{status="ready"};
            if(liveAllowed)SetLiveAccess(false);
            GameClients.Open(path);
            return new{status="requested"};
        }finally{clientStarting=false;}
    }
}
