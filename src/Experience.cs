using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Text;
using Windows.Graphics.Capture;
using Windows.Media.Ocr;

// Device preferences are available before the first frame. They cannot grant game access.
partial class Dashboard {
    static string SampleDir { get { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"flight"); } }
    static bool FlightAvailable(){
        try{
            var dir=new DirectoryInfo(SampleDir);
            if(!dir.Exists||(dir.Attributes&FileAttributes.ReparsePoint)!=0)return false;
            foreach(string name in new[]{"flight.jpg","flight.mp4"}){
                var f=new FileInfo(Path.Combine(dir.FullName,name));
                if(!f.Exists||f.Length<200||f.Length>96L*1024*1024||(f.Attributes&FileAttributes.ReparsePoint)!=0)return false;
            }
            return true;
        }catch(IOException){}catch(UnauthorizedAccessException){}
        return false;
    }
    string MotionPath { get { return Path.Combine(root,"motion-v1.txt"); } }
    static bool ValidMotion(string s) {
        return s!=null&&s.Length==2&&s[0]>='0'&&s[0]<='2'&&(s[1]=='1'||s[1]=='0');
    }
    string ReadMotion(){
        try {
            var f=new FileInfo(MotionPath);
            if(f.Exists&&f.Length==2){
                string s=File.ReadAllText(f.FullName,Encoding.ASCII);
                if(ValidMotion(s))return s;
            }
        }catch(IOException){}catch(UnauthorizedAccessException){}
        return "21";
    }
    string SaveMotion(string value){
        if(!ValidMotion(value))throw new ArgumentException("请选择有效的动效设置。");
        string path=MotionPath,temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            using(var f=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                byte[] b=Encoding.ASCII.GetBytes(value);
                f.Write(b,0,b.Length);f.Flush(true);
            }
            if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
            return value;
        }finally{
            try{if(File.Exists(temp))File.Delete(temp);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
    // Check installed capabilities, never start a capture, audio client, encoder or network probe here.
    static object RecordingSetup(string folder) {
        bool? window=null,available=null;
        bool han=false;
        long space=-1,library=-1;
        string language="";
        try{window=GraphicsCaptureSession.IsSupported();}catch(Exception e){Debug.WriteLine(e.Message);}
        try{
            var list=OcrEngine.AvailableRecognizerLanguages;
            han=list.Any(x=>x.LanguageTag.StartsWith("zh",StringComparison.OrdinalIgnoreCase));
            var engine=Scanner.CreateEngine();
            if(engine!=null)language=engine.RecognizerLanguage.LanguageTag;
            available=engine!=null;
        }catch(Exception e){available=false;Debug.WriteLine(e.Message);}
        try{space=new DriveInfo(Path.GetPathRoot(folder)).AvailableFreeSpace>>20;}catch(Exception e){Debug.WriteLine(e.Message);}
        try{
            var d=new DirectoryInfo(folder);
            if(d.Exists&&(d.Attributes&FileAttributes.ReparsePoint)==0&&(d.Parent.Attributes&FileAttributes.ReparsePoint)==0)
                library=d.EnumerateFiles().Where(f=>ClipBuffer.Valid(f.Name)).Sum(f=>f.Length)>>20;
            else if(!d.Exists&&!File.Exists(folder))library=0;
        }catch(Exception e){Debug.WriteLine(e.Message);}
        return new{libraryMiB=library,window=window,ocr=available,chinese=han,language=language,freeMiB=space,ffmpeg=ClipBuffer.EncoderPath()!=null};
    }
}
