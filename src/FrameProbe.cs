using System;
using System.Runtime.InteropServices.WindowsRuntime;
using Windows.Graphics.Imaging;
using Windows.Storage.Streams;

// A coarse luminance fingerprint of this window only. An unchanged frame may
// defer an idle OCR pass, but can never confirm a score or a recording trigger.
sealed partial class FrameProbe {
    byte[] pixels,previous;
    IBuffer bytes;
    int width, height;
    bool unavailable;
    public bool LobbyHint,CheckRankLobby;
    public bool Still {get;private set;}
    public void Reset(){previous=null;Still=false;}
    public void SeedCorner(QuickCorner corner){corner.Seed(pixels,width,height);}
    public bool Inspect(SoftwareBitmap gray) {
        Still=false;
        if(unavailable||gray.BitmapPixelFormat!=BitmapPixelFormat.Gray8)return true;
        int w=gray.PixelWidth,h=gray.PixelHeight;
        if(w<=0||h<=0||(long)w*h>16000000)return true;
        try {
            if(bytes==null||w!=width||h!=height){
                pixels=new byte[w*h];
                // Framework csc resolves Windows.winmd and Windows.Storage.winmd
                // differently. Bind the public AsBuffer(byte[]) overload once per size.
                var bind=typeof(WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
                bytes=(IBuffer)bind.Invoke(null,new object[]{pixels});
                width=w;height=h;previous=null;
            }
            gray.CopyToBuffer(bytes);
            int sx=Math.Max(2,w/320),sy=Math.Max(2,h/180),changes=0,k=0;
            bool first=previous==null;
            if(first)previous=new byte[((w+sx-1)/sx)*((h+sy-1)/sy)];
            for(int y=sy/2;y<h;y+=sy){
                int end=(y+1)*w;
                for(int at=y*w+sx/2;at<end;at+=sx){
                    byte value=pixels[at];
                    if(Math.Abs(value-previous[k])>21)changes++;
                    previous[k++]=value;
                }
            }
            Still=!first&&changes<Math.Max(3,k/12000);
            return !Still;
        } catch {
            // Fallback on runtimes without a compatible Gray8 buffer layout.
            unavailable=true;pixels=previous=null;bytes=null;
            return true;
        }
    }
    // Compressed text can inflate a minus box enough to resemble a centred
    // dot. Require a solid, flat stroke in the source image before recovering it.
    public bool MinusInk(double x,double y,double w,double h,double unit,double angle){
        if(pixels==null||unit<12||unit>190||Double.IsNaN(angle)||Math.Abs(angle)>12)return false;
        // The OCR word is in deskewed coordinates. Test the stroke at the
        // corresponding point of the original image, including sparse cards.
        if(Math.Abs(angle)>.01){
            double theta=angle*(Math.PI/180.0),s=Math.Sin(theta),c=Math.Cos(theta);
            double u=x+(w-width)*.5,v=y+(h-height)*.5;
            x+=(c-1)*u-s*v;
            y+=s*u+(c-1)*v;
        }
        int l=(int)x,r=(int)Math.Ceiling(x+w)-1,t=(int)y,b=(int)Math.Ceiling(y+h)-1;
        if(l<1||r>=width-1||t<2||b>=height-2||r-l<4||t>b)return false;
        int a=0,lo=255,hi=0;
        for(int i=l;i<=r;i++){
            a+=pixels[(t-2)*width+i]+pixels[(b+2)*width+i];
            for(int j=t;j<=b;j++){
                int v=pixels[j*width+i];
                lo=Math.Min(lo,v);hi=Math.Max(hi,v);
            }
        }
        if(hi-lo<55)return false;
        bool light=a<(r-l+1)*(hi+lo);
        int edge=light?lo+(hi-lo)*55/100:hi-(hi-lo)*55/100;
        int ink=0,min=r,max=l,first=b,last=t,wide=0;
        for(int j=t;j<=b;j++){
            int span=0;
            for(int i=l;i<=r;i++){
                int v=pixels[j*width+i];
                if(light?v<edge:v>edge)continue;
                span++;ink++;min=Math.Min(min,i);max=Math.Max(max,i);first=Math.Min(first,j);last=Math.Max(last,j);
            }
            if(span>=(r-l+1)*.73)wide++;
        }
        int dx=max-min+1,dy=last-first+1;
        // At a small roll, a thick dash can touch one extra row along an
        // edge. Accept that case only with a near-solid bar, flat across all
        // but one row and at least 1.95 times as wide as its mean height.
        bool tilted=dx>=16&&dy>=3&&wide>=dy-1&&dx>=(dy-1)*1.95&&dx*dx>=1.95*ink&&ink>=dx*dy*.84;
        return ink>0&&dx>=unit*.26&&dy<=unit*.22&&(dx>=dy*1.92||tilted)&&wide>=.52*dy&&ink>=dx*dy*.70;
    }
    // A short result can actually be the start of a longer number. Look just
    // beyond its OCR box for a closely spaced, digit-sized continuation.
    // Only a rejection signal is returned; no extra digits are inferred.
    public bool Continues(double right,double top,double size){
        if(pixels==null||size<11||size>160)return false;
        int x=(int)Math.Round(right),y=(int)Math.Round(top),h=(int)Math.Round(size);
        int span=(int)Math.Ceiling(h*.85),gap=Math.Max(2,h/6);
        if(x<h||x+span>=width||y<gap||y+h>=height)return false;
        int lo=255,hi=0,total=0;
        for(int i=0;i<span;i++){
            total+=pixels[(y-gap)*width+x-i];
            for(int j=0;j<h;j++){
                int v=pixels[(y+j)*width+x-i];
                lo=Math.Min(lo,v);hi=Math.Max(hi,v);
            }
        }
        if(hi-lo<88)return false;
        int mid=(hi+lo)/2;
        bool bright=total/span<mid;
        int limit=bright?lo+(hi-lo)*57/100:hi-(hi-lo)*57/100;
        int ink=0,rows=0,min=span,max=0;
        for(int j=0;j<h;j++){
            int count=0;
            for(int i=1;i<span;i++){
                int p=pixels[(y+j)*width+x+i];
                if(bright?p<limit:p>limit)continue;
                count++;min=Math.Min(min,i);max=Math.Max(max,i);
            }
            ink+=count;
            if(count>0)rows++;
        }
        return min<=h*.34&&max-min>=h*.19&&rows>=h*.61&&ink>=h*h*.062&&ink<=h*h*.62;
    }
    public bool IsolateBrightText(SoftwareBitmap gray){
        if(bytes==null||width!=gray.PixelWidth||height!=gray.PixelHeight||gray.BitmapPixelFormat!=BitmapPixelFormat.Gray8)return false;
        int bright=0,light=0;
        for(int j=0;j<pixels.Length;j+=5){
            if(pixels[j]>224)bright++;
            if(pixels[j]>142)light++;
        }
        if(light<40)return false;
        int threshold=bright<90?142:224;
        for(int i=0;i<pixels.Length;i++)pixels[i]=pixels[i]>threshold?(byte)0:(byte)255;
        gray.CopyFromBuffer(bytes);
        return true;
    }
}
