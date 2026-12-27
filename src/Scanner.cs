using System;
using System.Linq;
using System.Threading.Tasks;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

static class Scanner {
    public static Task<T> WaitFor<T>(Windows.Foundation.IAsyncOperation<T> op) {
        var t=new TaskCompletionSource<T>(TaskCreationOptions.RunContinuationsAsynchronously);
        op.Completed=(done,status)=>{
            try { t.TrySetResult(done.GetResults()); }
            catch(Exception err) { t.TrySetException(err); }
        };
        return t.Task;
    }
    public static OcrEngine CreateEngine() {
        var engine=OcrEngine.TryCreateFromUserProfileLanguages();
        if(engine==null) {
            var lang=OcrEngine.AvailableRecognizerLanguages.FirstOrDefault();
            if(lang!=null)engine=OcrEngine.TryCreateFromLanguage(lang);
        }
        if(engine==null) throw new Exception("Windows 未安装文字识别语言包，请使用手动录入。");
        return engine;
    }
    // The zh-Hans recognizer sometimes labels a printed minus as a middle dot
    // or the Chinese character for one. Only mark a short, flat stroke located
    // at mid-height immediately before digits. The parser still needs RP context.
    static readonly char[] UncertainMinus={'一','·','•','．','.','、'};
    static bool SuspectSign(OcrLine line) {
        string t=line.Text;
        return t.IndexOfAny(UncertainMinus)>=0&&t.Any(Char.IsDigit);
    }
    static bool DashWord(OcrLine line,FrameProbe probe,double angle) {
        if(!SuspectSign(line))return false;
        var words=line.Words;
        bool seen=false;
        for(int i=0;i<words.Count-1;i++){
            string mark=words[i].Text;
            if(mark!="一" && mark!="·" && mark!="•" && mark!="．" && mark!="." && mark!="、")continue;
            if(seen||words[i+1].Text.Length==0||!Char.IsDigit(words[i+1].Text[0]))return false;
            var bar=words[i].BoundingRect;
            var next=words[i+1].BoundingRect;
            double unit=next.Height;
            if(unit<9||bar.Height<=0||bar.Width<1.60*bar.Height||bar.Height>unit*.27||
                bar.Width<unit*.28||bar.Width>unit*.78)return false;
            double gap=(next.X-bar.X-bar.Width)/unit,mid=(bar.Y+bar.Height/2-next.Y)/unit;
            if(gap<-.08||gap>.36||mid<.34||mid>.72)return false;
            if(mark=="、"||bar.Width<2.15*bar.Height||bar.Height>unit*.23){
                if(probe==null||!probe.MinusInk(bar.X,bar.Y,bar.Width,bar.Height,unit,angle))return false;
            }
            seen=true;
        }
        return seen;
    }
    static readonly System.Text.RegularExpressions.Regex ShortScore=new System.Text.RegularExpressions.Regex(
        @"(?:伤害|傷害|DAMAGE(?:DEALT)?|RP[+\-一·．.]?)\d{1,2}$|^[+\-一·．.]\d{1,2}$",
        System.Text.RegularExpressions.RegexOptions.CultureInvariant|System.Text.RegularExpressions.RegexOptions.IgnoreCase);
    static bool NeedsEdgeCheck(OcrLine line){
        var t=line.Text;
        if(String.IsNullOrEmpty(t)||!Char.IsDigit(t[t.Length-1]))return false;
        return ShortScore.IsMatch(t.Replace(" ",""));
    }
    internal static bool Clipped(OcrLine line,FrameProbe probe){
        if(probe==null||!NeedsEdgeCheck(line))return false;
        var words=line.Words;
        var end=words[words.Count-1].BoundingRect;
        // Separate fragments with a character-sized gap may have lost the
        // middle of the number. Keep them out of the automatic score.
        if(words.Count>=2){
            var left=words[words.Count-2];
            string t=left.Text;
            if(t.Length>0){
                char last=t[t.Length-1];
                // A separate sign can survive even if OCR dropped the first
                // digits. Do not silently accept the suffix as a full score.
                if(Char.IsDigit(last)||last=='+'||last=='-'||last=='−'){
                    var r=left.BoundingRect;
                    if(end.X-r.X-r.Width>Math.Max(r.Height,end.Height)*.5)return true;
                }
            }
        }
        return probe.Continues(end.X+end.Width,end.Y,end.Height);
    }
    public static async Task<object> Lines(SoftwareBitmap bmp,OcrEngine engine,FrameProbe probe=null,bool photo=false,bool lookForCombat=false) {
        if(bmp.PixelWidth>OcrEngine.MaxImageDimension||bmp.PixelHeight>OcrEngine.MaxImageDimension)throw new Exception("窗口分辨率超过系统 OCR 上限，请调低分辨率。");
        var res=await WaitFor<OcrResult>(engine.RecognizeAsync(bmp));
        // Live reads reuse the current luminance buffer. Still images only
        // need a scratch buffer for a potentially truncated short score.
        bool rank=FrameProbe.IsScoreCard(res);
        bool hasRP=res.Lines.Any(l=>l.Text.IndexOf("RP",StringComparison.OrdinalIgnoreCase)>=0||l.Text.IndexOf("R P",StringComparison.OrdinalIgnoreCase)>=0);
        var total=hasRP?FrameProbe.FindTotalCaption(res):null;
        var partial=!rank&&hasRP&&res.Lines.Any(l=>l.Words.Count==2&&String.Equals(l.Words[1].Text,"RP",StringComparison.OrdinalIgnoreCase)&&l.Words[0].Text.Length>0&&Char.IsDigit(l.Words[0].Text[0]))?FrameProbe.FindPartial(res):null;
        var printed=hasRP&&!rank?FrameProbe.FindPrinted(res):null;
        var inline=hasRP&&!rank&&total==null&&printed==null&&partial==null?FrameProbe.FindInline(res):null;
        var damaged=hasRP&&!rank&&total==null&&partial==null&&printed==null&&inline==null?FrameProbe.DamagedCaption(res):null;
        if(probe!=null){
            probe.SkipFocus=rank||!lookForCombat||FrameProbe.HasBanner(res);
            probe.LobbyHint=probe.CheckRankLobby&&!rank&&RankHud.IsLobby(res,bmp.PixelWidth,bmp.PixelHeight);
        }
        if((photo&&res.Lines.Any(l=>NeedsEdgeCheck(l)||SuspectSign(l)&&l.Text.IndexOf("RP",StringComparison.OrdinalIgnoreCase)>=0))||((rank||total!=null||partial!=null||printed!=null||inline!=null||damaged!=null)&&probe==null)){
            try{
                using(var gray=SoftwareBitmap.Convert(bmp,BitmapPixelFormat.Gray8)){
                    probe=new FrameProbe();
                    probe.Inspect(gray);
                }
            }catch{probe=null;}
        }
        if(photo&&!rank&&res.Lines.Count>=3&&res.Lines.Count<=65&&res.Lines.Any(l=>System.Text.RegularExpressions.Regex.IsMatch(l.Text.ToUpperInvariant().Replace(" ",""),@"^(?:比赛总结|比賽總結|比赛摘要|MATCHSUMMARY|SQUADSUMMARY|小[队隊]排名|SQUADPLACED|你的小[队隊]|YOURSQUAD)"))){
            try{
                if(probe==null)using(var gray=SoftwareBitmap.Convert(bmp,BitmapPixelFormat.Gray8)){
                    probe=new FrameProbe();probe.Inspect(gray);
                }
                probe.InspectLabels=true;
            }catch{}
        }
        OcrLine netGlyph=null;
        if(total!=null&&FrameProbe.UncertainNet(total.Text.ToUpperInvariant().Replace(" ","").TrimEnd(':','：').TrimStart('，',',','。','·','•'))){
            try{if(probe!=null&&probe.ConfirmNet(total,res.TextAngle??0))netGlyph=total;}catch{}
            if(netGlyph==null)total=null;
        }
        int? card=null;
        if(rank&&probe!=null){
            try{card=await probe.RankZoom(engine,res);}catch{}
        }
        int? below=null;
        if(damaged!=null&&probe!=null){
            try{
                below=await probe.ReadBelow(engine,damaged,res,true);
                if(below.HasValue)total=damaged;
            }catch{}
        }else if(total!=null&&probe!=null&&!card.HasValue){
            try{below=await probe.ReadBelow(engine,total,res);}catch{}
        }
        double angle=res.TextAngle??0;
        if(printed!=null&&probe!=null&&!below.HasValue&&!card.HasValue&&(total==null||total==printed.Title)){
            try{
                below=await probe.ReadPrinted(engine,printed,angle,DashWord(printed.Line,probe,angle));
                if(below.HasValue)total=printed.Title;
            }catch{}
        }
        if(partial!=null&&probe!=null&&!below.HasValue&&!card.HasValue&&(total==null||total==partial.Title)){
            try{
                below=await probe.ReadPartial(engine,partial,angle);
                if(below.HasValue)total=partial.Title;
            }catch{}
        }
        OcrLine recovered=null;
        if(inline!=null&&probe!=null&&!card.HasValue&&!below.HasValue){
            try{
                inline.Dash=DashWord(inline.Line,probe,angle);
                below=await probe.ReadInline(engine,inline,angle);
                if(below.HasValue)recovered=total=inline.Line;
            }catch{}
        }
        if(probe!=null)probe.ExtraLabels=null;
        System.Collections.Generic.Dictionary<OcrLine,string> second=null;
        if(probe!=null&&probe.InspectLabels&&!rank&&recovered==null&&!below.HasValue&&!card.HasValue){
            try{second=await probe.InspectSmallLabels(engine,res);}catch{}
            try{await probe.TryVacantRows(engine,res);}catch{}
        }
        return res.Lines.Where(l=>l.Words.Count>0).Select((l,i)=>new {
            labels=i==0&&probe!=null?probe.ExtraLabels:null,
            alt=second!=null&&second.ContainsKey(l)?second[l]:null,
            netGlyph=l==netGlyph,card=i==0?card:null,restored=i==0&&card.HasValue&&probe!=null&&probe.RestoredCaption,below=below.HasValue&&l==total?below:null,
            dash=DashWord(l,probe,angle),clipped=l!=recovered&&((inline!=null&&inline.Clip&&l==inline.Line)||(card.HasValue&&probe!=null&&probe.TruncatedTotal==i)||(printed!=null&&printed.Clip&&l==printed.Line)||Clipped(l,probe)),
            text=l==recovered?inline.Label:l==damaged&&l==total&&below.HasValue?"净RP":l.Text,x=l.Words.Min(w=>w.BoundingRect.X),y=l.Words.Min(w=>w.BoundingRect.Y),
            right=l.Words.Max(w=>w.BoundingRect.X+w.BoundingRect.Width),h=l.Words.Max(w=>w.BoundingRect.Height)
        }).ToArray();
    }
    static readonly System.Threading.SemaphoreSlim stillGate=new System.Threading.SemaphoreSlim(1,1);
    static OcrEngine stillEngine;
    static long stillAt;
    public static async Task<object> Read(string encoded){
        if(String.IsNullOrEmpty(encoded)||encoded.Length>24000000)throw new Exception("图片数据异常，请重新选择。");
        if(!await stillGate.WaitAsync(10000))throw new Exception("已有截图在处理，请稍后重试。");
        try{
            return await ReadImage(encoded);
        }catch{stillEngine=null;throw;}
        finally{stillGate.Release();}
    }
    static async Task<object> ReadImage(string encoded) {
        if(encoded.Length>24000000)throw new Exception("截图过大，请先裁剪个人结算区域。");
        using(var stream=new InMemoryRandomAccessStream()){
            using(var writer=new DataWriter(stream)){
                writer.WriteBytes(Convert.FromBase64String(encoded));
                await WaitFor<uint>(writer.StoreAsync());
                writer.DetachStream();
            }
            stream.Seek(0);
            var dec=await WaitFor<BitmapDecoder>(BitmapDecoder.CreateAsync(stream));
            if(dec.PixelWidth>OcrEngine.MaxImageDimension || dec.PixelHeight>OcrEngine.MaxImageDimension)
                throw new Exception("请裁剪后再识别。");
            using(var bmp=await WaitFor<SoftwareBitmap>(dec.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8,BitmapAlphaMode.Ignore))){
                long now=DateTime.UtcNow.Ticks;
                if(stillEngine==null||now-stillAt>TimeSpan.TicksPerMinute*2)stillEngine=CreateEngine();
                stillAt=now;
                return await Lines(bmp,stillEngine,null,true);
            }
        }
    }
}
