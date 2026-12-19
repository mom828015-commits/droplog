using System;
using System.Linq;

using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

// Narrow OCR retry for personal combat notices that are small, low-contrast
// or lost on a moving background. Coordinates map back to the captured window.
// Results travel only to the local replay classifier, never the score parser.
sealed partial class FrameProbe {
    static readonly Regex DirectBanner=new Regex("KNOCKEDDOWN|ELIMINATED|YOUARETHECHAMPION|NIEDERGESCHLAGEN|击倒了|擊倒了|已淘汰|你已倒地|你是冠军|你是冠軍|你已阵亡|ASSIST[:.]?KNOCK|比赛总结|小队排名|MATCHSUMMARY|SQUADPLACED|SPECTATING|正在观战|正在觀戰");
    public bool SkipFocus {get;set;}
    internal static bool HasBanner(OcrResult result){
        return result.Lines.Any(l=>DirectBanner.IsMatch(l.Text.Replace(" ","").ToUpperInvariant()));
    }
    byte[] focusText;
    IBuffer focusBuffer;
    bool ReadableBand(int left,int right,int top,int bottom){
        // Require several neighbouring scanlines containing thin bright
        // strokes. Plain sky, solid UI panels and dark areas stop here.
        int rows=0;
        int step=Math.Max(1,height/540);
        for(int y=top;y<bottom;y+=step){
            int changes=0,start=y*width+left,end=y*width+right;
            int last=pixels[start];
            for(int pos=start+1;pos<end;pos++){
                int v=pixels[pos];
                if(v>=177&&last<177)changes++;
                last=v;
            }
            if(changes>=14){if(++rows>=3)return true;}
            else rows=0;
        }
        return false;
    }
    internal async Task<object> ReadBanner(OcrEngine engine){
        if(unavailable||pixels==null||height<360||width<640||SkipFocus)return null;
        int radius=(int)Math.Min(width*.223,height*.38);
        int left=width/2-radius,right=width/2+radius,top=(int)(height*.58),bottom=(int)(height*.805);
        if(!ReadableBand(left,right,(int)(height*.616),(int)(height*.774)))return null;
        // Reuse a bounded scratch buffer. Preserve aspect ratio, including
        // ultrawide displays. No extra full-frame capture or encoder.
        int sw=800,sh=(int)Math.Round((bottom-top)*sw/(double)(right-left));
        if(sh<=0||sh>400)return null;
        if(focusText==null||focusText.Length!=sw*sh){
            focusText=new byte[sw*sh];
            var bind=typeof(System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
            focusBuffer=(IBuffer)bind.Invoke(null,new object[]{focusText});
        }
        double scale=(right-left)/(double)sw;
        for(int j=0;j<sh;j++){
            double a=top+(j+.5)*scale-.5;int py=(int)a;a-=py;
            for(int i=0;i<sw;i++){
                double b=left+(i+.5)*scale-.5;int px=(int)b;b-=px;
                int k=py*width+px;
                double val=(pixels[k]*(1-b)+pixels[k+1]*b)*(1-a)+(pixels[k+width]*(1-b)+pixels[k+width+1]*b)*a;
                focusText[j*sw+i]=(byte)Math.Max(0,Math.Min(255,(int)((val-144)*2.5+134)));
            }
        }
        using(var roi=new SoftwareBitmap(BitmapPixelFormat.Gray8,sw,sh)){
            roi.CopyFromBuffer(focusBuffer);
            var result=await Scanner.WaitFor<OcrResult>(engine.RecognizeAsync(roi));
            if(result.Lines.Count==0)return null;
            return result.Lines.Where(l=>l.Words.Count>0).Take(20).Select(l=>new{
                text=l.Text,x=left+l.Words.Min(w=>w.BoundingRect.X)*scale,y=top+l.Words.Min(w=>w.BoundingRect.Y)*scale,
                right=left+l.Words.Max(w=>w.BoundingRect.X+w.BoundingRect.Width)*scale,h=l.Words.Max(w=>w.BoundingRect.Height)*scale
            }).ToArray();
        }
    }
}
