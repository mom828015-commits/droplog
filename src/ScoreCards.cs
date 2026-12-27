using System;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Collections.Generic;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;

// Only entered when the score screen has been recognised. Work in the already
// captured luminance buffer. Never read a process, log raw text or save a crop.
sealed partial class FrameProbe {
    static readonly Regex Summary=new Regex(@"MATCHSUMMARY|比赛总结|比賽總結|比赛摘要|比賽摘要|战局结算|赛后总结|战绩总结|比賽結算");
    static readonly Regex EarnedTitle=new Regex(@"RANKEDP[O0][I1L]NTSEA(?:RN|M)ED|MATCHRPEARNED|(?:获得|獲得|得到|赢得|贏得).{0,3}(?:排位|排名)(?:积分|積分|点数|點數|分數|分数|RP)");
    // A stretched or downscaled heading is only a request to re-read the
    // centre panel. This hint is never sufficient to accept an RP result.
    static readonly Regex RankHint=new Regex(@"(?:[贏赢获獲]得的[^|]{1,5}(?:点数|點數|积分|積分))|(?:RANKED.*EXPERIENCE|EXPERIENCE.*RANKED)");
    static readonly Regex NotNet=new Regex(@"^(?:XP(?:EARNED|TOTAL)|BONUSXP|LPEARNED|经验值|經驗值|ENTRYCOST|COSTOFENTRY|COMBATRPTOTAL|PLACEMENTRPTOTAL|KILLRP|BONUSRP|POINTSEARNED|排名积分|入场费|入場費|战斗积分|戰鬥積分|本场经验|通行证奖励)");
    static readonly Regex RankGroup=new Regex(@"RANKED|NEXTRANK|MATCHPLACEMENT|COSTOFENTRY|COMBATRP|BONUSRP|排位|排位賽|排名赛|排名賽|战斗积分|戰鬥積分|入场费|入場費|下个段位|下一段位|对局排名|比赛排名|比賽排名");
    internal static bool IsScoreCard(OcrResult result){
        string t=String.Join("|",result.Lines.Select(l=>l.Text.ToUpperInvariant().Replace(" ","")));
        return (Regex.IsMatch(t,@"分[报報]告")&&Regex.IsMatch(t,@"[+\-][^|]{1,5}RP")&&Regex.IsMatch(t,@"\d{4,7}RP"))||(Summary.IsMatch(t)&&(RankGroup.IsMatch(t)||t.Contains("COMBAT")&&t.Contains("PLACE")||HasSummaryTabs(t)))||((t.Contains("得分报告")||t.Contains("得分報告"))&&(t.Contains("得分调整")||t.Contains("得分調整")))||EarnedTitle.IsMatch(t)||RankHint.IsMatch(t)
              ||(Regex.IsMatch(t,"RANKED|排位|排名赛|排名賽")&&Regex.IsMatch(t,"COSTOFENTRY|MATCHPLACEMENT|COMBATRP|排名积分|入场费|入場費|战斗RP|戰鬥RP|战斗积分|戰鬥積分|对局排名|對局排名"));
    }
    static bool HasSummaryTabs(string text){
        return text.Contains("PASSES")&&text.Contains("ACCOUNT")&&Regex.IsMatch(text,"E.{1,2}PERIENCE");
    }
    sealed class DigitRun {
        public int Left,Right,Top,Bottom;
        public int Width {get{return Right-Left+1;}}
        public int Height {get{return Bottom-Top+1;}}
    }
    List<DigitRun> Runs(int left,int right,int top,int bottom,int level){
        var parts=new List<DigitRun>();DigitRun r=null;
        for(int x=left;x<=right;x++){
            int hi=top-1,lo=bottom+1;
            for(int y=top;y<=bottom;y++)if(pixels[width*y+x]>=level){lo=Math.Min(lo,y);hi=y;}
            if(lo>hi){r=null;continue;}
            if(r==null){
                r=new DigitRun{Left=x,Top=lo,Bottom=hi};parts.Add(r);
            }
            r.Right=x;r.Top=Math.Min(lo,r.Top);r.Bottom=Math.Max(hi,r.Bottom);
        }
        return parts;
    }
    // A small minus sometimes touches the crossbar of a 4 after resampling.
    // Only split off a flat, solid, rectangular prefix from a wide run.
    void SeparateMinus(List<DigitRun> parts,int top,int bottom,int level){
        if(parts.Count==0||parts.Count>4)return;
        var first=parts[0];int h=bottom-top+1;
        if(first.Width<h*1.02||first.Height!=h)return;
        int a=bottom+1,b=top-1,x=first.Left;
        for(int y=top;y<=bottom;y++)if(pixels[width*y+x]>=level){a=Math.Min(a,y);b=y;}
        if(b<a||b-a+1>h*.24||a<top+.28*h||b>top+.75*h)return;
        for(;x<first.Right;x++){
            bool flat=true;
            for(int y=top;y<=bottom;y++){
                if((pixels[width*y+x]>=level)!=(y>=a&&y<=b)){flat=false;break;}
            }
            if(!flat)break;
        }
        if(x-first.Left<h*.30||first.Right-x<h*.36)return;
        var sign=new DigitRun{Left=first.Left,Right=x-1,Top=a,Bottom=b};
        if(Sign(sign,top,h,level)!=-1)return;
        first.Left=x;parts.Insert(0,sign);
    }
    bool HollowZero(DigitRun glyph,int level){
        // On some Windows language packs "0 RP" is reported as "O RP".
        // Require a single oval with side strokes and closed top and bottom.
        int w=glyph.Width,h=glyph.Height;
        if(w<h*.38||w>h*.95||h<11)return false;
        int mid=glyph.Left+w/2;
        bool top=false,bottom=false;
        for(int y=0;y<h;y++){
            int pos=(glyph.Top+y)*width;
            bool filled=pixels[pos+mid]>=level;
            if(y<h*.24&&filled)top=true;
            if(y>h*.73&&filled)bottom=true;
            if(y<h*.30||y>h*.68)continue;
            if(filled)return false;
            int a=0,b=0;
            for(int x=glyph.Left;x<mid;x++)if(pixels[pos+x]>=level)a++;
            for(int x=mid+1;x<=glyph.Right;x++)if(pixels[pos+x]>=level)b++;
            if(a==0||b==0||Math.Abs(a-b)>Math.Max(2,w*.22))return false;
        }
        return top&&bottom;
    }
    // A round bullet can have both a long central row and a long central
    // column. A plus must also have narrow arms and empty corners.
    bool CrossStroke(DigitRun r,int level){
        int area=r.Width*r.Height,ink=0,corners=0,cornerInk=0;
        for(int y=r.Top;y<=r.Bottom;y++){
            int row=width*y;
            bool edge=Math.Min(y-r.Top,r.Bottom-y)<r.Height*.22;
            for(int x=r.Left;x<=r.Right;x++){
                bool outside=edge&&Math.Min(x-r.Left,r.Right-x)<r.Width*.22;
                if(outside)corners++;
                if(pixels[row+x]<level)continue;
                ink++;
                if(outside)cornerInk++;
            }
        }
        if(ink>=area*.70||cornerInk>corners*.18)return false;
        // A small round bullet can look like a cross after thresholding.
        // A real plus has narrow arms even a fifth of the way in.
        int insetX=Math.Max(1,(r.Width-1)/5),insetY=Math.Max(1,(r.Height-1)/5);
        int slim=0;
        foreach(int y in new[]{r.Top+insetY,r.Bottom-insetY}){
            int n=0;
            for(int x=r.Left;x<=r.Right;x++)if(pixels[width*y+x]>=level)n++;
            if(n>=1&&n<=r.Width*.56)slim++;
        }
        foreach(int x in new[]{r.Left+insetX,r.Right-insetX}){
            int n=0;
            for(int y=r.Top;y<=r.Bottom;y++)if(pixels[width*y+x]>=level)n++;
            if(n>=1&&n<=r.Height*.56)slim++;
        }
        return slim>=3;
    }
    int Sign(DigitRun r,int top,int h,int level,double aspect=1){
        double mid=((r.Top+r.Bottom)*.5-top)/h;
        if(mid<.30||mid>.72||r.Width<.20*h||r.Width>.86*h*aspect||r.Height>.86*h)return 0;
        int horizontal=0,vertical=0;
        for(int y=r.Top;y<=r.Bottom;y++){
            int n=0;for(int x=r.Left;x<=r.Right;x++)if(pixels[width*y+x]>=level)n++;
            if(n>=.77*r.Width)horizontal++;
        }
        for(int x=r.Left;x<=r.Right;x++){
            int n=0;for(int y=r.Top;y<=r.Bottom;y++)if(pixels[width*y+x]>=level)n++;
            if(n>=.77*r.Height)vertical++;
        }
        if(horizontal<1)return 0;
        if(r.Height<=h*.24&&r.Width>=r.Height*1.70*aspect&&vertical>=r.Width*.6&&horizontal>=r.Height*.60)return -1;
        if(r.Height>=.42*h&&r.Height>r.Width*.58/aspect&&vertical>=1&&horizontal<=.62*r.Height&&vertical<=.74*r.Width&&CrossStroke(r,level))return 1;
        return 0;
    }
    internal int TruncatedTotal = -1;
    internal bool RestoredCaption;
    bool primaryRead;
    // A context label can survive while small digits do not. Require a physical
    // sign, a run of full-height glyphs, and matching independent OCR scales.
    internal async Task<int?> RankZoom(OcrEngine engine,OcrResult read){
        TruncatedTotal=-1;primaryRead=false;RestoredCaption=false;
        if(pixels==null||width<400||height<250||unavailable)return null;
        int left=(int)(width*.437),right=(int)(width*.548),start=(int)(height*.172),end=(int)(height*.304);
        var caption=read.Lines.FirstOrDefault(l=>l.Words.Count>0&&Regex.IsMatch(l.Text.Replace(" ",""),"^得分(调整|調整)$"));
        bool fromLine=false;
        var compact=String.Join("|",read.Lines.Select(l=>l.Text.ToUpperInvariant().Replace(" ","")));
        if(caption==null&&Regex.IsMatch(compact,"分[报報]告")&&Regex.IsMatch(compact,@"\d{4,7}RP")){
            var options=read.Lines.Where(l=>l.Words.Count>0&&Regex.IsMatch(l.Text.ToUpperInvariant().Replace(" ",""),@"^[+\-].{1,5}RP$")&&l.Words.Max(w=>w.BoundingRect.Height)>=height*.018).ToArray();
            if(options.Length==1){caption=options[0];fromLine=true;}
        }
        bool old=caption!=null;
        double aspect=old?Math.Max(1.0,width/(double)height/1.70):1.0;
        bool zeroCandidate=!old&&Summary.IsMatch(compact)&&Regex.IsMatch(compact,@"RANKED|排位赛|排位賽")&&
            Regex.Matches(compact,@"\dRP").Count>=2&&Regex.IsMatch(compact,@"击杀|擊殺|KILLS|COMBAT|战斗|戰鬥|PLACEMENT|对局排|對局排")&&
            read.Lines.Any(l=>l.Text.Trim()=="0"&&l.Words.Count==1&&l.Words[0].BoundingRect.Y<height*.26&&
                l.Words[0].BoundingRect.X>width*.437&&l.Words[0].BoundingRect.X<width*.47);
        // Match Summary also includes XP and reward cards. Reject a signed
        // number over any non-net caption, including a disconnected entry cost.
        if(!old&&read.Lines.Any(l=>l.Words.Count>0&&l.Words[0].BoundingRect.Y>height*.165&&
            l.Words[0].BoundingRect.Y<height*.34&&l.Words[0].BoundingRect.X>width*.32&&
            l.Words[0].BoundingRect.X<width*.60&&NotNet.IsMatch(l.Text.Replace(" ","").ToUpperInvariant())))return null;
        bool named=EarnedTitle.IsMatch(compact);
        if(!old&&!named&&RankHint.IsMatch(compact)&&RankBreakdownLayout()){
            // Recheck just the rank box at its 16:9 proportions. A fuzzy text
            // match or a familiar layout alone must not confirm a number.
            RestoredCaption=await ReadTier(engine,false,844,432)||await ReadTier(engine,false,634,324);
            if(RestoredCaption){named=true;aspect=Math.Min(1.4,Math.Max(1,width*9.0/(height*16.0)));}
        }
        bool placement=Regex.IsMatch(compact,"(?:M|N)ATCHPLACE|对局排|對局排|比赛排|比賽排");
        bool combat=Regex.IsMatch(compact,"COMBAT|BONUSRP|战斗积分|戰鬥積分|击杀|擊殺|KIL[L1I]S");
        bool components=placement&&(combat||Summary.IsMatch(compact)&&compact.Contains("PASSES")&&RankBreakdownLayout());
        bool tabs=HasSummaryTabs(compact);
        bool ambiguous=!old&&!named&&!components&&!zeroCandidate;
        if(!old&&!named&&Regex.IsMatch(compact,"XPEARNED|BONUSXP|LPEARNED|挑战|挑戰|通行证等级|MATCHMAKING|DAILYCHA|RANKPROGRESS"))return null;
        if(old){
            var label=caption.Words;
            int x=(int)label.Max(v=>v.BoundingRect.X+v.BoundingRect.Width);
            int y=(int)label.Max(v=>v.BoundingRect.Y+v.BoundingRect.Height);
            int unit=(int)label.Max(v=>v.BoundingRect.Height);
            if(unit<8||unit>.05*height||y>height*.85)return null;
            if(fromLine){
                y=(int)label.Min(v=>v.BoundingRect.Y)-Math.Max(2,unit/4);
                unit=Math.Max(8,unit/2);
            }
            left=Math.Max(1,x-(int)(19*unit*aspect));right=Math.Min(width-2,x+unit);
            start=Math.Max(1,y-2);end=Math.Min(height-3,y+5*unit);
        }
        foreach(int level in new[]{176,210,147,239}){
            int top=-1;
            for(int y=start;y<=end;y++){
                int bright=0;
                for(int x=left;x<=right;x++)if(pixels[width*y+x]>=level)bright++;
                if(bright>0){if(top<0)top=y;continue;}
                if(top<0)continue;
                int lo=top,hi=y-1,h=y-top;top=-1;
                if(h<Math.Max(8,height*.012)||h>height*(old ? .065 : .049)||lo<=start)continue;
                var parts=Runs(left,right,lo,hi,level);
                // An unsigned zero is only accepted when the OCR zero and
                // the sole closed oval occupy the total, not the bar below.
                if(zeroCandidate&&parts.Count==1&&parts[0].Left>left&&parts[0].Left<width*.47&&
                   lo>height*.19&&hi<height*.268&&h>=height*.016&&HollowZero(parts[0],level)&&
                   read.Lines.Any(l=>l.Text.Trim()=="0"&&l.Words.Count==1&&
                        Math.Abs(l.Words[0].BoundingRect.X-parts[0].Left)<h*.21&&Math.Abs(l.Words[0].BoundingRect.Y-lo)<h*.21))return 0;
                SeparateMinus(parts,lo,hi,level);
                if(old){
                    if(parts.Count<4||parts.Count>7||parts.Last().Right<right-2*h||parts.Last().Right==right)continue;
                    parts.RemoveRange(parts.Count-2,2);
                }
                if(parts.Count<2||parts.Count>5)continue;
                var first=parts[0];int sign=Sign(first,lo,h,level,aspect);
                if(sign==0||first.Left<=left||!old&&first.Left>width*.49)continue;
                var glyphs=parts.Skip(1).ToArray();
                if(glyphs.Any(p=>p.Height<h*.77||p.Width>h*1.05*aspect||p.Width<h*.12)||parts.Last().Right==right)continue;
                if(glyphs.Where((p,i)=>p.Left-parts[i].Right>1+h*.46).Any())continue;
                var value=await ReadNumber(engine,glyphs,lo,h,level);
                if(value.HasValue&&(!ambiguous||await ConfirmTier(engine,tabs||placement))){
                    // A short OCR line may span more full-height glyphs than
                    // it contains. Disqualify that exact box only if its signed
                    // text is a strict prefix AND a separately guided pass
                    // confirms the entire value. All other conflicts stand.
                    string whole=(sign<0?"-":"+")+value.Value.ToString();
                    int index=0;
                    foreach(var line in read.Lines.Where(l=>l.Words.Count>0)){
                        var raw=line.Text.Replace(" ","").ToUpperInvariant();
                        var label=Regex.Match(raw,@"^([+\-]\d{1,3})(?:RP)?$");
                        if(primaryRead&&label.Success&&whole.Length==label.Groups[1].Value.Length+1&&whole.StartsWith(label.Groups[1].Value,StringComparison.Ordinal)){
                            double x1=line.Words.Min(v=>v.BoundingRect.X),x2=line.Words.Max(v=>v.BoundingRect.X+v.BoundingRect.Width);
                            double y1=line.Words.Min(v=>v.BoundingRect.Y),y2=line.Words.Max(v=>v.BoundingRect.Y+v.BoundingRect.Height);
                            if(Math.Abs(x1-first.Left)<h*.4&&x2>=glyphs.Last().Right-h*.18&&Math.Abs(y1-lo)<h*.33&&Math.Abs(y2-hi)<h*.33&&
                               value==await ReadNumber(engine,glyphs,lo,h,level,true,true)){
                                TruncatedTotal=index;
                            }
                        }
                        index++;
                    }
                    return sign*value.Value;
                }
                return null;
            }
        }
        return null;
    }
    // On small or compressed captures the title of the RP card may disappear
    // while its three breakdown bars, two badges and progress scale survive.
    // This supplements a *named* match placement column, never a bare score.
    bool RankBreakdownLayout(){
        for(int column=0;column<3;column++){
            int hits=0;
            for(int j=0;j<16;j++){
                int x=(int)(width*(.150+column/3.0+.006*j));
                int band=pixels[width*(int)(height*.549)+x];
                if(band>pixels[width*(int)(height*.516)+x]+20&&
                   band>pixels[width*(int)(height*.582)+x]+20)hits++;
            }
            if(hits<12)return false;
        }
        // Light detail on both sides of the central progress scale.
        for(int side=0;side<2;side++){
            int detail=0;
            for(int y=0;y<12;y++)for(int x=0;x<12;x++){
                int pos=(int)((.251+y*.005)*height)*width+(int)((.383+side*.205+x*.003)*width);
                if(pixels[pos]>115)detail++;
            }
            if(detail<9||detail>125)return false;
        }
        for(int row=0;row<5;row++){
            int bar=0,mid=(int)((.282+row*.006)*height);
            for(int j=0;j<20;j++){
                int x=(int)(width*(.457+.005*j));
                if(pixels[width*mid+x]>pixels[width*(int)(.321*height)+x]+10)bar++;
            }
            if(bar>=14)return true;
        }
        return false;
    }
    // The non-ranked tabs share the same masthead. If no ranked heading
    // survives at full size, require an independent local read of a rank label.
    async Task<bool> ConfirmTier(OcrEngine engine,bool allowHeader){
        return await ReadTier(engine,allowHeader,800,520)||await ReadTier(engine,allowHeader,880,616);
    }
    async Task<bool> ReadTier(OcrEngine engine,bool allowHeader,int sw,int sh){
        var sheet=new byte[sw*sh];
        for(int y=0;y<sh;y++){
            double a=height*(.121+.30*y/sh);int py=(int)a;a-=py;
            for(int x=0;x<sw;x++){
                double b=width*(.335+.33*x/sw);int px=(int)b;b-=px;
                int i=py*width+px;
                double v=(pixels[i]*(1-b)+pixels[i+1]*b)*(1-a)+(pixels[i+width]*(1-b)+pixels[i+width+1]*b)*a;
                sheet[y*sw+x]=(byte)v;
            }
        }
        using(var page=new SoftwareBitmap(BitmapPixelFormat.Gray8,sw,sh)){
            var bind=typeof(System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
            page.CopyFromBuffer((Windows.Storage.Streams.IBuffer)bind.Invoke(null,new object[]{sheet}));
            var output=await Scanner.WaitFor<OcrResult>(engine.RecognizeAsync(page));
            string text=String.Join("|",output.Lines.Select(l=>l.Text.ToUpperInvariant().Replace(" ","")));
            return EarnedTitle.IsMatch(text)||Regex.IsMatch(text,@"(?:^|\|)(?:获得位积分|獲得位積分)(?:$|\|)")||
                   (allowHeader&&!output.Lines.Any(l=>NotNet.IsMatch(l.Text.Replace(" ","").ToUpperInvariant()))&&Regex.IsMatch(text,@"(?:^|\|)RANKE[D0O](?:$|\|)|NEXTRANK|排位|段位"));
        }
    }
    // A compact scoreboard may put the signed total on an otherwise empty
    // line immediately below a unique net-RP caption. The full OCR result
    // can drop the entire short line. Recover from pixels only when the label,
    // nearby blank space, leading sign, digit run and repeated reads agree.
    static readonly Regex SplitCaption=new Regex(@"^(?:净RP|淨RP|凈RP|[氵冫][争爭]RP|[总總](?:[计計]|讠十|言十)RP|本局RP|NETRP|TOTALRP|RPCHANGE|RPNETCHANGE|MATCHRP|TOTALRPCHANGE|NETRPEARNED|MATCHRPTOTAL|RPNETGAIN|本局[净淨]RP|RP[变變][化動]|本局排位[积積]分|本局[积積]分[变變]化)$");
    internal static OcrLine FindTotalCaption(OcrResult result){
        if(result.Lines.Count<3)return null;
        OcrLine caption=null;bool board=false;
        foreach(var l in result.Lines){
            if(l.Words.Count==0)continue;
            string s=l.Text.ToUpperInvariant().Replace(" ","").TrimEnd(':','：').TrimStart('，',',','。','·','•');
            if(SplitCaption.IsMatch(s)||UncertainNet(s)){
                if(caption!=null)return null;
                caption=l;
            }
            if(s.Contains("SQUADPLACED")||s.Contains("小队排")||s.Contains("小隊排")||s.Contains("KILLS/ASSISTS")||
               s.Contains("击杀/助攻")||s.Contains("擊殺/助攻")||s.Contains("MATCHSUMMARY")||s.Contains("比赛总结")||s.Contains("比賽總結"))board=true;
        }
        return board?caption:null;
    }
    // A pale or midtone scoreboard can contain no pixels below the black
    // cutoff (e.g. white type over teal). Only balance this small, labelled
    // score crop when a flat background and one ink polarity dominate.
    // This is contrast correction only: all sign and OCR checks still apply.
    bool BalanceMidtones(double minimum){
        var bins=new int[16];
        for(int i=0;i<pixels.Length;i+=3)bins[pixels[i]>>4]++;
        int peak=0;
        for(int j=1;j<16;j++)if(bins[j]>bins[peak])peak=j;
        if(peak<5||peak>10)return false;
        int center=peak*16+8,background=0,sum=0;
        for(int i=0;i<pixels.Length;i+=3){
            int v=pixels[i];
            if(Math.Abs(v-center)>16)continue;
            sum+=v;background++;
        }
        if(background*5<pixels.Length)return false;
        int gray=sum/background,up=0,down=0;
        foreach(byte v in pixels){
            if(v>=gray+76)up++;
            else if(v<=gray-76)down++;
        }
        if(Math.Max(up,down)<Math.Max(8,minimum)||Math.Min(up,down)*12>Math.Max(up,down))return false;
        bool invert=down>up;
        int span=invert?gray:255-gray;
        for(int i=0;i<pixels.Length;i++){
            int delta=invert?gray-pixels[i]:pixels[i]-gray;
            pixels[i]=(byte)(delta<=0?0:delta*255/span);
        }
        return true;
    }
    // A lone RP or a damaged Chinese caption is only a reason to check
    // the printed label. Require two separate summary cues, a single RP
    // line, and a level screenshot. Never accept its text as an alias.
    internal static OcrLine DamagedCaption(OcrResult result){
        if(Math.Abs(result.TextAngle??0)>2||result.Lines.Count<3)return null;
        bool header=false,placement=false;
        OcrLine found=null;
        foreach(var line in result.Lines){
            string s=line.Text.ToUpperInvariant().Replace(" ","").TrimEnd(':','：');
            if(Summary.IsMatch(s))header=true;
            if(s.Contains("SQUADPLACED")||Regex.IsMatch(s,@"^S[A-Z]{3}DPLACED#[0-9]{1,2}$")||
               s.Contains("小队排名")||s.Contains("小隊排名"))placement=true;
            if(!s.Contains("RP"))continue;
            if(found!=null||line.Words.Count==0||
               !Regex.IsMatch(s,@"^(?:RP|泮RP|(?:灬|[，,·、。～~]{1,2}[\u4e00-\u9fff]?[，,·、。～~]{0,2})(?:计|讠十)RP)$"))return null;
            found=line;
        }
        return header&&placement?found:null;
    }
    // Compare the original strokes just left of the RP suffix. Reject
    // partial boxes, another prefix, busy backgrounds and near matches.
    bool CaptionPixels(OcrLine caption,ref double x,ref double y,ref double unit){
        var rp=caption.Words.Last();
        if(!String.Equals(rp.Text,"RP",StringComparison.OrdinalIgnoreCase))return false;
        var box=rp.BoundingRect;
        double em=box.Height;
        if(em<11||em>102||box.Width<1.15*em||box.Width>2.45*em)return false;
        bool pair=caption.Text.Contains("计")||caption.Text.Contains("讠");
        int x1=(int)(box.X-em*(pair?3.7:2.5)),x2=(int)(box.X-em*.14);
        int y1=(int)(box.Y-em*.55),y2=(int)(box.Y+em*1.52);
        if(x1<2||y1<2||x2>=width-2||y2>=height-2)return false;
        int w=x2-x1,h=y2-y1,low=255,high=0;
        var data=new byte[w*h];
        for(int j=0;j<h;j++)for(int i=0;i<w;i++){
            byte v=pixels[(j+y1)*width+i+x1];
            data[j*w+i]=v;low=Math.Min(low,v);high=Math.Max(high,v);
        }
        if(high-low<104)return false;
        int cut=(low+high)/2;
        bool reverse=data[0]>cut;
        int left=w,right=-1,top=h,bottom=-1,n=0;
        for(int j=0;j<h;j++)for(int i=0;i<w;i++){
            int k=j*w+i;
            bool ink=reverse?data[k]<cut:data[k]>cut;
            if(reverse)data[k]=(byte)(255-data[k]);
            if(!ink)continue;
            left=Math.Min(left,i);right=Math.Max(right,i);top=Math.Min(top,j);bottom=Math.Max(bottom,j);n++;
        }
        int gh=bottom-top+1,gw=right-left+1;
        if(left<.32*em||top<1||bottom>=h-1||right>=w-1||gh<em*.90||gh>em*1.51||
           gw<(pair?1.68:.78)*gh||gw>(pair?2.34:1.18)*gh||n<gw*gh*.17||n>gw*gh*.64)return false;
        var mask=NetInk.Mask(data,w,h);
        if(mask==null||!NetInk.Broken(mask,pair))return false;
        x=x1+left;y=y1+top;unit=gh;
        return true;
    }
    internal async Task<int?> ReadBelow(OcrEngine engine,OcrLine caption,OcrResult result,bool damaged=false){
        if(pixels==null||unavailable)return null;
        var words=caption.Words;
        double x=words.Min(w=>w.BoundingRect.X),y=words.Min(w=>w.BoundingRect.Y);
        double edge=words.Max(w=>w.BoundingRect.X+w.BoundingRect.Width),unit=words.Max(w=>w.BoundingRect.Height);
        if(damaged&&!CaptionPixels(caption,ref x,ref y,ref unit))return null;
        if(unit<11||unit>145||edge-x<unit*1.8||edge-x>unit*13)return null;
        int sx=(int)(x-.60*unit),sy=(int)(y+unit*.99);
        int sw=(int)Math.Ceiling(Math.Max(6.1*unit,edge-x+1.5*unit)),sh=Math.Min(height-sy,(int)Math.Ceiling(3*unit));
        if(sx<0||sy<0||sx+sw>=width||sh<1.3*unit)return null;
        string fragment=null;
        foreach(var l in result.Lines){
            if(l==caption||l.Words.Count==0)continue;
            var box=l.Words[0].BoundingRect;
            if(box.X>edge-.2*unit&&box.X<edge+4*unit&&Math.Abs(box.Y-y)<unit*.62)return null;
            if(box.X>=x-unit&&box.X<x+4*unit&&box.Y>y+.6*unit&&box.Y<y+3.3*unit){
                string s=l.Text.Replace(" ","");
                if(Regex.IsMatch(s,@"[a-zA-Z/%]")||s.Length>5)return null;
                if(Regex.IsMatch(s,@"^[+\-]\d{1,4}$")){
                    if(fragment!=null||!damaged&&!Scanner.Clipped(l,this))return null;
                    fragment=s;
                }
            }
        }
        // Only copy this small crop. Keep the original frame intact for
        // edge checks and future still-frame suppression.
        var crop=new FrameProbe{width=sw,height=sh,pixels=new byte[sw*sh]};
        int bright=0,dark=0;
        for(int j=0;j<sh;j++){
            int offset=(sy+j)*width+sx;
            Array.Copy(pixels,offset,crop.pixels,j*sw,sw);
            for(int i=0;i<sw;i+=3){
                int tone=pixels[offset+i];
                if(tone>165)bright++;else if(tone<90)dark++;
            }
        }
        bool balanced=(bright+dark)*6<sw*sh&&crop.BalanceMidtones(unit*unit*.08);
        if(!balanced&&bright>dark){
            for(int i=0;i<crop.pixels.Length;i++)crop.pixels[i]=(byte)(255-crop.pixels[i]);
        }
        int? number=await crop.TotalGlyphs(engine,unit,(x+edge)*.5-sx,damaged&&fragment==null);
        if(fragment!=null&&number.HasValue){
            int value=number.Value;
            if(value==0||(value<0)!=(fragment[0]=='-'))return null;
            var digits=Math.Abs(value).ToString();
            if(damaged)return digits==fragment.Substring(1)?number:null;
            if(digits.Length<=fragment.Length-1)return null;
            int j=1;
            foreach(char c in digits)if(j<fragment.Length&&c==fragment[j])j++;
            if(j!=fragment.Length)return null;
        }
        return number;
    }
    async Task<int?> TotalGlyphs(OcrEngine engine,double unit,double labelCenter,bool requireShape){
        foreach(int level in new[]{165,210,124}){
            int top=-1;
            for(int y=0;y<height;y++){
                int lit=0;
                for(int x=0;x<width;x++)if(pixels[width*y+x]>=level)lit++;
                if(lit>0){if(top<0)top=y;continue;}
                if(top<0)continue;
                int lo=top,hi=y-1,h=y-top;top=-1;
                if(h<unit*.38&&lo<unit*.25)continue;
                if(lo<Math.Max(3,unit*.17)||lo>unit*1.86||h<unit*.59||h>unit*1.29||hi>=height-3)break;
                var parts=Runs(0,width-1,lo,hi,level);
                SeparateMinus(parts,lo,hi,level);
                if(parts.Count<2||parts.Count>5)break;
                int sign=Sign(parts[0],lo,h,level);
                bool leftAligned=parts[0].Left>=unit*.36&&parts[0].Left<=unit*1.45;
                bool centered=Math.Abs((parts[0].Left+parts.Last().Right)*.5-labelCenter)<unit*.42;
                if(sign==0||(!leftAligned&&!centered)||parts[0].Left<3||parts.Last().Right>width-4)break;
                var nums=parts.Skip(1).ToArray();
                if(nums.Any(p=>p.Height<h*.79||p.Width>h*1.03||p.Width<h*.13)||
                   nums.Where((p,i)=>p.Left-parts[i].Right>1+h*.48).Any())break;
                int? value=await ReadNumber(engine,nums,lo,h,level,split:true);
                if(requireShape&&(!value.HasValue||value.Value.ToString()!=ReadShapes(nums)))return null;
                return value.HasValue?(int?)(sign*value.Value):null;
            }
        }
        return null;
    }


    static class OcrGuides {
        internal const int Width=144;
        internal static readonly int[] Height={44,56,49,57};
        internal static readonly byte[][] Label=Height.Select(h=>Draw(h,"RP")).ToArray();
        internal static readonly byte[][] Tail=Height.Select(h=>Draw(h,"67")).ToArray();
        static byte[] Draw(int h,string suffix){
            var values=new byte[Width*100];
            using(var b=new System.Drawing.Bitmap(Width,100))
            using(var g=System.Drawing.Graphics.FromImage(b))
            using(var font=new System.Drawing.Font("Arial",h*1.38f,System.Drawing.FontStyle.Bold,System.Drawing.GraphicsUnit.Pixel))
            using(var format=new System.Drawing.StringFormat(System.Drawing.StringFormat.GenericTypographic)){
                g.Clear(System.Drawing.Color.FromArgb(34,34,34));
                g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                format.LineAlignment=System.Drawing.StringAlignment.Center;
                g.DrawString(suffix,font,System.Drawing.Brushes.White,new System.Drawing.PointF(0,49),format);
                for(int y=0;y<100;y++)for(int x=0;x<Width;x++)values[y*Width+x]=b.GetPixel(x,y).R;
            }
            return values;
        }
    }
    async Task<int?> ReadNumber(OcrEngine engine,DigitRun[] digits,int top,int h,int level,bool retry=false,bool corroborate=false,string shape=null,bool split=false){
        const int step=100,sw=452,sh=step*4;
        var sheet=new byte[sw*sh];
        int left=digits.First().Left,span=digits.Last().Right-left+1;
        // Keep the kerning and fringe. The guide nudges the OCR language
        // model toward short numbers. On an unreadable pass, try a numeric
        // suffix instead of an alphabetic one. The exact guide must be
        // returned and stripped; the digit count must match the source.
        for(int row=0;row<4;row++){
            var guide=retry?OcrGuides.Tail[row]:OcrGuides.Label[row];
            int dh=OcrGuides.Height[row],x0=22,y0=row*step+(step-dh)/2;
            double stretch=retry&&width<height*1.53?1.30:1;
            if(span>digits.Length*h*1.18)stretch=digits.Length*h*.91/span;
            double sy=(double)h/dh,sx=sy/(stretch*(row>=2?1.18:1.0));
            int dw=(int)Math.Round(span/sx),margin=(int)Math.Round(dh*.10),after=x0+dw+margin;
            if(after+OcrGuides.Width>=sw)return null;
            for(int z=row*step*sw;z<(row+1)*step*sw;z++)sheet[z]=34;
            for(int y=0;y<step;y++){
                int pos=(row*step+y)*sw;
                Array.Copy(guide,y*OcrGuides.Width,sheet,pos+after,OcrGuides.Width);
                double fy=top+(row*step+y-y0+.5)*sy-.5;
                if(fy<top-1.5||fy>top+h+.5)continue;
                int a=(int)fy;fy-=a;
                for(int x=-margin+1;x<dw+margin;x++){
                    double fx=left+(x+.5)*sx-.5;
                    if(fx<left-1.25||fx>=left+span+.35)continue;
                    int b=(int)fx;fx-=b;
                    int i=a*width+b;
                    double v=(pixels[i]*(1-fx)+pixels[i+1]*fx)*(1-fy)+(pixels[i+width]*(1-fx)+pixels[i+width+1]*fx)*fy;
                    if(retry&&row%2==1)v=Math.Max(0,Math.Min(255,(v-140)*2+130));
                    sheet[pos+x0+x]=(byte)v;
                }
            }
        }
        using(var page=new SoftwareBitmap(BitmapPixelFormat.Gray8,sw,sh)){
            var bind=typeof(System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
            page.CopyFromBuffer((Windows.Storage.Streams.IBuffer)bind.Invoke(null,new object[]{sheet}));
            var output=await Scanner.WaitFor<OcrResult>(engine.RecognizeAsync(page));
            var readings=new List<int>();
            bool checkedShape=false;
            foreach(var group in output.Lines.SelectMany(l=>l.Words).GroupBy(w=>(int)((w.BoundingRect.Y+w.BoundingRect.Height/2)/step))){
                string number=String.Concat(group.OrderBy(w=>w.BoundingRect.X).Select(w=>w.Text.Trim()));
                int value;
                if(!number.EndsWith(retry?"67":"RP",StringComparison.OrdinalIgnoreCase))continue;
                number=number.Substring(0,number.Length-2);
                // Ask for an independent digit match only on a damaged
                // split result. The sign and all numeric characters must agree.
                if(split&&!checkedShape&&number.Length==digits.Length&&number.Contains("厶")){
                    checkedShape=true;shape=ReadShapes(digits);
                }
                if(shape!=null&&number.Length==shape.Length&&(!split||number.Contains("厶"))){
                    // Resolve a non-numeric glyph only if its original pixels
                    // independently match that digit. Never remap a numeral.
                    var chars=number.ToCharArray();
                    for(int p=0;p<chars.Length;p++){
                        if(chars[p]=='厶'&&shape[p]=='4')chars[p]='4';
                        if((chars[p]=='I'||chars[p]=='l')&&shape[p]=='1')chars[p]='1';
                    }
                    number=new string(chars);
                    if(split&&number!=shape)continue;
                }
                if(digits.Length==1&&(number=="O"||number=="o")&&HollowZero(digits[0],level))number="0";
                if(number.Length==digits.Length&&Regex.IsMatch(number,"^[0-9]+$")&&Int32.TryParse(number,out value)&&value<=2500&&(value.ToString()==number))readings.Add(value);
            }
            if(readings.Distinct().Count()>1)return null;
            if(readings.Count>=2||corroborate&&readings.Count==1){
                if(!retry)primaryRead=true;
                return readings[0];
            }
            if(!retry){
                int? nested=await ReadNumber(engine,digits,top,h,level,true);
                if(readings.Count==0||nested==readings[0])return nested;
            }
        }
        return null;
    }
}

// A compressed RP line can read "8 RP" after losing the sign and a leading
// digit. Treat the token only as a suffix. Verify a labelled total, a complete
// stroke and the digits on the original pixels. Never propagate a suffix alone.
sealed partial class FrameProbe {
    internal sealed class PartialTotal {
        internal OcrLine Title,Line;
        internal string Tail;
    }
    static readonly Regex RankedHead=new Regex(@"^(?:排名得分|排位得分|排位积分|排位赛战报|RANKEDSCORE|RANKEDSUMMARY|RANKEDPOINTS|比赛总结|比賽總結|MATCHSUMMARY|SQUADSUMMARY)$");
    internal static PartialTotal FindPartial(OcrResult result){
        if(result.Lines.Count<3||result.Lines.Count>55)return null;
        OcrLine title=null,line=null;
        bool ranked=false;
        foreach(var l in result.Lines){
            if(l.Words.Count==0)continue;
            string s=l.Text.ToUpperInvariant().Replace(" ","").TrimEnd(':','：');
            if(NotNet.IsMatch(s)||s.Contains("ENTRYCOST")||s.Contains("入场费")||s.Contains("入場費")||
                s.Contains("商店")||s.Contains("大厅")||s.Contains("通行证")||s.Contains("CHALLENGE")||s.Contains("STORE"))return null;
            if(RankedHead.IsMatch(s))ranked=true;
            if(SplitCaption.IsMatch(s)){
                if(title!=null)return null;
                title=l;
            }else if(s.EndsWith("RP",StringComparison.Ordinal)){
                if(line!=null||l.Words.Count!=2||!Regex.IsMatch(l.Words[0].Text,@"^[0-9]{1,3}$")||
                    !String.Equals(l.Words[1].Text,"RP",StringComparison.OrdinalIgnoreCase))return null;
                line=l;
            }
        }
        if(!ranked||title==null||line==null)return null;
        var q=line.Words[0].BoundingRect;
        var unit=line.Words[1].BoundingRect;
        double x=title.Words.Min(w=>w.BoundingRect.X),y=title.Words.Min(w=>w.BoundingRect.Y);
        double h=title.Words.Max(w=>w.BoundingRect.Height);
        if(h<12||h>145||q.Height<15||q.Height<.72*h||q.Height>1.6*h||q.X<x+.21*h||q.X>x+2.5*h||
            q.Y<y+1.1*h||q.Y>y+2.9*h||Math.Abs(q.Y-unit.Y)>.27*q.Height||Math.Abs(q.Height-unit.Height)>.29*q.Height||
            unit.X<q.X+q.Width+.12*q.Height||unit.X>q.X+q.Width+q.Height)return null;
        return new PartialTotal{Title=title,Line=line,Tail=line.Words[0].Text};
    }
    internal async Task<int?> ReadPartial(OcrEngine engine,PartialTotal pair,double angle){
        if(pixels==null||unavailable||Double.IsNaN(angle)||Math.Abs(angle)>10)return null;
        var digit=pair.Line.Words[0].BoundingRect;
        var label=pair.Title.Words.Min(word=>word.BoundingRect.X);
        double unit=digit.Height;
        int left=(int)(label-.40*unit),top=(int)(digit.Y-.25*unit);
        int w=(int)Math.Min(pair.Line.Words[1].BoundingRect.X-.10*unit,digit.X+digit.Width+.22*unit)-left;
        int h=(int)Math.Ceiling(unit*1.5);
        if(w<20||h<18||w>unit*6.4||w*h>197000)return null;
        var crop=new FrameProbe{width=w,height=h,pixels=new byte[w*h]};
        // Convert a small rectangle back to the source coordinates.
        double theta=angle*(Math.PI/180.0),sn=Math.Sin(theta),cs=Math.Cos(theta);
        int bright=0,dark=0;
        for(int y=0;y<h;y++){
            double xx=width*.5+(left-width*.5)*cs-(top+y-height*.5)*sn;
            double yy=height*.5+(left-width*.5)*sn+(top+y-height*.5)*cs;
            for(int x=0;x<w;x++,xx+=cs,yy+=sn){
                int a=(int)Math.Round(xx),b=(int)Math.Round(yy);
                if(a<0||b<0||a>=width||b>=height)return null;
                byte tone=pixels[b*width+a];crop.pixels[y*w+x]=tone;
                if(tone>166)bright++;else if(tone<89)dark++;
            }
        }
        if(Math.Min(bright,dark)<unit*unit*.09){
            if(!crop.BalanceMidtones(unit*unit*.09))return null;
        }else if(bright>dark)for(int i=0;i<w*h;i++)crop.pixels[i]=(byte)(255-crop.pixels[i]);
        return await crop.PartialGlyphs(engine,unit,label-left,digit.X-left,pair.Tail);
    }
    async Task<int?> PartialGlyphs(OcrEngine engine,double unit,double label,double x,string tail){
        const int level=158;
        var parts=Runs(0,width-1,0,height-1,level);
        if(parts.Count==0||parts.Count>5)return null;
        int top=parts.Min(p=>p.Top),bottom=parts.Max(p=>p.Bottom),h=bottom-top+1;
        if(h<.73*unit||h>1.18*unit||top<2||bottom>=height-2)return null;
        SeparateMinus(parts,top,bottom,level);
        if(parts.Count<2||parts.Count<tail.Length+1||parts.Count>tail.Length+2||parts.Count>5)return null;
        int sign=Sign(parts[0],top,h,level);
        if(sign==0||parts[0].Left<2||Math.Abs(parts[0].Left-label)>.32*h||parts.Last().Right>width-3)return null;
        var nums=parts.Skip(1).ToArray();
        if(Math.Abs(nums[nums.Length-tail.Length].Left-x)>.19*h||
            nums.Any(p=>p.Height<h*.82||p.Width>h*.94||p.Width<h*.14)||
            nums.Where((p,i)=>p.Left-parts[i].Right>1+h*.32).Any())return null;
        int? n=await ReadNumber(engine,nums,top,h,level);
        if(!n.HasValue||n.Value==0||!primaryRead||!n.Value.ToString().EndsWith(tail,StringComparison.Ordinal))return null;
        if(n!=await ReadNumber(engine,nums,top,h,level,true))return null;
        return sign*n.Value;
    }
}

// Some OCR engines return "+22 RP" for "+224 RP" with an apparently
// complete suffix. Check the pixels *between* the label and that suffix.
// Limit the work to one labelled result on a ranked screen. No frame copies
// for normal gameplay, no stored crops and no digit inferred from a symbol.
sealed partial class FrameProbe {
    internal sealed class PrintedTotal {
        internal OcrLine Title,Line;
        internal string Value;
        internal bool Clip;
    }
    internal static PrintedTotal FindPrinted(OcrResult result){
        if(result.Lines.Count<3||result.Lines.Count>55)return null;
        OcrLine title=null,line=null;
        string value=null;bool ranked=false;
        foreach(var l in result.Lines){
            if(l.Words.Count==0)continue;
            string s=l.Text.Normalize(System.Text.NormalizationForm.FormKC).ToUpperInvariant().Replace(" ","")
                .Replace('−','-').Replace('–','-').TrimEnd(':','：');
            if(NotNet.IsMatch(s)||s.StartsWith("ENTRY",StringComparison.Ordinal)||s.Contains("CHALLENGE")||
               s.Contains("通行证")||s.Contains("商店")||s.Contains("大厅")||s.Contains("STORE"))return null;
            if(RankedHead.IsMatch(s))ranked=true;
            if(SplitCaption.IsMatch(s)){
                if(title!=null)return null;
                title=l;
            }else if(s.EndsWith("RP",StringComparison.Ordinal)){
                if(line!=null||l.Words.Count<2||!String.Equals(l.Words.Last().Text,"RP",StringComparison.OrdinalIgnoreCase)||
                   !Regex.IsMatch(s,@"^[+\-一·•.、]?[0-9厶]{1,4}RP$"))return null;
                line=l;value=s.Substring(0,s.Length-2);
            }
        }
        if(title==null||line==null||!ranked)return null;
        var mark=line.Words.First().BoundingRect;
        var suffix=line.Words.Last().BoundingRect;
        double x=title.Words.Min(z=>z.BoundingRect.X),y=title.Words.Min(z=>z.BoundingRect.Y);
        double h=title.Words.Max(z=>z.BoundingRect.Height);
        if(h<11||h>158||suffix.Height<14||suffix.Height<.60*h||suffix.Height>2.4*h||
           suffix.Y<y+.90*h||suffix.Y>y+3.6*h||mark.X<x-.69*h||mark.X>x+2.8*h)return null;
        return new PrintedTotal{Title=title,Line=line,Value=value};
    }
    internal async Task<int?> ReadPrinted(OcrEngine engine,PrintedTotal pair,double angle,bool dash){
        if(pixels==null||unavailable||Double.IsNaN(angle)||Math.Abs(angle)>9)return null;
        var unit=pair.Line.Words.Last().BoundingRect;
        double label=pair.Title.Words.Min(z=>z.BoundingRect.X);
        double em=unit.Height;
        int left=(int)Math.Floor(Math.Min(label,pair.Line.Words.First().BoundingRect.X)-.37*em);
        int top=(int)Math.Floor(unit.Y-.28*em);
        int w=(int)Math.Floor(unit.X-em*.09)-left,h=(int)Math.Ceiling(em*1.58);
        if(w<16||w>6.3*em||h<18||w*h>200000)return null;
        var crop=new FrameProbe{width=w,height=h,pixels=new byte[w*h]};
        double theta=angle*(Math.PI/180.0),sn=Math.Sin(theta),cs=Math.Cos(theta);
        int bright=0,dark=0;
        for(int y=0;y<h;y++){
            double xx=width*.5+(left-width*.5)*cs-(top+y-height*.5)*sn;
            double yy=height*.5+(left-width*.5)*sn+(top+y-height*.5)*cs;
            for(int x=0;x<w;x++,xx+=cs,yy+=sn){
                int a=(int)Math.Round(xx),b=(int)Math.Round(yy);
                if(a<0||b<0||a>=width||b>=height)return null;
                byte v=pixels[b*width+a];crop.pixels[y*w+x]=v;
                if(v>165)bright++;else if(v<90)dark++;
            }
        }
        if(Math.Min(bright,dark)<em*em*.08){
            if(!crop.BalanceMidtones(em*em*.08))return null;
        }else if(bright>dark)for(int i=0;i<w*h;i++)crop.pixels[i]=(byte)(255-crop.pixels[i]);
        return await crop.CheckPrinted(engine,pair,label-left,em,dash);
    }
    async Task<int?> CheckPrinted(OcrEngine engine,PrintedTotal pair,double x,double em,bool dash){
        string original=pair.Value;
        bool marked=!Char.IsDigit(original[0])&&original[0]!='厶';
        string digits=marked?original.Substring(1):original;
        bool plain=digits.IndexOf('厶')<0;
        int known=original[0]=='+'?1:original[0]=='-'||dash?-1:0;
        foreach(int level in new[]{150,191,112}){
            var parts=Runs(0,width-1,0,height-1,level);
            if(parts.Count==0||parts.Count>5)continue;
            int top=parts.Min(p=>p.Top),bottom=parts.Max(p=>p.Bottom),h=bottom-top+1;
            if(h<.75*em||h>1.2*em||top<2||bottom>=height-2)continue;
            SeparateMinus(parts,top,bottom,level);
            if(parts[0].Left<2||Math.Abs(parts[0].Left-x)>.45*h||parts.Last().Right>width-3)continue;
            // A zero on its own must not have another digit or a dot in front.
            if(original=="0"&&parts.Count>1)pair.Clip=true;
            if(parts.Count<2||parts.Count>5)continue;
            int sign=Sign(parts[0],top,h,level);
            if(sign==0)continue;
            var nums=parts.Skip(1).ToArray();
            if(nums.Any(p=>p.Height<h*.78||p.Width>h*.97||p.Width<h*.13)||
               nums.Where((p,i)=>p.Left-parts[i].Right>1+h*.46).Any())continue;
            if(known!=0&&sign!=known){pair.Clip=true;return null;}
            // Punctuation may be a dash, never infer a positive from a bullet.
            if(sign>0&&known!=1&&(marked||parts[0].Height<h*.49||parts[0].Width<h*.44))return null;
            if(nums.Length>digits.Length)pair.Clip=true;
            // Matching, unambiguous text uses no additional OCR passes.
            if(nums.Length==digits.Length&&known!=0&&plain)return null;
            if(nums.Length<digits.Length||nums.Length>digits.Length+1)continue;
            int? n=await ReadNumber(engine,nums,top,h,level);
            if(!n.HasValue||n.Value==0||!primaryRead)return null;
            string full=n.Value.ToString();
            int j=0;
            for(int i=0;i<full.Length&&j<digits.Length;i++)
                if(full[i]==digits[j]||digits[j]=='厶')j++;
            if(j!=digits.Length||n!=await ReadNumber(engine,nums,top,h,level,true))return null;
            pair.Clip=true;
            return sign*n.Value;
        }
        return null;
    }
}



// For a net label and value on the same baseline, Windows OCR may return
// only the sign, the last digit, or a single token such as "+1厶1". Inspect
// the ink immediately after the label. Never fill digits from a previous RP.
sealed partial class FrameProbe {
    internal sealed class InlineTotal {
        internal OcrLine Line;
        internal string Label,Value;
        internal double X,Y,Em;
        internal bool Clip,Dash;
    }
    static readonly Regex InlineEnd=new Regex(@"^(?:[+\-一·•.、十]?[\d厶四]{1,4}|[+\-一·.、]|[\u3400-\u9fff][0-9]{1,3})$");
    internal static InlineTotal FindInline(OcrResult result){
        if(result.Lines.Count<2||result.Lines.Count>65)return null;
        InlineTotal pair=null;
        bool ranked=false;
        foreach(var l in result.Lines){
            if(l.Words.Count==0)continue;
            string s=l.Text.Normalize(System.Text.NormalizationForm.FormKC).ToUpperInvariant()
                .Replace(" ","").Replace('−','-').Replace('–','-').Replace(":","");
            if(NotNet.IsMatch(s)||s.Contains("CHALLENGE")||s.Contains("通行证")||s.Contains("商店")||
               s.Contains("大厅")||s.Contains("STORE")||s.Contains("SPECTAT")||s.Contains("观战"))return null;
            if(RankedHead.IsMatch(s)||Regex.IsMatch(s,@"^(?:小[队隊]排名|SQUADPLACED)#?\d{1,2}$"))ranked=true;
            if(!s.Contains("RP"))continue;
            if(pair!=null||s.EndsWith("RP",StringComparison.Ordinal))return null;
            string label="";
            for(int i=0;i<l.Words.Count-1;i++){
                var item=l.Words[i];label+=item.Text.ToUpperInvariant().Replace(" ","");
                if(label.Length>14)break;
                if(!SplitCaption.IsMatch(label)||!s.StartsWith(label,StringComparison.Ordinal))continue;
                string value=s.Substring(label.Length);
                var r=item.BoundingRect;
                if(!InlineEnd.IsMatch(value)||r.Height<12||r.Height>157)return null;
                pair=new InlineTotal{Line=l,Label=label,Value=value,X=r.X+r.Width,Y=r.Y,Em=r.Height};
                // A wide unexplained gap inside a signed number is itself
                // evidence of a missing character even if the crop fails.
                if(Regex.IsMatch(value,@"^[+\-]\d{1,4}$")){
                    for(int j=i+2;j<l.Words.Count;j++){
                        var a=l.Words[j-1].BoundingRect;
                        var b=l.Words[j].BoundingRect;
                        if(b.X-a.X-a.Width>r.Height*.52)pair.Clip=true;
                    }
                }
                break;
            }
            if(pair==null)return null;
        }
        return ranked?pair:null;
    }
    internal async Task<int?> ReadInline(OcrEngine engine,InlineTotal pair,double angle){
        if(pixels==null||unavailable||Double.IsNaN(angle)||Math.Abs(angle)>8)return null;
        double em=pair.Em;
        int left=(int)Math.Ceiling(pair.X+.04*em),top=(int)Math.Floor(pair.Y-.34*em);
        int w=Math.Min(width-left,(int)Math.Ceiling(em*6.5)),h=(int)Math.Ceiling(em*1.72);
        if(w<em*1.4||h<18||w*h>240000)return null;
        var crop=new FrameProbe{width=w,height=h,pixels=new byte[w*h]};
        double theta=angle*(Math.PI/180.0),sn=Math.Sin(theta),cs=Math.Cos(theta);
        int bright=0,dark=0;
        for(int y=0;y<h;y++){
            double xx=width*.5+(left-width*.5)*cs-(top+y-height*.5)*sn;
            double yy=height*.5+(left-width*.5)*sn+(top+y-height*.5)*cs;
            for(int x=0;x<w;x++,xx+=cs,yy+=sn){
                int a=(int)Math.Round(xx),b=(int)Math.Round(yy);
                if(a<0||b<0||a>=width||b>=height)return null;
                byte v=pixels[b*width+a];crop.pixels[y*w+x]=v;
                if(v>165)bright++;else if(v<139)dark++;
            }
        }
        if(Math.Min(bright,dark)<em*em*.09){
            if(!crop.BalanceMidtones(em*em*.09))return null;
        }else if(bright>dark)for(int i=0;i<w*h;i++)crop.pixels[i]=(byte)(255-crop.pixels[i]);
        return await crop.CheckInline(engine,pair);
    }
    async Task<int?> CheckInline(OcrEngine engine,InlineTotal pair){
        string raw=pair.Value;
        int known=raw[0]=='+'?1:raw[0]=='-'||pair.Dash?-1:0;
        string digits=Regex.Replace(raw,"[^0-9]","");
        bool complete=known!=0&&digits.Length+1==raw.Length;
        foreach(int level in new[]{159,202,116,232}){
            var parts=Runs(0,width-1,0,height-1,level);
            if(parts.Count<1||parts.Count>5)continue;
            int top=parts.Min(p=>p.Top),bottom=parts.Max(p=>p.Bottom),h=bottom-top+1;
            if(h<.73*pair.Em||h>1.28*pair.Em||top<2||bottom>=height-2)continue;
            SeparateMinus(parts,top,bottom,level);
            if(parts.Count<2||parts.Count>5||parts[0].Left<1||parts[0].Left>h*2.1||parts.Last().Right>width-3)continue;
            int sign=Sign(parts[0],top,h,level);
            if(sign==0)continue;
            var nums=parts.Skip(1).ToArray();
            if(nums.Any(p=>p.Height<h*.77||p.Width>h*.98||p.Width<h*.12)||
               nums.Where((p,i)=>p.Left-parts[i].Right>1+h*.48).Any())continue;
            if(sign!=known&&known!=0){pair.Clip=true;return null;}
            if(sign>0&&known==0&&(!Char.IsDigit(raw[0])&&raw[0]!='十'||parts[0].Height<h*.49||parts[0].Width<h*.45))return null;
            if(sign<0&&(parts[0].Width<h*.26||parts[0].Width<parts[0].Height*1.70||parts[0].Height>h*.24))continue;
            if(complete&&nums.Length==digits.Length&&!pair.Clip)return null;
            if(nums.Length>digits.Length)pair.Clip=true;
            if(nums.Length<digits.Length)continue;
            var shape=ReadShapes(nums);
            primaryRead=false;
            var n=await ReadNumber(engine,nums,top,h,level,false,false,shape);
            if(!n.HasValue||n.Value==0||!primaryRead&&shape==null)return null;
            if(known==0&&digits.Length==0&&shape==null)return null;
            string full=n.Value.ToString();
            int j=0;
            foreach(char c in full)if(j<digits.Length&&digits[j]==c)j++;
            if(j!=digits.Length||shape!=null&&shape!=full)return null;
            if(shape==null&&n!=await ReadNumber(engine,nums,top,h,level,true))return null;
            return sign*n;
        }
        return null;
    }
}

// Traditional Chinese Windows OCR can confuse the 淨 in a net RP label with
// 浮 or 澤. Do not accept either word as an alias. Confirm the printed glyph
// against local system fonts, and only under a separate match-summary cue.
sealed partial class FrameProbe {
    internal static bool UncertainNet(string s){return s=="浮RP"||s=="澤RP";}
    internal bool ConfirmNet(OcrLine line,double angle){
        if(unavailable||pixels==null||Math.Abs(angle)>2||line.Words.Count<2)return false;
        var box=line.Words[0].BoundingRect;
        if(box.Height<15||box.Height>120||box.Width<box.Height*.64||box.Width>box.Height*1.32)return false;
        int x=(int)box.X-2,y=(int)box.Y-2,w=(int)Math.Ceiling(box.Width)+4,h=(int)Math.Ceiling(box.Height)+4;
        if(x<0||y<0||x+w>=width||y+h>=height)return false;
        var sample=new byte[w*h];
        int edge=0,count=0;
        for(int j=0;j<h;j++)for(int i=0;i<w;i++){
            byte v=pixels[(y+j)*width+x+i];sample[j*w+i]=v;
            if(i==0||i==w-1||j==0||j==h-1){edge+=v;count++;}
        }
        if(edge>count*128)for(int i=0;i<sample.Length;i++)sample[i]=(byte)(255-sample[i]);
        var mask=NetInk.Mask(sample,w,h);
        return mask!=null&&NetInk.Matches(mask);
    }

    // Independent shape check for short numbers that disappear under OCR
    // (especially adjacent 4s). Rasterize once, locally, on the first such
    // miss. No network, bundled fonts, image files or per-frame allocation.
    static class DigitInk {
        static readonly List<float[]>[] shapes=Enumerable.Range(0,10).Select(i=>new List<float[]>()).ToArray();
        static DigitInk(){
            using(var bmp=new System.Drawing.Bitmap(42,50))
            using(var g=System.Drawing.Graphics.FromImage(bmp)){
                g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                foreach(string family in new[]{"Arial","Segoe UI","Microsoft YaHei UI","Bahnschrift"})
                foreach(var weight in new[]{System.Drawing.FontStyle.Regular,System.Drawing.FontStyle.Bold})
                using(var f=new System.Drawing.Font(family,31,weight,System.Drawing.GraphicsUnit.Pixel)){
                    for(int d=0;d<10;d++){
                        g.Clear(System.Drawing.Color.Black);
                        g.DrawString(d.ToString(),f,System.Drawing.Brushes.White,1,1);
                        var m=NetInk.FontMask(bmp,true);
                        if(m!=null)shapes[d].Add(m);
                    }
                }
            }
        }
        internal static int Match(byte[] tile,int w,int h){
            var m=NetInk.Mask(tile,w,h,true);
            if(m==null)return -1;
            double first=1,second=1;
            int best=-1;
            for(int d=0;d<10;d++){
                double cost=NetInk.Cost(m,shapes[d]);
                if(cost<first){second=first;first=cost;best=d;}
                else if(cost<second)second=cost;
            }
            return first<.056&&second>first+.018?best:-1;
        }
    }
    string ReadShapes(DigitRun[] nums){
        string result="";
        foreach(var n in nums){
            int w=n.Width+2,h=n.Height+2;
            if(n.Left<1||n.Top<1||n.Bottom>=height-1||n.Right>=width-1)return null;
            var tile=new byte[w*h];
            for(int y=0;y<h;y++)Array.Copy(pixels,(n.Top-1+y)*width+n.Left-1,tile,y*w,w);
            int d=DigitInk.Match(tile,w,h);
            if(d<0)return null;
            result+=d.ToString();
        }
        return result;
    }

    static class NetInk {
        const int N=13;
        static readonly List<float[]> net=new List<float[]>(),other=new List<float[]>();
        static NetInk(){
            using(var bmp=new System.Drawing.Bitmap(64,64))
            using(var g=System.Drawing.Graphics.FromImage(bmp)){
                g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                foreach(string family in new[]{"Microsoft YaHei UI","Microsoft JhengHei","SimHei"})
                foreach(var weight in new[]{System.Drawing.FontStyle.Regular,System.Drawing.FontStyle.Bold})
                using(var f=new System.Drawing.Font(family,42,weight,System.Drawing.GraphicsUnit.Pixel)){
                    foreach(char c in "淨浮澤"){
                        g.Clear(System.Drawing.Color.Black);
                        g.DrawString(c.ToString(),f,System.Drawing.Brushes.White,1,1);
                        var m=FontMask(bmp);
                        if(m!=null)(c=='淨'?net:other).Add(m);
                    }
                }
            }
        }
        internal static float[] Mask(byte[] data,int w,int h,bool digit=false){
            int min=data.Min(),max=data.Max();
            if(max-min<90)return null;
            int left=w,right=-1,top=h,bottom=-1;
            for(int y=0;y<h;y++)for(int x=0;x<w;x++)if(data[y*w+x]>(min+max)/2){
                left=Math.Min(x,left);right=Math.Max(x,right);top=Math.Min(y,top);bottom=Math.Max(y,bottom);
            }
            if(right-left<(digit?2:11)||bottom-top<11)return null;
            var a=new float[N*N];int cols=right-left+1,rows=bottom-top+1;
            for(int y=0;y<rows;y++)for(int x=0;x<cols;x++){
                int l=x*N,r=l+N,t=y*N,b=t+N;
                float v=(data[(top+y)*w+left+x]-min)/(float)((max-min)*cols*rows);
                for(int j=t/rows;j*rows<b;j++)for(int i=l/cols;i*cols<r;i++){
                    int dx=Math.Min(r,(i+1)*cols)-Math.Max(l,i*cols);
                    int dy=Math.Min(b,(j+1)*rows)-Math.Max(t,j*rows);
                    a[j*N+i]+=v*dx*dy;
                }
            }
            return a;
        }
        internal static double Cost(float[] a,List<float[]> guides){
            double best=1;
            foreach(var b in guides){
                double sum=0;
                for(int i=0;i<a.Length;i++){double d=a[i]-b[i];sum+=d*d;}
                best=Math.Min(best,sum/a.Length);
            }
            return best;
        }
        // Read these small, synthetic system-font samples in one copy.
        // No frame is retained. Avoid thousands of GetPixel calls on a miss.
        internal static float[] FontMask(System.Drawing.Bitmap bmp,bool digit=false){
            int w=bmp.Width,h=bmp.Height;
            var rect=new System.Drawing.Rectangle(0,0,w,h);
            var bits=bmp.LockBits(rect,System.Drawing.Imaging.ImageLockMode.ReadOnly,System.Drawing.Imaging.PixelFormat.Format32bppArgb);
            try{
                if(bits.Stride!=4*w)return null;
                var bgra=new byte[4*w*h];
                System.Runtime.InteropServices.Marshal.Copy(bits.Scan0,bgra,0,bgra.Length);
                var gray=new byte[w*h];
                for(int i=0;i<gray.Length;i++)gray[i]=bgra[i*4+2];
                return Mask(gray,w,h,digit);
            }finally{bmp.UnlockBits(bits);}
        }
        static class Labels {
            internal static readonly List<float[]> sum=new List<float[]>(),near=new List<float[]>(),extra=new List<float[]>();
            static Labels(){
                using(var bmp=new System.Drawing.Bitmap(94,48))
                using(var g=System.Drawing.Graphics.FromImage(bmp)){
                    g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                    foreach(string family in new[]{"Microsoft YaHei UI","Microsoft JhengHei","SimHei"})
                    foreach(var weight in new[]{System.Drawing.FontStyle.Regular,System.Drawing.FontStyle.Bold})
                    using(var f=new System.Drawing.Font(family,32,weight,System.Drawing.GraphicsUnit.Pixel)){
                        foreach(string word in new[]{"总计","共计","累计","合计","小计","击杀","预计","统计","估计","奖励","泮","消","准","减","洁","浮","分","净"}){
                            g.Clear(System.Drawing.Color.Black);
                            g.DrawString(word,f,System.Drawing.Brushes.White,1,1);
                            var m=FontMask(bmp);
                            if(m!=null)(word=="总计"?sum:word.Length==1?extra:near).Add(m);
                        }
                    }
                }
            }
        }
        internal static bool Broken(float[] a,bool pair){
            double score=Cost(a,pair?Labels.sum:net);
            double rival=pair?Cost(a,Labels.near):Math.Min(Cost(a,other),Cost(a,Labels.extra));
            return score<(pair ? .034 : .058)&&score+.009<rival;
        }
        internal static bool Matches(float[] a){
            double score=Cost(a,net);
            return score<.070&&score+.006<Cost(a,other);
        }
    }
}

// A second pass uses one small contact sheet, only on lineup/result screens.
// Its lines belong to the same sample and must never count as another frame.
sealed partial class FrameProbe {
    // OCR may omit an entire short label even though longer lines on the same
    // card survived. Inspect only clear, isolated gaps in one aligned column.
    internal object[] ExtraLabels;
    bool OpenBand(int cx,int range,int y,out int left,out int right){
        left=cx+range;right=cx-range;int hits=0;
        for(int x=cx-range,off=y*width+x;x<=cx+range;x++,off++){
            if(pixels[off]<168)continue;
            if(x<left)left=x;
            right=x;
            if(++hits>range*1.48)return false;
        }
        return hits>=2;
    }
    internal async Task TryVacantRows(OcrEngine engine,OcrResult source){
        if(!InspectLabels||unavailable||pixels==null||source.Lines.Count<5||source.Lines.Count>44||Math.Abs(source.TextAngle??0)>1.8)return;
        var rows=source.Lines.Where(l=>l.Words.Count>0).Select(l=>new {s=l.Text.ToUpperInvariant().Replace(" ",""),
            a=l.Words.Min(w=>w.BoundingRect.X),b=l.Words.Max(w=>w.BoundingRect.X+w.BoundingRect.Width),
            y=l.Words.Min(w=>w.BoundingRect.Y),h=l.Words.Max(w=>w.BoundingRect.Height)}).ToArray();
        if(!rows.Any(k=>BoardMark.IsMatch(k.s))||rows.Any(k=>LabelNoise.IsMatch(k.s)))return;
        var anchor=rows.FirstOrDefault(k=>Regex.IsMatch(k.s,@"^(?:DAMAGE|[造總总]?成?[伤傷]害|ASSISTS|助攻)\d"));
        if(anchor==null||anchor.h<10||anchor.h>56)return;
        int cx=(int)((anchor.a+anchor.b)*.5);
        if(rows.Count(k=>Math.Abs((k.a+k.b)*.5-cx)<anchor.h*3)<3)return;
        int half=(int)Math.Min(Math.Min(cx-2,width-cx-3),Math.Min(248,anchor.h*8.6));
        if(half<44)return;
        var placement=rows.FirstOrDefault(k=>Regex.IsMatch(k.s,@"^(?:小[队隊]排名|SQUADPLACED|SQUADPLACEMENT)[#＃]?\d{1,2}$")&&k.y<anchor.y-2*anchor.h);
        int from=(int)(anchor.y-17*anchor.h);
        if(placement!=null&&placement.h<=56&&anchor.y-placement.y<=anchor.h*32)
            from=Math.Min(from,(int)(placement.y-placement.h));
        var bands=new List<int[]>();
        int low=-1,left=width,right=-1,last=-1;
        for(int y=Math.Max(2,from);y<Math.Min(height-1,anchor.y+15*anchor.h)&&bands.Count<4;y++){
            int aa,bb;
            if(OpenBand(cx,half,y,out aa,out bb)){
                if(low<0)low=y;
                left=Math.Min(aa,left);right=Math.Max(bb,right);last=y;continue;
            }
            if(low<0||y-last<=1)continue;
            int h=last-low+1,len=right-left+1;
            if(h>=10&&h<=54&&len>=h*1.1&&len<h*12&&low>=3&&last<height-4&&
               left>cx-half+2&&right<cx+half-2&&(Math.Abs(left+right-2*cx)<h*2||
                 placement!=null&&Math.Abs(placement.y-low)<=Math.Max(placement.h,h)*.65&&Math.Abs(left+right-2*cx)<h*6)&&
               !rows.Any(k=>k.a<=right&&k.b>=left&&k.y+k.h>=low-1&&k.y<=last+1))
              bands.Add(new[]{left-2,low-2,len+4,h+4});
            low=-1;left=width;right=-1;last=-1;
        }
        if(bands.Count==0)return;
        int tw=512,th=68,heightOut=th*bands.Count;
        var data=new byte[tw*heightOut];
        for(int n=0;n<bands.Count;n++){
            int[] b=bands[n];int w=b[2],h=b[3];
            double scale=Math.Min(3.6,Math.Min(472.0/w,59.0/h));
            int sw=(int)(w*scale),sh=(int)(h*scale);
            for(int y=0;y<sh;y++)for(int x=0;x<sw;x++){
                int value=pixels[(b[1]+(int)(y/scale))*width+b[0]+(int)(x/scale)];
                data[(n*th+(th-sh)/2+y)*tw+(tw-sw)/2+x]=(byte)Math.Max(0,Math.Min(255,(value-98)*2));
            }
        }
        UsedLabels=true;
        using(var page=new SoftwareBitmap(BitmapPixelFormat.Gray8,tw,heightOut,BitmapAlphaMode.Ignore)){
            var bind=typeof(System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
            page.CopyFromBuffer((Windows.Storage.Streams.IBuffer)bind.Invoke(null,new object[]{data}));
            var result=await Scanner.WaitFor<OcrResult>(engine.RecognizeAsync(page));
            var add=new List<object>();
            for(int n=0;n<bands.Count;n++){
                var options=result.Lines.Where(l=>l.Words.Count>0&&l.Words.All(x=>x.BoundingRect.Y>n*th&&x.BoundingRect.Y+x.BoundingRect.Height<(n+1)*th)).ToArray();
                if(options.Length!=1||options[0].Text.Length>40||options[0].Text.Any(Char.IsDigit))continue;
                var b=bands[n];
                add.Add(new {x=b[0],right=b[0]+b[2],y=b[1],h=b[3],text=options[0].Text,orphan=true});
            }
            if(add.Count>0)ExtraLabels=add.ToArray();
        }
    }


    internal bool InspectLabels;
    internal bool UsedLabels;
    const int TileWidth=680,TileHeight=64;
    static readonly Regex BoardMark=new Regex(@"(?:MATCHSUMMARY|SQUAD(?:PLACED|SUMMARY)|YOUR(?:SQUAD|TEAM|RESULTS)|比赛(?:总结|摘要|结算)|比賽(?:總結|摘要|結算)|战局结算|小[隊队]排名|你的小[隊队]|[選选][擇择]你的[传傳]奇|SELECTYOURLEGEND|[战戰][绩績][总總][结結]|RANKEDPOINTSEARNED)");
    static readonly Regex CheckHeading=new Regex(@"^(?:[净淨凈]RP|[总總][计計]RP|本局RP|NETRP|TOTALRP|MATCHRP|RPCHANGE|RPNETCHANGE|TOTALRPCHANGE|RPG[AI]+NED|[传傳]奇|亻专[丁奇]|夕卜卡|英雄|LEGEND|模式|[游遊][戏戲]模式|PLAYLIST|MODE)");
    static readonly Regex LabelNoise=new Regex(@"(?:SPECTAT|旁[观觀]|[观觀][战戰]|挑战|挑戰|训练场|靶场|射擊場|FIRINGRANGE|MATCHMAKING|RETURNTOGAME|CHALLENGES|商店|STORE|[通戰]行[证證]|生涯)");
    static readonly Regex ClearNumber=new Regex(@"(?:[+\-−]\d{1,4}|0)(?:RP)?$");
    internal async Task<Dictionary<OcrLine,string>> InspectSmallLabels(OcrEngine engine,OcrResult source) {
        if(!InspectLabels||unavailable||pixels==null||Math.Abs(source.TextAngle??0)>4||source.Lines.Count<2||source.Lines.Count>90)return null;
        var fields=source.Lines.Where(l=>l.Words.Count!=0).Select(l=>new {line=l,s=l.Text.ToUpperInvariant().Replace(" ","").Trim('：',':'),
           a=l.Words.Min(w=>w.BoundingRect.X),b=l.Words.Max(w=>w.BoundingRect.X+w.BoundingRect.Width),
           c=l.Words.Min(w=>w.BoundingRect.Y),d=l.Words.Max(w=>w.BoundingRect.Y+w.BoundingRect.Height)}).ToArray();
        if(!fields.Any(k=>BoardMark.IsMatch(k.s))||fields.Any(k=>LabelNoise.IsMatch(k.s)))return null;
        var shortlist=fields.Where(k=>k.d-k.c>=7&&k.d-k.c<=36&&k.b-k.a>11&&k.s.Length<33&&
            !BoardMark.IsMatch(k.s)&&
           (CheckHeading.IsMatch(k.s)&&(!ClearNumber.IsMatch(k.s)||k.d-k.c<=22)||
            k.d-k.c<=23&&k.s.Length>=2&&k.s.Length<=15&&!k.s.Any(Char.IsDigit)))
          .OrderByDescending(k=>CheckHeading.IsMatch(k.s)).ThenBy(k=>k.d-k.c).Take(7).ToArray();
        if(shortlist.Length==0)return null;

        var damaged=shortlist.FirstOrDefault(k=>k.s.StartsWith("亻专",StringComparison.Ordinal)&&k.s.Length<=14);
        int variants=damaged==null?0:7;
        if(damaged!=null)shortlist=Enumerable.Repeat(damaged,variants).Concat(shortlist.Where(k=>k!=damaged)).Take(11).ToArray();
        int tw=TileWidth,th=TileHeight,h=shortlist.Length*th;
        var sheet=new byte[tw*h];
        var valid=new bool[shortlist.Length];
        int targets=0;
        for(int n=0;n<shortlist.Length;n++){
            var k=shortlist[n];double em=k.d-k.c;
            int x1=(int)Math.Floor(k.a-em*.21),x2=(int)Math.Ceiling(k.b+em*.21),y1=(int)Math.Floor(k.c-em*.21),y2=(int)Math.Ceiling(k.d+em*.21);
            if(x1<1||y1<1||x2>=width||y2>=height||x2-x1>650)continue;
            double scale=Math.Min(3.25,Math.Min((th-8.0)/(y2-y1),(tw-28.0)/(x2-x1)));
            if(scale<1.06)continue;
            int low=255,high=0;
            for(int y=y1;y<y2;y++)for(int x=x1;x<x2;x++){int z=pixels[y*width+x];if(z<low)low=z;if(z>high)high=z;}
            if(high-low<42)continue;
            double factor=n<variants?0.58+n*.06:1.0;
            double horizontal=Math.Min(scale*factor,(tw-29.0)/(x2-x1));
            int span=high-low,L=(int)((x2-x1)*horizontal),H=(int)((y2-y1)*scale);
            int edge=0;
            for(int x=x1;x<x2;x++)edge+=pixels[y1*width+x]+pixels[(y2-1)*width+x];
            bool invert=edge>(high+low)*(x2-x1);
            for(int y=0;y<H;y++){
                int yy=(y1+(int)(y/scale))*width;
                int dst=(n*th+(th-H)/2+y)*tw+14;
                for(int x=0;x<L;x++){
                    int u=(pixels[yy+x1+(int)(x/horizontal)]-low)*365/span-58;
                    if(invert)u=255-u;
                    sheet[dst+x]=(byte)Math.Max(0,Math.Min(u,255));
                }
            }
            valid[n]=true;targets++;
        }
        if(targets==0)return null;
        UsedLabels=true;
        using(var page=new SoftwareBitmap(BitmapPixelFormat.Gray8,tw,h,BitmapAlphaMode.Ignore)){
            var bind=typeof(System.Runtime.InteropServices.WindowsRuntime.WindowsRuntimeBufferExtensions).GetMethod("AsBuffer",new[]{typeof(byte[])});
            page.CopyFromBuffer((Windows.Storage.Streams.IBuffer)bind.Invoke(null,new object[]{sheet}));
            var result=await Scanner.WaitFor<OcrResult>(engine.RecognizeAsync(page));
            var picks=new Dictionary<OcrLine,string>();
            string repaired=null;
            int agreement=0;
            bool conflicting=false;
            for(int i=0;i<shortlist.Length;i++){
                if(!valid[i])continue;
                var row=result.Lines.Where(l=>l.Words.Count!=0&&l.Words.All(z=>z.BoundingRect.Y>=i*th+1&&z.BoundingRect.Y+z.BoundingRect.Height<=(i+1)*th-1)).ToArray();
                if(row.Length!=1||row[0].Text.Length>64)continue;
                string other=row[0].Text.ToUpperInvariant().Replace(" ","");
                if(shortlist[i]==damaged){
                    if(Regex.IsMatch(other,@"^[传傳]奇[\u4e00-\u9fff]{2,6}$")){
                        if(repaired!=null&&repaired!=other)conflicting=true;
                        repaired=other;agreement++;
                    }
                }else if(other!=shortlist[i].s)picks.Add(shortlist[i].line,row[0].Text);
            }
            if(!conflicting&&agreement>=2)picks.Add(damaged.line,repaired);
            return picks;
        }
    }
}
