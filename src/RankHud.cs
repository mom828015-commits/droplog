using System;
using System.Runtime.InteropServices;
#if !PANEL_TEST
using Windows.Graphics.Imaging;
#endif

// Small, reversible scratch space for the signed RP badge in the selected
// capture surface. No screen grab, network call, second capture or game handle.
sealed partial class RankHud {
    public sealed class Reading {
        public int rp {get;set;}
        public bool resampled {get;set;}
        public int? squads {get;set;}
    }
    byte[] strip;
    // Geometry may survive a blurred digit. It can only arm a change check.
    internal bool PanelFound {get;private set;}
    int sw,sh;
    double scale;
    static int Round(double v){return (int)(v+.5);}
#if !PANEL_TEST
    [ComImport,Guid("5B0D3235-4DBA-4D44-865E-8F1D0E4FD04D"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IBitmapBytes { void GetBuffer(out IntPtr data,out uint size); }
    public Reading Read(SoftwareBitmap frame){
        PanelFound=false;
        int w=frame.PixelWidth,h=frame.PixelHeight;
        if(frame.BitmapPixelFormat!=BitmapPixelFormat.Bgra8||w<700||h<480||h>4800)return null;
        double k=Math.Min(w/1440.0,h/1080.0);
        int nx=Round(k*464),ny=Round(k*183)+42;
        int pitch=nx*4;
        if(strip==null||strip.Length!=pitch*ny)strip=new byte[pitch*ny];
        try{
            using(var buf=frame.LockBuffer(BitmapBufferAccessMode.Read))
            using(var reference=buf.CreateReference()){
                var plane=buf.GetPlaneDescription(0);
                IntPtr ptr; uint bytes;
                ((IBitmapBytes)reference).GetBuffer(out ptr,out bytes);
                if(ptr==IntPtr.Zero||plane.StartIndex<0||plane.Stride<w*4||
                   plane.StartIndex+(long)(ny-1)*plane.Stride+w*4>bytes)return null;
                int first=plane.StartIndex+(w-nx)*4;
                for(int y=0;y<ny;y++)Marshal.Copy(IntPtr.Add(ptr,first+y*plane.Stride),strip,y*pitch,pitch);
            }
            return Inspect(strip,nx,ny,k);
        }finally{Array.Clear(strip,0,strip.Length);}
    }
#endif
    int At(int x,int y){return (y*sw+x)*4;}
    int Red(int x,int y){return strip[At(x,y)+2];}
    // Magenta, red and white share a bright red channel. The other channels
    // improve contrast on tinted or compressed backgrounds, never set the sign.
    int Level(int x,int y){
        int p=At(x,y),r=strip[p+2],g=strip[p+1],b=strip[p];
        if(white)return (2*g+b+r)>>2;
        return Math.Min(r+((r-g)>>1),Math.Max(0,2*(r-g)+90));
    }
    bool white;
    int[] columns=new int[256],profile=new int[256];
    int[] intensity=new int[400];
    int[] hit=new int[12],end=new int[12];
    int[] rows=new int[128];
    const int GX=8,GY=12;
    double[] mask=new double[GX*GY];
    // Coarse, hand-written stroke descriptions of block numerals, R and P.
    // Compare ink density instead of relying on a font installed on the PC.
    static readonly string[] Shapes={
        "3c7ec3c3c3c3c3c3c3c37e3c",
        "0c3c7c1c1c1c1c1c1c1c1c1c",
        "7effc3c303070e1c3870ffff",
        "ffff060c1c3e0703c3c37e3c",
        "0e1e3e3e6ecedefffe0e0e0e",
        "ffffc0c0fcfe0303c3c37e3c",
        "7effc3c3c0fefec3c3c3ff7e",
        "ffff0307060e0c1c18183830",
        "7effc3c3c37e7ec3c3c3ff7e",
        "7effc3c3c3ff7f03c3c3ff7e",
        "fcfec3c3c3c3fefccccec7c3",
        "fcfec3c3c3c3fefcc0c0c0c0"
    };
    static double[][] MakeGlyphs(){
        var a=new double[Shapes.Length][];
        for(int k=0;k<a.Length;k++){
            a[k]=new double[GX*GY];
            for(int y=0;y<GY;y++){
                int code=Convert.ToInt32(Shapes[k].Substring(y*2,2),16);
                for(int x=0;x<GX;x++)a[k][y*GX+x]=(code&(128>>x))==0?0:1;
            }
        }
        return a;
    }
    static readonly double[][] Glyphs=MakeGlyphs();
    int x0,y0,threshold,baseLevel,span;
    int Value(int x,int y){return compact||plane!=null?Tone(x+x0,y+y0):Level(x+x0,y+y0);}
    int K(double n){return Math.Max(1,Round(scale*n));}
    // A horizontal base and two vertical sides must surround the label.
    // Search relative to the right edge so 16:10 and ultrawide windows work.
    public Reading Inspect(byte[] bgra,int w,int h,double k){
        PanelFound=false;
        if(w<Round(k*145)||h<Round(k*105)||k<.42||k>4.5||bgra==null||bgra.Length!=(long)w*h*4)return null;
        strip=bgra;sw=w;sh=h;scale=k;
        int gap=K(5),centre=w-K(63),tested=0;
        int left=centre-K(24),right=centre+K(24),step=K(4);
        var shortScore=Compact(centre);
        if(shortScore!=null||PanelFound)return shortScore;
        for(int y=K(CompactBottom)+1;y<Math.Min(sh,K(166)+42);y++){
            if(Red(centre,y)<88||Red(centre,y)-Red(centre,y-gap)<26)continue;
            int ok=0,num=0,red=0,green=0;
            for(int x=left;x<=right;x+=step){
                int r=Red(x,y);num++;
                if(r>=85&&r-Red(x,y-gap)>=25){ok++;red+=r;green+=strip[At(x,y)+1];}
            }
            if(ok*5<num*4)continue;
            white=red-green<ok*37;
            int a=Side(y,w-K(139),w-K(78),1),b=Side(y,w-K(48),w-K(7),-1);
            if(a<0||b-a<K(53)||b-a>K(123))continue;
            if(++tested>10)break;
            var result=Inside(a,b,y);
            if(result==null&&scale<.92)result=Recover(a,b,y);
            if(result!=null){result.squads=SquadCount(y);return result;}
        }
        return null;
    }
    // Some aspect ratios compress the badge vertically. The rank emblem
    // then touches the usual digit crop. Verify a base and two shorter
    // sides before retrying only the row between the emblem and the base.
    const int CompactBottom=111; // measured in 1080-line layout units
    bool compact;
    // Restore a compressed line at a common size. Precompute the separable
    // cubic weights on resize. No second capture, image files or extra OCR.
    sealed class Enlarged {
        struct Tap {
            public int start,a,b,c,d;
            public Tap(double position){
                int p=(int)Math.Floor(position);
                double t=position-p,u=1-t;
                const double tension=-.60;
                start=p-1;
                a=(int)Math.Round(256*tension*t*u*u);
                b=(int)Math.Round(256*(1+t*t*((tension+2)*t-tension-3)));
                d=(int)Math.Round(256*tension*u*t*t);
                c=256-a-b-d;
            }
        }
        readonly int W,H;
        readonly RankHud target;
        readonly Tap[] xx,yy;
        byte[] row;
        int[] temp;
        int width,height;
        public Enlarged(double scale=10.0/9){
            W=Round(160*scale);H=Round(150*scale);
            target=new RankHud{sw=W,sh=H,scale=scale,compact=true,plane=new byte[W*H]};
            xx=new Tap[W];yy=new Tap[H];
        }
        public Reading Try(RankHud source,int a,int b,int bottom){
            int w=source.K(160),h=source.K(150);
            if(width!=w||height!=h){
                width=w;height=h;
                row=new byte[w];temp=new int[W*h];
                for(int i=0;i<W;i++)xx[i]=new Tap((i+.5)*w/W-.5);
                for(int j=0;j<H;j++)yy[j]=new Tap((j+.5)*h/H-.5);
            }
            int shift=source.sw-w;
            int left=Round((a-shift+.5)*W/w-.5),right=Round((b-shift+.5)*W/w-.5);
            int y=Round((bottom+.5)*H/h-.5);
            target.compact=source.compact;
            int y1=y-target.K(source.compact?20:27),y2=y1+target.K(source.compact?17:23)-1;
            if(left<2||right>=W-2||left>=right||y1<2||y2>=H-2)return null;
            int x1=xx[left].start,x2=xx[right].start+3;
            int r1=yy[y1].start,r2=yy[y2].start+3;
            if(x1<0||x2>=w||shift+x1<0||r1<0||r2>=Math.Min(source.sh,h))return null;
            try{
                for(int j=r1;j<=r2;j++){
                    for(int x=x1;x<=x2;x++)row[x]=source.compact?(byte)source.Tone(shift+x,j):(byte)Math.Min(255,Math.Max(0,source.Level(shift+x,j)));
                    for(int i=left;i<=right;i++){
                        var q=xx[i];int p=q.start;
                        temp[j*W+i]=row[p]*q.a+row[p+1]*q.b+row[p+2]*q.c+row[p+3]*q.d;
                    }
                }
                for(int j=y1;j<=y2;j++){
                    var q=yy[j];
                    for(int i=left;i<=right;i++){
                        int p=q.start*W+i;
                        int z=temp[p]*q.a+temp[p+W]*q.b+temp[p+2*W]*q.c+temp[p+3*W]*q.d;
                        target.plane[j*W+i]=(byte)Math.Min(255,Math.Max(0,(z+32768)>>16));
                    }
                }
                target.PanelFound=false;
                var score=target.Inside(left,right,y);
                if(target.ambiguous)source.ambiguous=true;
                if(target.PanelFound)source.PanelFound=true;
                return score;
            }finally{
                Array.Clear(target.plane,y1*W,(y2-y1+1)*W);
                Array.Clear(temp,r1*W,(r2-r1+1)*W);
                Array.Clear(row,0,w);
            }
        }
    }
    Enlarged larger;
    // Retry a blank only inside a verified frame with sufficient contrast.
    // Separate sampling grids must agree. A conflicting sign or value vetoes it.
    static readonly double[] retryScales={1.2,1.33,1.55};
    Enlarged[] retry;
    Reading Recover(int a,int b,int bottom){
        if(!readable||ambiguous||scale<.6||scale>2.08||observedSign==2)return null;
        if(retry==null)retry=new Enlarged[retryScales.Length];
        Reading answer=null;int votes=0;
        for(int i=0;i<retry.Length;i++){
            if(retry[i]==null)retry[i]=new Enlarged(retryScales[i]);
            var v=retry[i].Try(this,a,b,bottom);
            if(ambiguous)return null;
            if(v==null)continue;
            if((observedSign!=0&&Math.Sign(v.rp)!=observedSign)||(answer!=null&&answer.rp!=v.rp))return null;
            // Upscaling can close the opening in 6 or 9. Refuse ambiguous looped digits.
            if(!compact){
                int temp=Math.Abs(v.rp);
                if(temp==0)return null;
                while(temp!=0){int d=temp%10;if(d==8||d==0||d==6||d==9)return null;temp/=10;}
            }
            votes++;answer=v;
        }
        if(votes<2)return null;
        answer.resampled=true;
        return answer;
    }
    byte[] plane;

    int Tone(int x,int y){
        if(plane!=null)return plane[y*sw+x];
        int p=At(x,y);
        return (strip[p]+strip[p+1]+2*strip[p+2])>>2;
    }
    int SmallSide(int centre,int y,int direction){
        int best=-1,peak=0;
        int step=K(2),delta=direction*K(4);
        for(int d=K(32);d<=K(51);d++){
            int x=centre-direction*d;
            int score=0,ink=0,count=0;
            for(int yy=y-K(24);yy<=y-K(4);yy+=step){
                int v=Tone(x,yy),b=Tone(x+delta,yy);
                int edge=v-b;
                score+=Math.Min(140,edge);
                if(edge>=20&&v>=68)ink++;
                count++;
            }
            if(ink*2>=count&&score>peak){best=x;peak=score;}
        }
        return best;
    }
    Reading Compact(int centre){
        int start=K(88),stop=Math.Min(sh-1,K(CompactBottom));
        int gap=K(5),step=K(4),best=-1,peak=0;
        for(int y=start;y<=stop;y++){
            int mid=Tone(centre,y);
            if(mid<67||mid-Tone(centre,y-gap)<20)continue;
            int count=0,n=0,sum=0;
            for(int x=centre-K(24);x<=centre+K(24);x+=step){
                int v=Tone(x,y),edge=v-Tone(x,y-gap);
                sum+=Math.Min(154,edge);
                if(v>=65&&edge>=19)count++;
                n++;
            }
            if(count*5>=4*n&&sum>peak){best=y;peak=sum;}
        }
        if(best<0)return null;
        int a=SmallSide(centre,best,1);
        if(a<0)return null;
        int b=SmallSide(centre,best,-1);
        if(b<0||Math.Abs(a+b-2*centre)>K(6))return null;
        compact=true;
        try{
            var score=Inside(a,b,best);
            if(score==null&&scale<=1.01){
                if(larger==null)larger=new Enlarged();
                score=larger.Try(this,a,b,best);
            }
            if(score==null)score=Recover(a,b,best);
            if(score!=null){compact=false;score.squads=SquadCount(best);}
            return score;
        }finally{compact=false;}
    }

    // Optional cross-check for the squad counter. Only look beside a signed
    // RP badge. The number is useful for round boundaries, never for scoring.
    int? SquadCount(int y){
        if(sw<K(376))return null;
        white=true;
        int start=y-K(93),stop=y-K(43);
        if(start<0)return null;
        int top=-1,bottom=-1,best=0;
        for(int row=start;row<stop;row++){
            // Locate the text baseline under the thin rule across the panel.
            int ink=0;
            for(int x=sw-K(304);x<sw-K(214);x++)if(Level(x,row)>=90&&Level(x,row)-Level(x,row+K(3))>=26)ink++;
            if(ink<K(52))continue;
            int lo=row+K(5),hi=row+K(26);
            if(hi>=y)continue;
            int n=0;
            for(int xx=sw-K(345);xx<sw-K(322);xx++)
                for(int yy=lo;yy<=hi;yy++)if(Level(xx,yy)>213)n++;
            if(n>best){top=lo;bottom=hi;best=n;}
        }
        if(top<0)return null;
        x0=sw-K(362);y0=top;
        int w=K(43),h=bottom-top+1;
        int? found=null;
        for(int pass=0;pass<3;pass++){
            threshold=pass==0?209:pass==1?228:194;baseLevel=threshold-70;span=255-baseLevel;
            for(int x=0;x<w;x++){
                int n=0;
                for(int j=0;j<h;j++)if(Value(x,j)>=threshold)n++;
                columns[x]=n;
            }
            int value=0,factor=1,prev=-1;
            for(int x=w-1;x>=0&&factor<=10;){
                if(columns[x]<Math.Max(1,K(1.5))){x--;continue;}
                int r=x--;
                while(x>=0&&columns[x]>0)x--;
                int l=x+1;
                if(prev>=0&&prev-r>K(7))break;
                if(prev<0&&w-1-r>K(10))break;
                int y1=h,y2=-1;
                for(int j=0;j<h;j++)for(int i=l;i<=r;i++)if(Value(i,j)>=threshold){
                    y1=Math.Min(j,y1);y2=Math.Max(j,y2);
                }
                if(y2-y1+1<K(11)||y2-y1+1>K(21)||r-l+1<K(3))break;
                int digit=Character(l,r,y1,y2-y1+1,-1);
                if(digit<0)break;
                value+=factor*digit;factor*=10;prev=l;
            }
            if(value<1||value>20)continue;
            if(factor==10){
                bool stray=false;
                for(int x=Math.Max(0,prev-K(15));x<prev;x++)if(columns[x]>=K(8))stray=true;
                if(stray)continue;
            }
            if(found.HasValue&&value!=found.Value)return null;
            found=value;
        }
        return found;
    }

    int Side(int y,int l,int r,int direction){
        int best=-1,score=0;
        int step=K(2),offset=K(4)*direction;
        for(int x=l;x<=r;x++){
            int v=0,ok=0,n=0;
            for(int yy=y-K(34);yy<=y-K(4);yy+=step){
                int a=Level(x,yy),b=Level(x+offset,yy);
                int dif=Math.Min(180,a-b);
                v+=dif;n++;if(dif>=22&&a>=96)ok++;
            }
            if(ok*10>=n*6&&v>score){score=v;best=x;}
        }
        return best;
    }
    bool ambiguous,readable;
    Reading Inside(int a,int b,int y){
        ambiguous=false;readable=false;observedSign=0;
        x0=a+K(3.6);y0=y-K(compact?20:27);
        int width=b-K(3.6)-x0+1,height=K(compact?17:23);
        if(y0<0||width<16||width>640||height>rows.Length||y0+height>sh)return null;
        if(width>columns.Length){columns=new int[width];profile=new int[width];}
        Array.Clear(intensity,0,intensity.Length);
        for(int j=0;j<height;j++)for(int i=0;i<width;i++)intensity[Math.Max(0,Value(i,j))]++;
        int count=0,high=0,low=-1;
        for(int i=0;i<intensity.Length;i++){
            count+=intensity[i];
            if(low<0&&count*3>=width*height)low=i;
            if(count*100>=width*height*95){high=i;break;}
        }
        if(high-low<46)return null;
        baseLevel=low;span=high-low;readable=true;
        if(compact)return CompactDigits(width,height);
        int? answer=null;
        observedSign=0;splitPass=false;
        for(int pass=0;pass<3;pass++){
            threshold=low+span*(pass==0?56:pass==1?66:46)/100;
            int? found=Decode(width,height);
            if(observedSign==2){ambiguous=true;return null;}
            if(!found.HasValue)continue;
            if(answer.HasValue&&answer!=found){ambiguous=true;return null;}
            answer=found;
        }
        if(!answer.HasValue&&scale<1.06){
            for(int i=0;i<2;i++){
                threshold=low+span*(i==0?61:51)/100;
                int? found=Decode(width,height);
                if(observedSign==2||answer.HasValue&&found.HasValue&&answer!=found){ambiguous=true;return null;}
                if(found.HasValue)answer=found;
            }
        }
        if(!answer.HasValue&&scale<=.88&&observedSign!=0){
            int votes=0;
            for(int pass=0;pass<3;pass++){
                threshold=low+span*(pass==0?71:pass==1?76:81)/100;
                int? found=Decode(width,height);
                if(observedSign==2||answer.HasValue&&found.HasValue&&answer!=found){ambiguous=true;return null;}
                if(found.HasValue){answer=found;votes++;}
            }
            if(votes<2)answer=null;
        }
        if(!answer.HasValue&&scale<=.88&&observedSign!=0){
            int votes=0;splitPass=true;
            for(int pass=0;pass<4;pass++){
                threshold=low+span*(pass==0?56:pass==1?66:pass==2?61:51)/100;
                int? found=Decode(width,height);
                if(observedSign==2||answer.HasValue&&found.HasValue&&answer!=found){ambiguous=true;return null;}
                if(found.HasValue){answer=found;votes++;}
            }
            if(votes<2)answer=null;
        }
        if(answer.HasValue){PanelFound=true;return new Reading{rp=answer.Value};}
        return null;
    }

    static readonly int[] compactCuts={56,66,46,61,51,69};
    Reading CompactDigits(int width,int height){
        int? answer=null;
        observedSign=0;
        for(int phase=0;phase<2;phase++){
            int votes=0;
            splitPass=phase!=0;
            for(int i=0;i<compactCuts.Length;i++){
                threshold=baseLevel+span*compactCuts[i]/100;
                var v=Decode(width,height);
                if(observedSign==2||v.HasValue&&answer.HasValue&&v!=answer){ambiguous=true;return null;}
                if(v.HasValue){votes++;answer=v;}
                if(i>=2&&votes>=2){PanelFound=true;return new Reading{rp=answer.Value};}
            }
            if(observedSign==0)break;
        }
        return null;
    }

    // Compression can join two signed digits. Split only an impossibly
    // wide component at a deep valley with independent strokes on both sides.
    int Valley(int l,int r,int ht){
        if(r-l+1<=ht*(compact?1.2:1.14)||r-l+1>ht*(compact?2.34:2.04)||ht>13)return -1;
        int best=-1,cost=int.MaxValue;
        for(int x=l+Math.Max(2,Round(ht*.25));x<=r-Math.Max(2,Round(ht*.25));x++){
            if(x-l>ht*(compact?1.12:.98)||r-x>ht*(compact?1.12:.98)||columns[x]>ht*.38)continue;
            int left=Math.Max(profile[x-1],profile[x-2]);
            int right=Math.Max(profile[x+1],profile[x+2]);
            if(profile[x]*10>Math.Min(left,right)*7)continue;
            int c=profile[x]+columns[x]*span/2;
            if(c<cost){best=x;cost=c;}
        }
        return best;
    }
    bool splitPass;
    int observedSign;
    int? Decode(int w,int h){
        int top=-1,bottom=-1;
        for(int y=0;y<h;y++){
            int c=0;
            for(int x=0;x<w;x++)if(Value(x,y)>=threshold)c++;
            rows[y]=c;
            if(c>=K(5)){if(top<0)top=y;bottom=y;}
        }
        if(top<0||bottom-top<K(7)||bottom-top>K(19)||top<K(1)||bottom>h-1)return null;
        int ht=bottom-top+1,n=0;
        if(compact&&(ht<K(8)||ht>K(12)||bottom<h-K(7)))return null;
        for(int x=0;x<w;x++){
            int cnt=0,sum=0;
            for(int y=top;y<=bottom;y++){
                int px=Value(x,y);
                if(px>=threshold)cnt++;
                if(px>baseLevel)sum+=Math.Min(span,px-baseLevel);
            }
            columns[x]=cnt;profile[x]=sum;
        }
        for(int x=0;x<w;){
            if(columns[x]==0){x++;continue;}
            int l=x++;
            while(x<w&&columns[x]>0)x++;
            int r=x-1;
            if(r==l&&columns[l]==1&&ht>8)continue;
            if(n>=7)return null;
            // A thin minus may meet a 4 at the ink threshold.
            if(n==0&&r-l+1>=ht*.85&&columns[l]<=ht*.36){
                int cut=0,min=int.MaxValue;
                for(int i=l+Math.Max(2,Round(ht*.28));i<=Math.Min(l+Round(ht*.69),r-Round(ht*.40));i++){
                    if(columns[i]<=Math.Max(1,ht*.24)&&profile[i]<min){min=profile[i];cut=i;}
                }
                if(cut>0){hit[n]=l;end[n++]=cut-1;l=cut+1;}
            }
            hit[n]=l;end[n++]=r;
        }
#if PANEL_TEST
        if(Debug)Console.WriteLine("box {0} {1} {2} t={3} ht={4} n={5} pad={6}/{7}",x0,y0,w,threshold,ht,n,hit[0],n>0?w-1-end[n-1]:0);
#endif
        if(n<3||n>7||Math.Abs(hit[0]+end[n-1]+1-w)>ht*.68||hit[n-1]-end[n-2]>ht*.48+1)return null;
        int start=0,sign=1;
        if(n>=4){
            sign=ReadSign(hit[0],end[0],top,ht);
            if(sign==0)return null;
            if(observedSign!=0&&observedSign!=sign){observedSign=2;return null;}
            observedSign=sign;
            start=1;
        }
        if(hit[n-2]-end[n-3]<ht*.18||hit[n-2]-end[n-3]>ht*.90+1)return null;
        if(start!=0)PanelFound=true;
        if(splitPass&&start!=0&&n<7){
            for(int i=start;i<n-2;i++){
                int pos=Valley(hit[i],end[i],ht);
                if(pos<0)continue;
                for(int j=n;j>i;j--){hit[j]=hit[j-1];end[j]=end[j-1];}
                end[i]=pos-1;hit[i+1]=pos+1;n++;break;
            }
        }
        int result=0;
        for(int i=start;i<n;i++){
            int l=hit[i],r=end[i],width=r-l+1;
            if(width<ht*.16||width>ht*1.16||i>0&&i!=n-2&&l-end[i-1]>ht*.58+1)return null;
            int expected=i==n-2?10:i==n-1?11:-1;
            int v=Character(l,r,top,ht,expected);
            if(v<0)return null;
            if(i>=n-2)continue;
            if(v==0&&i==start&&n>start+3)return null;
            result=result*10+v;
        }
        if(start==0&&result!=0||result>2500)return null;
        if(compact&&start>0&&result==0)return null;
        if(compact){
            if(n-start>=6&&result>0&&hit[n-2]-hit[start]<ht*2.4)return null;
            for(int i=start+1;i<n-2;i++){
                if(end[i]-hit[i]+1>ht*.62||end[i-1]-hit[i-1]+1>ht*.62)continue;
                if(hit[i]-hit[i-1]<K(5.5)||hit[i]-end[i-1]>ht*.50+1)return null;
                // Two vertical walls of a broken zero have no upper serif.
                if(!OneStem(i-1,top,ht)||!OneStem(i,top,ht))return null;
            }
            int limit=baseLevel+span*41/100;
            int xx=hit[n-1],ww=end[n-1]-xx+1;
            for(int j=ht<=8?(int)(ht*.8):Round(ht*.82);j<Math.Min(h-top,ht+1);j++){
                for(int p=xx+Round(ww*.54);p<=Math.Min(w-1,end[n-1]+1);p++)
                    if(Value(p,top+j)>limit)return null;
            }
        }
        if(compact&&start==0&&(hit[0]<ht*.65||hit[1]-end[0]>ht*.85+1))return null;
        return sign*result;
    }
#if PANEL_TEST
    public bool Debug;
#endif
    bool OneStem(int i,int top,int h){
        int x=hit[i],w=end[i]+1-x;
        int upper=0,lower=0;
        for(int y=0;y<h;y++){
            int count=0;
            for(int j=x;j<x+w;j++)if(Value(j,top+y)>=threshold)count++;
            if(y<h*.34)upper=Math.Max(upper,count);
            if(y>=h*.52)lower=Math.Max(lower,count);
        }
        return upper>lower&&upper>=2;
    }
    int ReadSign(int l,int r,int top,int ht){
        int low=ht,high=-1,full=0;
        int w=r-l+1;
        if(w<.23*ht||w>.97*ht)return 0;
        for(int j=0;j<ht;j++){
            int c=0;
            for(int x=l;x<=r;x++)if(Value(x,top+j)>=threshold)c++;
            if(c>0){low=Math.Min(j,low);high=j;}
            if(c>=.75*w)full++;
        }
        double mid=(low+high+1)*.5/ht;
        if(full==0||mid<.30||mid>.75)return 0;
        int h=high-low+1;
        if(h<=ht*.33&&h<=Math.Max(2,w*.56)&&full>=h*.50){
            if(compact){
                int cut=baseLevel+span*32/100;
                for(int x=l+w/4;x<=r-w/4;x++){
                    int rise=0;
                    for(int j=0;j<ht;j++)if(Value(x,top+j)>=cut)rise++;
                    if(rise>Math.Max(2,ht*.42))return 0;
                }
            }
            return -1;
        }
        if(h<ht*.36||h<.57*w||h>1.65*w||h>ht*.84||full>h*.62)return 0;
        // The stem of a plus sign bisects its crossbar. Test the centre
        // of the whole stroke; one edge of a wide 4 can be near the middle.
        int stem=0,offset=0;
        for(int x=l;x<=r;x++)if(columns[x]>=h*.78){
            stem++;offset+=2*(x-l)+1-w;
        }
        return stem>0&&stem<=w*.58&&Math.Abs(offset)<=stem*Math.Max(1,w*.31)?1:0;
    }
    // The thinnest horizontal slice of the two outer strokes separates
    // open numerals from 8 even if the letter has been downsampled.
    double Edge(int l,int top,int w,int h,bool right){
        int y0=Round((right?.22:.55)*h),y1=Round((right?.44:.78)*h);
        double lowest=1,avg=0;
        int n=0,t=Math.Max(2,Round(w*.30));
        for(int y=y0;y<=y1;y++){
            double v=0;
            for(int x=0;x<t;x++){
                int raw=Value(l+(right?w-1-x:x),top+y);
                v+=Math.Min(1,Math.Max(0,(raw-baseLevel)/(double)span));
            }
            lowest=Math.Min(lowest,v/t);avg+=v/t;n++;
        }
        return (lowest+.02)/(avg/n+.02);
    }

    // Compare opposite halves of the same vertical stroke. On a downsampled
    // 9 the lower left gap can be brighter than half the surrounding text.
    // The opposite half is a local reference for both tint and stem width.
    double Arm(int left,int top,int w,int h,bool right,bool bottom){
        int y0=Round((bottom?.545:.21)*h),y1=Round((bottom?.776:.455)*h);
        int t=Math.Max(2,Round(w*.31)),lowest=span;
        for(int y=y0;y<=y1;y++){
            int peak=0;
            for(int x=0;x<t;x++){
                int ink=Value(left+(right?w-1-x:x),top+y)-baseLevel;
                if(ink>peak)peak=ink;
            }
            lowest=Math.Min(lowest,peak);
        }
        return (lowest+1.0)/(span+1.0);
    }

    // Compare the ink mass, not just the brightest pixel. At 720p the
    // top-right gap in a 6 can be one pixel wide, yet a bright neighbouring
    // column can still make the peak as bright as the lower half.
    double Bridge(int l,int top,int w,int h,bool right){
        int n=Math.Max(2,Round(w*.34));
        int a=int.MaxValue,b=int.MaxValue;
        for(int y=Round(h*.18);y<=Round(h*.81);y++){
            int ink=0;
            for(int x=0;x<n;x++)
                ink+=Math.Max(0,Value(l+(right?w-1-x:x),top+y)-baseLevel);
            if(y<=Round(h*.43))a=Math.Min(a,ink);
            if(y>=Round(h*.55))b=Math.Min(b,ink);
        }
        return right?(a+1.0)/(b+1.0):(b+1.0)/(a+1.0);
    }

    // Compare the narrowest part of each outside stroke with the same
    // edge on the opposite side of the middle bar. Keep antialias coverage.
    double CompactWall(int x,int top,int w,int h,bool right){
        int n=Math.Max(2,Round(.26*w)),a=int.MaxValue,b=int.MaxValue;
        int edge=Math.Max(1,Round(h*.17)),mid=h/2;
        for(int i=edge;i<h-edge;i++){
            if(i==mid&&h%2==1)continue;
            int sum=0;
            for(int j=0;j<n;j++)sum+=Math.Max(0,Value(x+(right?w-1-j:j),top+i)-baseLevel);
            if(i<mid)a=Math.Min(a,sum);else b=Math.Min(b,sum);
        }
        return right?(a+1.0)/(b+1.0):(b+1.0)/(a+1.0);
    }
    int Character(int l,int r,int top,int ht,int expected){
        int w=r-l+1,high=-1,low=ht,total=0;
        for(int i=l;i<=r;i++){
            total+=columns[i];
            for(int j=0;j<ht;j++)if(Value(i,top+j)>=threshold){high=Math.Max(high,j);low=Math.Min(low,j);}
        }
        if(high-low+1<ht*.77||total<ht*w*.24||total>ht*w*.89&&w>ht*.46)return -1;
        if(w<=ht*(compact?.62:.49)){
            int full=0;
            for(int x=l;x<=r;x++)if(columns[x]>=ht*.78)full++;
            return expected<0&&full>0&&total>=ht*w*.26?1:-1;
        }
        if(w<ht*.49||w>ht*(compact?1.14:1.09))return -1;
        // Project to a common grid with area weights. Normalising an antialiased
        // mask here is cheaper than invoking full Windows OCR a second time.
        Array.Clear(mask,0,mask.Length);
        int dh=high-low+1;
        double factor=1.0/(w*dh);
        for(int j=0;j<dh;j++){
            int y1=j*GY,y2=y1+GY;
            for(int i=0;i<w;i++){
                int level=Value(l+i,top+low+j);
                double amount=(level-baseLevel)/(double)span;
                amount=Math.Max(0,Math.Min(1,(amount-.16)*1.50))*factor;
                if(amount<=0)continue;
                int x1=i*GX,x2=x1+GX;
                for(int yy=y1/dh;yy*dh<y2;yy++){
                    int dy=Math.Min(y2,(yy+1)*dh)-Math.Max(y1,yy*dh);
                    for(int xx=x1/w;xx*w<x2;xx++){
                        int dx=Math.Min(x2,(xx+1)*w)-Math.Max(x1,xx*w);
                        mask[yy*GX+xx]+=amount*dx*dy;
                    }
                }
            }
        }
        double best=1000,next=1000;
        double a=Edge(l,top+low,w,dh,true),b=Edge(l,top+low,w,dh,false);
        int open=a<.55&&b<.58?5:a<.68&&b>.79?6:b<.71&&a>.74?9:a>=.85&&b>=.87?8:-1;
        double ratioA=1,ratioB=1;
        bool balanced=false;
        if(expected<0){
            double rt=Arm(l,top+low,w,dh,true,false),lt=Arm(l,top+low,w,dh,false,false);
            double rb=Arm(l,top+low,w,dh,true,true),lb=Arm(l,top+low,w,dh,false,true);
            if(lt>.50&&rb>.50){
                ratioA=rt/rb;ratioB=lb/lt;
                if(ratioA<.33&&ratioB<.72)open=5;
                else if(ratioA<.81&&ratioB>.92&&b>.84)open=6;
                else if(ratioB<.81&&ratioA>.92)open=9;
                else if(ratioA>.94&&ratioB>.94&&a>.67&&b>(dh<=10?.89:.67)){open=8;balanced=true;}
            }
        }else{
            // Only R carries a leg into the lower right of the unit label.
            int leg=0;
            for(int y=Round(dh*.8);y<dh;y++)
                for(int x=Round(w*.54);x<w;x++)
                    leg=Math.Max(leg,Value(l+x,top+low+y)-baseLevel);
            if(compact&&expected==11&&leg>span*.52)return -1;
            if(plane!=null&&expected==10){
                int mass=0;
                for(int y=Round(dh*.81);y<dh;y++)
                    for(int x=Round(w*.55);x<w;x++)
                        if(Value(l+x,top+low+y)>baseLevel+span*.58)mass++;
                if(leg<span*.61||mass<2)return -1;
            }
            if(expected==11&&leg>span*.60||expected==10&&leg<span*.38)return -1;
        }
        if(expected<0&&dh<=13){
            // A closed upper bowl needs a left stem. In a compressed 3
            // the diagonal can otherwise masquerade as the top of a 9.
            if(open==9&&mask[3*GX]+mask[3*GX+1]+mask[4*GX]+mask[4*GX+1]<.90)open=-1;
            if(a<.39&&b<.79&&Bridge(l,top+low,w,dh,false)<.64&&
               Bridge(l,top+low,w,dh,true)<.46)open=5;
        }
        int result=-1;
        for(int v=expected<0?0:10;v<(expected<0?10:12);v++){
            if(v==1)continue;
            double cost=0;
            var tpl=Glyphs[v];
            for(int p=0;p<mask.Length;p++){
                double delta=mask[p]-tpl[p];cost+=delta*delta;
            }
            // Inner crossbar and the breaks in 6/9 distinguish them from an 8.
            if(v==6||v==8||v==9||v==0){
                double upper=0,lower=0,middle=0,break6=2,break9=2;
                for(int q=0;q<3;q++){
                    break6=Math.Min(break6,mask[(2+q)*GX+6]+mask[(2+q)*GX+7]);
                    break9=Math.Min(break9,mask[(7+q)*GX]+mask[(7+q)*GX+1]);
                    upper+=mask[(3+q)*GX+6]+mask[(3+q)*GX+7];
                    lower+=mask[(7+q)*GX]+mask[(7+q)*GX+1];
                    middle+=mask[5*GX+q+2]+mask[6*GX+q+2];
                }
                if(v==6||v==9)cost+=(v==6?break6:break9)*5-3.8;
                if(v==8&&Math.Min(break6,break9)<.65)cost+=5;
                cost+=.8*((v==6?upper:6-upper)+(v==9?lower:6-lower)+(v==0?middle:6-middle)-5.0);
            }
            if(v==5||v==6||v==8||v==9){
                if(open>=0)cost+=(open==v?-4.5:8);
                if(v==8&&open==-1)cost+=2;
            }
            if(cost<best){next=best;best=cost;result=v;}
            else if(cost<next)next=cost;
        }
#if PANEL_TEST
        if(Debug)Console.WriteLine("char x={0} w={1} v={2} err={3:F1} gap={4:F1}",l,w,result,best,next-best);
#endif
        // At low resolution the middle stroke of an 8 can split its
        // brightness over two adjacent rows. A zero must be hollow here.
        if(result==0&&expected<0&&w>=4){
            int centreA=l+(w-1)/2,centreB=l+w/2;
            int floor=baseLevel+span*36/100;
            for(int row=dh*34/100;row<=dh*62/100;row++){
                int yy=top+low+row;
                if(Value(centreA,yy)>floor&&Value(centreB,yy)>floor)return -1;
            }
        }
        if(compact&&expected<0){
            var overrideValue=CheckShortShape(l,top+low,w,dh,result,best,a,b);
            if(overrideValue.HasValue)return overrideValue.Value;
        }
        if(expected<0&&(result==6||result==8||result==9)){
            if(open<0&&next-best<(dh<=9?3.6:dh>=12&&dh<14&&result==8?4.0:6)||best>13&&next-best<4)return -1;
            if(result==8){
                bool safe=ratioA>=.83&&ratioB>=.86&&(dh>10||a>=.82&&b>=.86)&&
                    (balanced||(dh<12?a>=.85&&b>=(dh<=10&&best>8.5?.94:.90):a>=.74&&b>=.82));
                if(!safe){
                    if(dh>11||best>15||next-best<4||ratioA<.91||ratioB<.91||a<.54||b<.54)return -1;
                    double right=Bridge(l,top+low,w,dh,true),left=Bridge(l,top+low,w,dh,false);
                    if(right<.95||left<.95||right>1.06||left>1.06)return -1;
                }
            }
            if(result==9&&mask[3*GX]+mask[3*GX+1]+mask[4*GX]+mask[4*GX+1]<.72)return -1;
            if(result==6&&best>12&&a>.46&&ratioB<.96&&Bridge(l,top+low,w,dh,false)<.90)return -1;
            if(dh<=10&&result==6&&(b<.86||a>.56&&best>12||ratioA>.90&&a>.42))return -1;
        }
        // A full baseline is incompatible with a 7, even at low resolution.
        if(compact&&expected<0&&result==7){
            int highest=0;
            for(int p=l;p<=r;p++)highest=Math.Max(highest,columns[p]);
            if(highest>=ht*.86||w<=ht*.65||dh<=8&&best>11)return -1;
            int foot=0;
            for(int row=8;row<GY;row++)for(int col=6;col<GX;col++)if(mask[row*GX+col]>.53)foot++;
            if(foot>=4&&best>9)return -1;
            int lowInk=0;
            for(int p=4;p<GX;p++)if(mask[11*GX+p]>.32||mask[10*GX+p]>.37)lowInk++;
            if(lowInk>=3&&best>10)return -1;
        }
        if(expected<0&&result==7){
            int foot=0;
            for(int x=0;x<w;x++)if(Value(l+x,top+high)>=threshold)foot++;
            if(foot>=w*.66&&(!compact||best>9||next-best<7))return -1;
        }
        if(expected<0&&result==5&&open!=5&&dh<=11){
            if(open>=0||next-best<1.9||a>=.24||b>=.77||Bridge(l,top+low,w,dh,true)>.20||
               Bridge(l,top+low,w,dh,false)>.82)return -1;
        }
        if(expected>=0){
            // At a height of 8-11 pixels, the R/P leg occupies just
            // one or two columns. It was checked on the source pixels above.
            // Accept a near tie only with three independently solid walls
            // and intact top and middle bars.
            if(dh<=11&&best<29&&(expected==result||next-best<1.4)&&
               Arm(l,top+low,w,dh,true,false)>.56&&Arm(l,top+low,w,dh,false,false)>.61&&
               Arm(l,top+low,w,dh,false,true)>.61){
                double lid=0,bar=0;
                for(int x=1;x<GX-1;x++){
                    lid+=Math.Max(mask[x],mask[GX+x]);
                    bar+=Math.Max(mask[6*GX+x],Math.Max(mask[7*GX+x],mask[8*GX+x]));
                }
                if(lid>=3.6&&bar>=3.4)return expected;
            }
            if(result!=expected)return -1;
            if(best<24&&next-best>=.7)return result;
            // A 6 pixel R may be nearly tied with P after resampling. In
            // addition to the leg, look for both walls of an intact bowl.
            if(dh<=11&&best<26&&Arm(l,top+low,w,dh,true,false)>.53&&
               Arm(l,top+low,w,dh,false,false)>.53&&Arm(l,top+low,w,dh,false,true)>.53)return result;
            return -1;
        }
        return best<=(result==4&&next-best>8?29:21)&&next-best>=(result==3?1.05:1.25)?result:-1;
    }

    // A missing stroke on a short band can merge the alternatives 1/4,
    // 5/6 or 6/8/9. Reject contradictions. A null response keeps the normal
    // classifier in charge. Only an enclosed, hollow digit can restore zero.
    int? CheckShortShape(int l,int glyphTop,int w,int dh,int result,double best,double a,double b){
        if(result==4){
            // A thick one can acquire a short spur next to a minus.
            // A four also needs a bar reaching across the lower half.
            double cross=0;
            for(int y=6;y<=9;y++){
                double ink=0;
                for(int x=0;x<6;x++)ink+=mask[y*GX+x];
                cross=Math.Max(cross,ink);
            }
            if(cross<3.45)return -1;
            double topLeft=mask[GX*2]+mask[GX*3]+mask[GX*2+1]+mask[GX*3+1];
            if(CompactWall(l,glyphTop,w,dh,true)<.74||topLeft>2.6||mask[10*GX]+mask[10*GX+1]+mask[11*GX]+mask[11*GX+1]>1.52)return -1;
        }
        if(result==3&&CompactWall(l,glyphTop,w,dh,true)<.75&&
           mask[2*GX]+mask[2*GX+1]+mask[3*GX]+mask[3*GX+1]>1.46)return -1;
        if((result==0||result==5||result==6||result==8||result==9)){
            double right=CompactWall(l,glyphTop,w,dh,true),left=CompactWall(l,glyphTop,w,dh,false);
            if(plane!=null){
                // Interpolation can close a narrow gap. Require both sides
                // of an eight and a clear opening on a six or nine.
                if(result==6&&(left<.91||right>.81||right<.28))return -1;
                if(result==9&&(left>.74||right<.90))return -1;
            }
            if(result==0||result==8){
                // An open middle cannot be an eight. A zero must also have
                // closed sides and bright top and bottom strokes.
                double bar=0,lid=0,floor=0;
                for(int x=3;x<=4;x++){
                    for(int y=4;y<=7;y++)bar=Math.Max(bar,mask[y*GX+x]);
                    lid+=Math.Max(mask[x],mask[x+GX]);
                    floor+=Math.Max(mask[10*GX+x],mask[11*GX+x]);
                }
                if(bar<.32&&lid>=1.3&&floor>=1.3&&best<16&&right>.86&&left>.86&&right<1.16&&left<1.16&&w>=dh*.68)return 0;
                if(result==0||bar<.64)return -1;
                if(plane!=null&&(right<.986||left<.986||right>1.036||left>1.036||a<.97||b<.97))return -1;
            }
            if(dh<=8){
                if(result==5&&(right>.40||left>.71))return -1;
                if(result==6&&(right>.76||left<.93||dh<=7&&right>.42))return -1;
                if(result==8&&(right<.985||left<.985||right>1.015||left>1.015||dh<=7||b<.98))return -1;
                if(result==9&&(right<.93||left>.76||dh<=7&&left>.51))return -1;
            }else{
                if(result==5&&(right>.51||left>.86))return -1;
                if(result==6&&(right>.90||left<.87||left>1.22||right<.40&&left<.95))return -1;
                if(result==8&&(right<.95||left<.95||right>1.13||left>1.13||dh<=9&&b<.97))return -1;
                if(result==9&&(right<.86||right>1.19||left>.87))return -1;
            }
        }
        return null;
    }
}
