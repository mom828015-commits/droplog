using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Collections.Generic;

// Independent metric strokes; no game art or user media. Coordinates in
// nominal type units. Produce an in-memory BGRA input for the badge reader.
class PanelGrid {
    static readonly string[] paths={
      "1,1 8,1 8,12 1,12 1,1",
      "1,1 3,1 3,12",
      "1,3 1,1 8,1 8,5 1,12 8,12",
      "1,1 8,1 4,6 8,6 8,12 1,12 1,10",
      "7,12 7,1 6,1 1,9 9,9",
      "8,1 1,1 1,6 8,6 8,12 1,12 1,10",
      "8,3 8,1 1,1 1,12 8,12 8,6 1,6",
      "1,1 8,1 4,12",
      "1,6 1,1 8,1 8,12 1,12 1,6 8,6",
      "1,10 1,12 8,12 8,1 1,1 1,7 8,7",
      "1,12 1,1 8,1 8,8 1,8;5,8 8,12",
      "1,12 1,1 8,1 8,8 1,8",
      "1,7 5,7",
      "1,7 7,7;4,4 4,10"
    };
    public static byte[] Make(string text,double k,float shift,float bold,Color color,bool edges,bool noisy,bool compact=false){
        int w=(int)(160*k+.5),h=(int)(150*k+.5);
        using(var bmp=new Bitmap(w,h,PixelFormat.Format32bppArgb))
        using(var g=Graphics.FromImage(bmp))
        using(var p=new Pen(color,bold))
        using(var border=new Pen(Color.FromArgb(color.R*4/5,color.G*4/5,color.B*4/5),2.0f)){
            g.Clear(noisy?Color.FromArgb(71,62,84):Color.FromArgb(21,18,34));
            g.SmoothingMode=SmoothingMode.AntiAlias;
            g.ScaleTransform((float)k,(float)k*(compact?.75f:1f));
            g.TranslateTransform(shift,shift*.25f);
            float length=-2;
            foreach(char c in text)length+=c==' '?4:c=='1'?6:c=='-'?8:c=='+'?10:c=='4'?12:11;
            float mid=97,x=mid-length/2;
            float bw=Math.Max(38,length/2+8);
            if(edges)g.DrawLines(border,new[]{new PointF(mid-bw,82),new PointF(mid-bw,131),new PointF(mid+bw,131),new PointF(mid+bw,82)});
            p.StartCap=p.EndCap=LineCap.Square;p.LineJoin=LineJoin.Round;
            foreach(char c in text){
                int ix="0123456789RP-+".IndexOf(c);
                if(ix<0){x+=4;continue;}
                foreach(var path in paths[ix].Split(';')){
                    var points=new List<PointF>();
                    foreach(var n in path.Split(' ')){
                        var v=n.Split(',');points.Add(new PointF(x+int.Parse(v[0]),109+int.Parse(v[1])));
                    }
                    g.DrawLines(p,points.ToArray());
                }
                x+=c=='1'?6:c=='-'?8:c=='+'?10:c=='4'?12:11;
            }
            g.Flush();
            var locked=bmp.LockBits(new Rectangle(0,0,w,h),ImageLockMode.ReadOnly,bmp.PixelFormat);
            var pixels=new byte[w*h*4];
            Marshal.Copy(locked.Scan0,pixels,0,pixels.Length);bmp.UnlockBits(locked);
            return pixels;
        }
    }
    static int Main(string[] args){
        var scanner=new RankHud();
        int all=0,hit=0,blank=0,wrong=0,bad=0,badHit=0;
        var seed=new Random(57);
        var scores=new[]{-1,-8,-14,-21,-24,-30,-32,-35,-36,-38,-40,-42,-45,-48,-50,-53,-58,-60,-65,-70,-88,-90,-100,0,1,2,3,4,5,6,7,8,9,10,12,13,14,17,24,27,30,34,35,38,40,45,47,50,52,55,61,64,69,72,78,81,84,89,90,92,95,99,100,103,108,111,122,125,135,157,165,179,180,200,212,235,241,267,288,300,320,341,364,406,448,477,512,569,698,792,1000};
        bool movie=args.Length>0&&args[0]=="movie";
        if(movie){
            using(var stream=new FileStream("rank-grid.raw",FileMode.CreateNew,FileAccess.Write)){
                foreach(var text in new[]{"-48 RP","-14 RP","+69 RP","+135 RP","0 RP"}){
                    var bytes=Make(text,1,0,2.05f,text.StartsWith("-")?Color.Magenta:Color.White,true,false);
                    for(int i=0;i<8;i++)stream.Write(bytes,0,bytes.Length);
                }
            }
            return 0;
        }
        bool debug=args.Length>0;
        foreach(double k in new[]{1,2/3.0,4/3.0,2.0}){
            int w=(int)(160*k+.5),h=(int)(150*k+.5);
            var wrongs=new Dictionary<int,int>();
            for(int i=0;i<4;i++)foreach(int rp in scores){
                if(debug&&args[0]!=rp.ToString())continue;
                float shift=(float)(seed.NextDouble()*1.8-.9),bold=(float)(1.92+seed.NextDouble()*.58);
                var color=rp>=0||i==0?Color.White:i==1?Color.FromArgb(240,72,70):Color.FromArgb(242,45,225);
                string text=(rp>0?"+":"")+rp+" RP";
                scanner.Debug=debug;
                var result=scanner.Inspect(Make(text,k,shift,bold,color,true,i%2>0),w,h,k);
                all++;
                if(result==null){
                    blank++;
                    if(!wrongs.ContainsKey(rp))wrongs[rp]=0;wrongs[rp]++;
                }else if(result.rp==rp)hit++;
                else{wrong++;if(wrong<15)Console.WriteLine("error {0} read {1} scale {2:F2} pass {3}",rp,result.rp,k,i);}
            }
            Console.WriteLine("scale {0:F3} total {1} hit {2} blank {3} wrong {4}",k,all,hit,blank,wrong);
            foreach(var key in wrongs.Keys)if(wrongs[key]>1)Console.Write(" "+key+"x"+wrongs[key]);
            Console.WriteLine();
            if(debug)return 0;
            for(int i=0;i<4;i++)foreach(string text in new[]{"35 RP","48 RP","+48 PR","-12 RR","42","-48","+48","R P","RP","-2 PP","+1250 8","+9999 RP","+5","48 -RP","-001 RP","+48 RP","-38 RP"}){
                bad++;
                bool edges=text!="+48 RP"&&text!="-38 RP";
                var result=scanner.Inspect(Make(text,k,(float)seed.NextDouble(),2.18f,Color.White,edges,i%2==0),w,h,k);
                if(result!=null){badHit++;if(badHit<10)Console.WriteLine("unexpected {0} read {1}",text,result.rp);}
            }
        }
        Console.WriteLine("grid {0} hit {1} blank {2} wrong {3}, controls {4} false {5}",all,hit,blank,wrong,bad,badHit);
        return wrong==0&&badHit==0&&hit>=all*.85?0:1;
    }
}
