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
    public static async Task<object> Lines(SoftwareBitmap bmp,OcrEngine engine) {
        if(bmp.PixelWidth>OcrEngine.MaxImageDimension||bmp.PixelHeight>OcrEngine.MaxImageDimension)throw new Exception("窗口分辨率超过系统 OCR 上限，请调低分辨率。");
        var res=await WaitFor<OcrResult>(engine.RecognizeAsync(bmp));
        return res.Lines.Where(l=>l.Words.Count>0).Select(l=>new {
            text=l.Text,x=l.Words.Min(w=>w.BoundingRect.X),y=l.Words.Min(w=>w.BoundingRect.Y),
            right=l.Words.Max(w=>w.BoundingRect.X+w.BoundingRect.Width),h=l.Words.Max(w=>w.BoundingRect.Height)
        }).ToArray();
    }
    public static async Task<object> Read(string encoded) {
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
                return await Lines(bmp,CreateEngine());
            }
        }
    }
}


