using System;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;

// Optional lobby zoom. Do not treat the bar within a division as account RP.
sealed partial class RankHud {
    const int NormalW=720,NormalH=396,SmallW=768,SmallH=499;
    static readonly Regex Division=new Regex(@"^(?:ROOKIE|BRONZE|SILVER|GOLD|PLATINUM|DIAMOND|菜鸟|菜鳥|新秀|青铜|青銅|白银|白銀|黄金|黃金|白金|鉑金|铂金|钻石|鑽石)(?:IV|III|II|I|[1-4])$");
    static readonly Regex Master=new Regex(@"^(?:MASTER|APEXPREDATOR|大师|大師|猎杀者|獵殺者|顶尖猎杀者|頂尖獵殺者|마스터)$");
    static string CleanLine(string text){
        return text.Normalize(System.Text.NormalizationForm.FormKC).Replace(" ","").Replace(",","").ToUpperInvariant();
    }
    internal static bool IsLobby(OcrResult res,int w,int h){
        int cues=0;
        bool progress=false,ready=false;
        foreach(var line in res.Lines){
            if(line.Words.Count==0)continue;
            var pos=line.Words[0].BoundingRect;
            string s=CleanLine(line.Text);
            if(Regex.IsMatch(s,@"SQUADSLEFT|剩余小队|剩餘小隊|MATCHSUMMARY|小队排名|小隊排名|SQUADPLACED|得分报告|得分報告|REQUEUE|重新匹配|RANKEDLADDER"))return false;
            if(pos.Y<h*.23&&Regex.IsMatch(s,"^(?:挑战|挑戰|游玩|遊玩|商店|通行证|通行證|PLAY|PASSES|CHALLENGES|STORE|LEGENDS|ARMORY|武器库|英雄储物柜|英雄儲物櫃)$"))cues++;
            if(pos.Y>h*.58&&Regex.IsMatch(s,"^(?:就绪|就緒|准备就绪|準備就緒|READY|CANCEL|取消|模式选择|模式選擇|正在匹配|MATCHMAKING|CROSSPLAY)$"))ready=true;
            if(pos.X<w*.29&&pos.Y>h*.44&&pos.Y<h*.76&&(s.Contains("RP")||Division.IsMatch(s)||Master.IsMatch(s)))progress=true;
        }
        return (cues>=2&&progress)||ready&&(cues>=1||progress)||cues>=3;
    }
    // Use the existing frame's red channel: on a demotion bar the leading
    // digits can be dark orange even when the remainder is printed in white.
    internal static byte[] LobbyCrop(SoftwareBitmap image){
        int w=image.PixelWidth,h=image.PixelHeight;
        if(image.BitmapPixelFormat!=BitmapPixelFormat.Bgra8||w<700||h<480||h>4800)return null;
        double k=Math.Min(w/1680.0,h/1080.0);
        int x=Round(139*k),y=Round(h*.53),nx=Round(294*k),ny=Round(.163*h);
        var scratch=new byte[nx*4];
        var red=new byte[nx*ny];
        using(var buf=image.LockBuffer(BitmapBufferAccessMode.Read))
        using(var reference=buf.CreateReference()){
            var plane=buf.GetPlaneDescription(0);
            IntPtr ptr; uint bytes;
            ((IBitmapBytes)reference).GetBuffer(out ptr,out bytes);
            if(ptr==IntPtr.Zero||plane.StartIndex<0||plane.Stride<w*4||
               plane.StartIndex+(long)(y+ny-1)*plane.Stride+(x+nx)*4>bytes)return null;
            int first=plane.StartIndex+x*4+y*plane.Stride;
            for(int row=0;row<ny;row++){
                Marshal.Copy(IntPtr.Add(ptr,first+row*plane.Stride),scratch,0,scratch.Length);
                for(int i=0;i<nx;i++)red[row*nx+i]=scratch[4*i+2];
            }
        }
        // Low resolutions lose thin orange leading strokes. Preserve more
        // contrast and enlarge this single crop without an extra OCR pass.
        int ZoomW=h<1000?SmallW:NormalW,ZoomH=h<1000?SmallH:NormalH,cutoff=h<1000?108:112;
        var sheet=new byte[ZoomW*ZoomH];
        for(int row=0;row<ZoomH;row++){
            double py=row*(ny-1.0)/ZoomH;int iy=(int)py;py-=iy;
            for(int col=0;col<ZoomW;col++){
                double px=col*(nx-1.0)/ZoomW;int ix=(int)px;px-=ix;
                int i=iy*nx+ix;
                double n=(red[i]*(1-px)+red[i+1]*px)*(1-py)+(red[i+nx]*(1-px)+red[i+nx+1]*px)*py;
                sheet[row*ZoomW+col]=(byte)Math.Max(0,Math.Min(255,(n-cutoff)*2.3));
            }
        }
        Array.Clear(scratch,0,scratch.Length);Array.Clear(red,0,red.Length);
        return sheet;
    }
    internal static async Task<object> ReadLobby(byte[] sheet,OcrEngine engine){
        if(sheet==null||sheet.Length!=NormalW*NormalH&&sheet.Length!=SmallW*SmallH)return null;
        bool small=sheet.Length==SmallW*SmallH;
        int ZoomW=small?SmallW:NormalW,ZoomH=small?SmallH:NormalH;
        using(var page=new SoftwareBitmap(BitmapPixelFormat.Gray8,ZoomW,ZoomH)){
            var bind=typeof(System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
            page.CopyFromBuffer((Windows.Storage.Streams.IBuffer)bind.Invoke(null,new object[]{sheet}));
            var res=await Scanner.WaitFor<OcrResult>(engine.RecognizeAsync(page));
            string tier=null;
            int cap=-1,value=-1;
            foreach(var line in res.Lines){
                string s=CleanLine(line.Text).Trim('·','、','.').Replace("DIAM0ND","DIAMOND");
                if(Division.IsMatch(s)||Master.IsMatch(s)){
                    if(tier!=null&&tier!=s)return null;
                    tier=s;continue;
                }
                var bar=Regex.Match(s,@"^(0|[1-9]\d{0,3})/([1-9][0-9DO]{2,3})RP$");
                var total=Regex.Match(s,@"^([1-9]\d{3,6})RP$");
                if(bar.Success){
                    if(cap!=-1)return null;
                    value=int.Parse(bar.Groups[1].Value);cap=int.Parse(bar.Groups[2].Value.Replace('D','0').Replace('O','0'));
                }else if(total.Success&&line.Words.Count>0&&line.Words.Max(z=>z.BoundingRect.Height)>ZoomH*.083){
                    if(cap!=-1)return null;
                    value=int.Parse(total.Groups[1].Value);cap=0;
                }
            }
            if(tier==null||value<0||cap<0||(cap==0?!Master.IsMatch(tier):!Division.IsMatch(tier)||cap<100||cap>2500||value>=cap||cap%5!=0))return null;
            if(cap>0){
                // A partially lost leading digit can still parse as a smaller
                // number. Use the remaining RP for rejection only.
                var rest=res.Lines.Where(l=>l.Words.Count>0&&l.Words[0].BoundingRect.X>ZoomW*.58)
                    .Select(l=>CleanLine(l.Text).Trim('·','、','.').Replace('D','0').Replace('O','0'))
                    .Select(s=>Regex.Match(s,@"^(\d{1,4})RP$")).Where(m=>m.Success).ToArray();
                // Preserve this veto through the full-window OCR fallback.
                if(rest.Any(m=>int.Parse(m.Groups[1].Value)+value!=cap))return new {trusted=false,conflict=true};
            }
            return new {trusted=true,tier=tier,value=value,cap=cap};
        }
    }
}
