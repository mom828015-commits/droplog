// Single-image recognition. Only the reference-map descriptors are cached.
const visionSizes=[56,112,224,448];
let visionTemplates;
function visionPixels(img,w,h,rect=null){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingQuality='high';
 if(rect)ctx.drawImage(img,rect.x,rect.y,rect.size,rect.size,0,0,w,h);
 else ctx.drawImage(img,0,0,w,h);
 return ctx.getImageData(0,0,w,h).data;
}
function visionGradient(img,w,h){
 const px=visionPixels(img,w,h),lum=new Float32Array(w*h),dx=new Float32Array(w*h),dy=new Float32Array(w*h);
 for(let i=0,k=0;i<lum.length;i++,k+=4)lum[i]=px[k]*.27+px[k+1]*.48+px[k+2]*.25;
 for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
  const a=lum[i+1]-lum[i-1],b=lum[i+w]-lum[i-w],v=1/Math.sqrt(a*a+b*b+81);
  dx[i]=a*v;dy[i]=b*v;
 }
 return {w,h,dx,dy};
}
function visionAnchors(img,n){
 const {dx,dy}=visionGradient(img,n,n),a=[];
 // Spatially balanced high-contrast anchors resist menu text and color tints.
 const stride=n<=56?4:n<=112?6:n<=224?9:14;
 for(let y=2;y<n-2;y+=stride)for(let x=2;x<n-2;x+=stride){
  let best=.17,at=-1;
  for(let j=y;j<Math.min(n-2,y+stride);j++)for(let i=x;i<Math.min(n-2,x+stride);i++){
   const k=j*n+i,m=dx[k]*dx[k]+dy[k]*dy[k];
   if(m>best){at=k;best=m}
  }
  if(at>=0)a.push(((at%n)+.5)/n,(Math.floor(at/n)+.5)/n,dx[at],dy[at]);
 }
 return new Float32Array(a);
}
async function visionLoad(){
 if(!visionTemplates)visionTemplates=Promise.all(maps.map(async m=>{
  const img=new Image();img.crossOrigin='anonymous';img.src=thumbMap(m);
  await img.decode();return visionSizes.map(n=>visionAnchors(img,n));
 })).catch(e=>{visionTemplates=null;throw e});
 return visionTemplates;
}
function visionScore(a,im,x,y,size){
 const {dx,dy,w,h}=im;let score=0;
 for(let i=0;i<a.length;i+=4){
  const X=Math.floor(x+size*a[i]),Y=Math.floor(y+size*a[i+1]);
  if(X<0||X>=w||Y<0||Y>=h)continue;
  const k=Y*w+X;score+=dx[k]*a[i+2]+dy[k]*a[i+3];
 }
 return 4*score/a.length;
}
function visionLocate(img,templates){
 const base=Math.min(img.width,img.height);
 if(Math.max(img.width,img.height)/base>4)return null;
 let found=[];
 for(const [level,n] of visionSizes.entries()){
  const scale=n/base,im=visionGradient(img,Math.round(img.width*scale),Math.round(img.height*scale));
  if(!level){
   // At the coarsest level every translation is integral. Compute anchor
   // offsets once per scale. Zero padding is identical to skipping clipped points.
   const pad=12,stride=im.w+2*pad,dx=new Float32Array((im.h+2*pad)*stride),dy=new Float32Array(dx.length);
   for(let row=0;row<im.h;row++){
    const start=row*im.w,at=(row+pad)*stride+pad;
    dx.set(im.dx.subarray(start,start+im.w),at);dy.set(im.dy.subarray(start,start+im.w),at);
   }
   for(const [map,set] of templates.entries()){
    const a=set[level],count=a.length>>2,offsets=new Int32Array(count);
    if(!count)return null;
    let best={map,score:-1};
    for(let s=34;s<=68;s+=2){
     const X=Math.ceil(Math.min(s*.11,(im.w-s)*.5+3)),Y=Math.ceil(Math.min(s*.11,(im.h-s)*.5+3));
     for(let j=0;j<count;j++)offsets[j]=Math.floor(s*a[j*4])+stride*Math.floor(s*a[j*4+1]);
     const last=im.w-s+X;
     for(let y=-Y;y<=im.h-s+Y;y++){
      let pos=(y+pad)*stride+pad-X;
      for(let x=-X;x<=last;x++,pos++){
       let sum=0;
       for(let j=0,k=2;j<count;j++,k+=4){
        const p=pos+offsets[j];sum+=dx[p]*a[k]+dy[p]*a[k+1];
       }
       const score=sum/count;
       if(score>best.score)best={map,score,x,y,size:s};
      }
     }
    }
    found.push(best);
   }
  }else{
   found=found.map(p=>{
    const map=p.map,a=templates[map][level];
    let best={map,score:-1};
    for(let d=-3;d<=3;d+=.5){
     const s=p.size*2+d;
     for(let j=-2;j<=2;j+=.5)for(let i=-2;i<=2;i+=.5){
      const x=p.x*2-d/2+i,y=p.y*2-d/2+j,score=visionScore(a,im,x,y,s);
      if(score>best.score)best={map,score,x,y,size:s};
     }
    }
    return best;
   });
  }
  found.sort((a,b)=>b.score-a.score);
  if(level===1)found=found.slice(0,3);
 }
 const [hit,other]=found;
 if(hit.score<.20||hit.score-other.score<.065)return null;
 const f=base/visionSizes.at(-1);
 return {...hit,x:hit.x*f,y:hit.y*f,size:hit.size*f};
}
const visionN=864,visionGrid=216;
function visionMask(img,rect){
 const n=visionN,px=visionPixels(img,n,n,rect),fine=new Uint8Array(n*n),coarse=new Uint8Array(visionGrid**2);
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
  const a=px[k],b=px[k+1],c=px[k+2],lo=Math.min(a,b,c);
  if(lo<128||Math.max(a,b,c)-lo>56||px[k+3]<200)continue;
  // Bright cloud banks and snow do not have the two dark sides of a white stroke.
  if(i<4||j<4||i>=n-4||j>=n-4)continue;
  const delta=b-Math.min(Math.max(px[k-15],px[k+17]),Math.max(px[k-16*n+1],px[k+16*n+1]));
  if(delta<29)continue;
  const q=(j>>2)*visionGrid+(i>>2),v=Math.min(255,(lo-107)*3,delta*4);
  fine[j*n+i]=v;
  if(coarse[q]<v)coarse[q]=v;
 }
 return {fine,coarse};
}
// Coarse circumference voting followed by a joint subpixel fit to visible white arcs.
const visionAngles=Array.from({length:192},(_,i)=>[Math.cos(i*Math.PI/96),Math.sin(i*Math.PI/96)]);
function visionFit(mask,m,step){
 const n=visionGrid,r0=ringBaseSize(m,step)*n/ringSize,src=mask.coarse;
 let best=0,x=0,y=0,r=0;
 // Invert the vote. Blank pixels add nothing. The second half of the
 // circumference is counted only for cells that passed the original 640 gate.
 if(!mask.nonzero){
  const picks=new Int32Array(src.length);let length=0;
  for(let at=0;at<src.length;at++)if(src[at])picks[length++]=at;
  mask.nonzero=picks.subarray(0,length);
 }
 const picks=mask.nonzero;
 if(!picks.length)return null;
 const scores=new Uint16Array(n*n);
 for(let rr=r0-Math.ceil(r0*.052);rr<=r0+Math.ceil(r0*.052);rr++){
  scores.fill(0);
  for(let i=0;i<64;i++){
   const [u,v]=visionAngles[i*3],ox=Math.round(rr*u),oy=Math.round(rr*v);
   const shift=oy*n+ox,first=(1+oy)*n,last=(n-1+oy)*n;
   for(let j=0;j<picks.length;j++){
    const from=picks[j];if(from<first)continue;if(from>=last)break;
    const cx=from%n-ox;if(cx<1||cx>=n-1)continue;
    const at=from-shift;
    if(i<32||scores[at]>=640)scores[at]+=src[from];
   }
  }
  for(let at=n;at<scores.length-n;at++)if(scores[at]>best){
   best=scores[at];x=(at%n+.5)*4;y=(Math.floor(at/n)+.5)*4;r=rr*4;
  }
 }
 if(best<1500)return null;
 let hit=0,seen=0;
 for(const width of [11,7,4,3,2.5]){
  let xx=0,yy=0,xy=0,xs=0,ys=0,W=0,xe=0,ye=0,se=0;
  seen=hit=0;
  for(const [u,v] of visionAngles){
   const a=x+r*u,b=y+r*v;
   if(a<0||b<0||a>=visionN||b>=visionN)continue;
   seen++;
   let mass=0,moment=0;
   for(let d=-width;d<=width;d+=.5){
    const X=Math.floor(a+d*u),Y=Math.floor(b+d*v);
    if(X<0||Y<0||X>=visionN||Y>=visionN)continue;
    const w=mask.fine[Y*visionN+X];
    mass+=w;moment+=d*w;
   }
   if(mass<145)continue;
   hit++;
   const w=Math.min(1,mass/400),e=moment/mass;
   xx+=w*u*u;yy+=w*v*v;xy+=w*u*v;xs+=w*u;ys+=w*v;W+=w;xe+=w*u*e;ye+=w*v*e;se+=w*e;
  }
  if(hit<64||hit<seen*.47)return null;
  xx-=xs*xs/W;yy-=ys*ys/W;xy-=xs*ys/W;xe-=xs*se/W;ye-=ys*se/W;
  const det=xx*yy-xy*xy;
  if(det<1)return null;
  const dx=(xe*yy-ye*xy)/det,dy=(ye*xx-xe*xy)/det;
  x+=dx;y+=dy;r+=(se-xs*dx-ys*dy)/W;
 }
 if(hit<seen*.63||Math.abs(r/(4*r0)-1)>.106)return null;
 const p=[x,y,r].map(v=>Math.round(v/visionN*ringSize));
 return ringInside(p)?{step,p,cover:Math.round(100*hit/seen)}:null;
}
function visionScan(img,rect){
 const mask=visionMask(img,rect),choices=[];
 for(let i=0;i<ringStages(rect.map);i++){
  const c=visionFit(mask,rect.map,i);
  if(!c)continue;
  if(choices.some(prev=>ringDist(prev.p,c.p)+c.p[2]>prev.p[2]*1.06)){
   if(choices.some(prev=>prev.cover>=c.cover))continue;
   choices.length=0;
  }
  choices.push(c);
 }
 return {map:rect.map,choices,multiple:choices.length>1};
}
function applyReadout(scan){
 const c=scan.choices.find(o=>o.step===ring.step);
 ring.custom=c?.p.slice()||null;
 ring.readout={...scan,cover:c?.cover};
}
function showReadout(scan,photo,latest=false,round=null){
 const t=ring;
 ringLeave();t.photo?.close();t.photo=photo;t.autoPhoto=true;t.mode=1;t.map=scan.map;t.source=0;t.heat=false;
 ringNew(round??(latest?scan.choices.at(-1):scan.choices[0])?.step??0,false);
 applyReadout(scan);ringPage();$('main').scrollTop=0;
}
$('#ringAutoFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadRingImage(f,true)};
