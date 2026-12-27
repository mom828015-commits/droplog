using System;
using System.Collections.Generic;
using System.Globalization;
using System.Drawing;
// Separate random stream from the small developer suite. Glyph and edge geometry
// come from PanelGrid; no images, screenshots or local user data here.
sealed class Stress {
 static int Main(string[] argv) {
   var sample=new RankHud();
   bool compressed=argv.Length==3&&argv[2]=="compact";
   int seed=int.Parse(argv[0]), rounds=int.Parse(argv[1]);
   if(rounds<100||rounds>20000)throw new ArgumentOutOfRangeException("rounds");
   var rng=new Random(seed);
   int ok=0,err=0,blank=0,bad=0,falseHit=0,swapped=0;
   int[] sizes={720,768,800,864,900,960,1024,1050,1080,1152,1200,1360,1440,1600,1800,2160};
   Color[] colors={ Color.White,Color.FromArgb(235,231,230),Color.FromArgb(244,46,219),Color.FromArgb(235,83,83), Color.FromArgb(212,50,203) };
   string[] neg={"32 RP","41 RP","42 +RP","3","R+7","-8 PP","+12 PR","-2 RR","48","0","-3","-48RP+","0 0","-0 0 RP","RP","-34","-3850 RP","+001 RP","+45 RP","-36 RP"};
   for(int k=0;k<sizes.Length;k++){
     int h=sizes[k], wrong=0, miss=0, pass=0;
     double scale=h/1080.0;
     int w=(int)(160*scale+.5),height=(int)(150*scale+.5);
     for(int i=0;i<rounds;i++){
       int score=i%15==0?0:i%2==0?-rng.Next(1,103):i%5==0?rng.Next(100,1200):rng.Next(1,355);
       int ci=rng.Next(colors.Length);float shift=(float)(rng.NextDouble()*2-1),weight=(float)(1.9+rng.NextDouble()*.57);
       string text=(score>0?"+":"")+score.ToString(CultureInfo.InvariantCulture)+" RP";
       var data=PanelGrid.Make(text,scale,shift,weight,colors[ci],true,i%3!=0,compressed);
       var got=sample.Inspect(data,w,height,scale);
       if(got==null){miss++;blank++;}
       else if(got.rp==score){pass++;ok++;}
       else{
        err++;wrong++;
        if(Math.Sign(got.rp)!=Math.Sign(score))swapped++;
        if(err<=120)Console.WriteLine("bad {0} {1} read {2} expected {3} c {4} shift {5:F5} weight {6:F5}",h,i,got.rp,score,ci,shift,weight);
       }
       if(i%10==0){
        int ix=(i/10)%neg.Length;bad++;
        var n=sample.Inspect(PanelGrid.Make(neg[ix],scale,shift,weight,colors[ci],ix<neg.Length-2,i%3!=0,compressed),w,height,scale);
        if(n!=null){falseHit++;if(falseHit<=50) Console.WriteLine("control {0} input {1} read {2}",h,neg[ix],n.rp);}
       }
     }
     Console.WriteLine("HEIGHT {0} hit {1} blank {2} wrong {3}",h,pass,miss,wrong);
   }
   Console.WriteLine((compressed?"SHORT":"RESULT")+" seed {0} total {1} hit {2} blank {3} wrong {4} reversed {5} negative {6} false {7}",seed,ok+err+blank,ok,blank,err,swapped,bad,falseHit);
   return err==0&&falseHit==0&&ok>=(ok+err+blank)*(compressed?.80:.94)?0:1;
 }
}
