"""Original, offline replay exercise. Python 3.11+, NumPy, OpenCV, FFmpeg with libx264.
Run python flight.py --out flight. No game, file capture, font or external art is used.
"""
from math import sin,cos,atan2,exp,pi,floor,hypot,tau
from pathlib import Path
from functools import lru_cache
import numpy as np
import cv2 as cv
import random,subprocess,argparse,tempfile,wave
W,H,FPS,T=1920,1080,60,18
GATES=(4,7.25,15.8)
AA=cv.LINE_AA
V=29.
cv.setNumThreads(1)
@lru_cache(maxsize=256)
def c(name):
    return tuple(bytes.fromhex(name)[::-1])
def mix(a,b,t):
    t=min(1,max(0,t))
    if isinstance(a,str):a=c(a)
    if isinstance(b,str):b=c(b)
    return tuple(int(x+(y-x)*t+.5) for x,y in zip(a,b))
def color(k):return c(k) if isinstance(k,str) else k
def poly(img,pts,col):
    cv.fillPoly(img,[np.rint(pts).astype(np.int32)],color(col),lineType=AA)
def line(img,pts,col,w=1,closed=False):
    cv.polylines(img,[np.rint(pts).astype(np.int32)],closed,color(col),w,lineType=AA)
def dot(img,p,r,col):
    cv.circle(img,(round(p[0]),round(p[1])),max(1,round(r)),color(col),-1,lineType=AA)
def cross(img,x,y,r,col):
    poly(img,[(x-r*.68,y),(x-.12*r,y-r*.12),(x,y-r),(x+.12*r,y-.12*r),(x+r*.68,y),(x+.12*r,y+r*.12),(x,y+r),(x-r*.12,y+.12*r)],col)
def track(t):
    return 10*sin(t*.77+.4)+8*sin(t*.42-.9),9.2+2.3*sin(t*.84)+1.25*sin(t*1.66-.9),V*t
def dx(t):return 7.7*cos(t*.77+.4)+3.36*cos(t*.42-.9)
def dy(t):return 2.3*.84*cos(t*.84)+1.25*1.66*cos(t*1.66-.9)
def bank(t):return .41*sin(t*.77+.4)+.075*sin(t*.42-.9)
def gradient(stops):
    y=np.arange(H);a=np.array([c(x) for _,x in stops]);k=[t for t,_ in stops]
    return np.stack([np.interp(y,k,x) for x in a.T],1).astype(np.uint8)
def make_sky():
    rng=random.Random(27)
    g=gradient([(0,'273043'),(92,'594055'),(216,'bc6556'),(351,'ff995e'),(445,'ffd192'),(560,'ffa472'),(665,'9d5e64'),(840,'523d54'),(1080,'162637')])
    img=np.broadcast_to(g.reshape(H,1,3),(H,W+1380,3)).copy()
    sun=(1990,296)
    for radius,f,col in [(418,.08,'ffb25d'),(335,.11,'ffc463'),(282,.16,'ffc965'),(220,.27,'ffce67'),(184,.43,'ffdc83'),(154,.52,'ffebac')]:
        v=img.copy();dot(v,sun,radius,col);cv.addWeighted(v,f,img,1-f,0,img)
    dot(img,sun,120,'ffdf96');dot(img,sun,115,'fff3cb')
    for radius in (137,252,256,461):
        cv.ellipse(img,sun,(radius,radius),0,0,360,c('e69568'),1,AA)
    for a in range(0,360,4):
        if a%12:continue
        co,si=cos(a*pi/180),sin(a*pi/180)
        line(img,[(sun[0]+co*255,sun[1]+si*255),(sun[0]+co*265,sun[1]+si*265)],'edb273')
    for i in range(350):
        x=rng.randrange(img.shape[1]);y=rng.randrange(242)
        r=rng.choice([1,1,1,1,2,3,5])
        cross(img,x,y,r,mix(tuple(map(int,img[y,x])),'fff3c2',rng.uniform(.14,.68)))
    for i in range(64):
        x=rng.randrange(img.shape[1]);y=rng.randrange(100,430)
        span=rng.randint(35,260);h=rng.uniform(1,8)
        shade=mix(tuple(map(int,img[y,x])),'ffd7a2',rng.uniform(.09,.46))
        if abs(x-sun[0])<130 and y<sun[1]:continue
        poly(img,[(x-span,y),(x-.26*span,y-h*.5),(x,y-h),(x+.17*span,y-.33*h),(x+span,y+1),(x+span*.1,y+2)],shade)
    return img
SKY=make_sky()
# Jagged cut paper silhouettes at different parallaxes. No scrolling bitmaps from a game.
def skyline(seed,level,height):
    rnd=random.Random(seed);X=[];x=-1600
    while x<3650:
        y=level+height*(.5*sin(x*.008+seed)+.29*cos(.013*x-.7*seed)-.15+rnd.uniform(-.36,.4))
        X.append((x,y));x+=rnd.randint(23,72)
    return X
RIDGES=[(skyline(48,381,93),'ec845a','ffc588'),(skyline(7,424,122),'c56552','ec9966'),(skyline(21,468,127),'974d52','d37856'),(skyline(4,496,87),'713f48','b86350')]
class Camera:
    def __init__(self,t):
        x,y,z=track(t);self.f=1170+56*cos(t*.48);d=12.8+1.2*cos(t*.95)
        self.yaw=atan2(dx(t-.15),V)+.104*sin(t*.59)-.035
        self.co,self.si=cos(self.yaw),sin(self.yaw)
        self.x=x-d*self.si+.58*sin(1.12*t+1.3);self.y=y+2.12+.64*sin(.94*t+.6)
        self.z=z-d*self.co
        self.ox=W/2-66*sin(.68*t+.66);self.oy=423+23*sin(1.37*t)
    def project(self,p):
        x,y,z=p
        a=x-self.x;b=z-self.z;depth=a*self.si+b*self.co
        if depth<.8:return None
        k=self.f/depth
        return self.ox+(a*self.co-b*self.si)*k,self.oy+(self.y-y)*k
def landscape(img,t,cam):
    horizon=cam.oy;drift=cam.yaw*820;sun=1300-cam.yaw*900
    for i,(profile,flat,face) in enumerate(RIDGES):
        off=drift*(1+i*.24)+cam.x*(.4+i*.75)
        edge=[(x-off,y+horizon-423) for x,y in profile if -190<x-off<2150]
        level=horizon+92+i*11
        poly(img,[(-40,level)]+edge+[(W+45,level)],flat)
        for j in range(1,len(edge)-1):
            (x,y),(b,d)=edge[j-1],edge[j]
            if d<y-15:
                poly(img,[(x,y),(b,d),(b-57,min(level,y+54))],mix(flat,face,.56))
            if d<y and j%3==0:line(img,[(x,y),(b,d)],face)
    # Ripples are generated in perspective on the water plane.
    rng=random.Random(10)
    for j in range(390):
        phase=(j*.03731-t*.072)%1.
        y=horizon+118+phase**2*560
        r=rng.uniform(.2,1)
        x=sun+sin(j*13.5)*rng.uniform(5,570)*(phase+.72)
        length=rng.uniform(10,118)*(.5+phase)
        fade=max(.03,1-abs(x-sun)/390)*(.7-.4*phase)*r
        shade=mix('573e54' if phase>.44 else 'a86160','ffdf8d',fade)
        line(img,[(x-length*.5,y),(x+length*.5,y)],shade,1+int(phase*3))
    # A far atmospheric line breaks the sky's symmetry.
    line(img,[(sun-167,horizon+111),(sun+199,horizon+111)],'fab47c')
    for side in (-1,1):
        side_walls(img,t,cam,side)
def shore(i,k,side):
    z=i*6.;cx,_,_=track(z/V)
    wave=sin(.63*i+side*4)+.49*cos(.27*i+side)
    width=16.2+2.5*wave
    x=cx+side*(width+(0,6,13,39)[k]+2.45*sin(i*.89+k*.9))
    y=(0,3.2+1.6*sin(i*.84+side),8+4.7*sin(i*.73+side*3.1)+1.48*sin(i*.28),27+12*sin(i*.58+side*5))[k]
    return x,y,z
def side_walls(img,t,cam,side):
    base=floor(cam.z/6)
    for i in range(base+43,base-2,-1):
        far=(i*6-cam.z)/258
        haze=min(1,max(0,far))**.79
        colors=('332f40','473648','573e4d','503340') if side>0 else ('23283b','2b2a40','38293b','51363e')
        pts=[[cam.project(shore(n,k,side)) for k in range(4)] for n in (i,i+1)]
        if any(p is None for line0 in pts for p in line0):continue
        if min(p[0] for layer in pts for p in layer)>2110 or max(p[0] for layer in pts for p in layer)<-195:continue
        for k in (2,1,0):
            a,b=pts[0][k],pts[0][k+1];d,e=pts[1][k],pts[1][k+1]
            shade=mix(colors[k],'c56950',min(.47,.14*(i*7+k*11)%0.45))
            poly(img,[a,b,e],mix(shade,'a75950',haze))
            poly(img,[a,e,d],mix(colors[k],'bd6250',haze))
            line(img,[b,e],mix('9f574a','e89f62',haze),1)
        if far<.86:
            rng=random.Random(5013+i*71+side)
            for level in (2,1):
                if level==1 and i%3:continue
                a=shore(i,level,side)
                for n in range(4):
                    alpha=rng.random();q=shore(i+1,level,side)
                    x,y,z=[a[j]*(1-alpha)+q[j]*alpha for j in range(3)]
                    h=rng.uniform(1.5,7.9) if level==2 else rng.uniform(.6,3)
                    p=cam.project((x,y,z));top=cam.project((x,y+h,z))
                    if p is None or top is None or p[0]<-140 or p[0]>2070:continue
                    tree(img,p[0],p[1],p[1]-top[1],mix('222334','af5748',haze))
def tree(img,x,y,h,shade):
    if h<3:return
    w=h*.18
    pts=[(x,y-h),(x+w*.61,y-h*.49),(x+w*.31,y-h*.56),(x+w*.8,y-h*.28),(x+w*.5,y-h*.37),(x+w,y),(x+.05*w,y-.1*h),(x-w,y),(x-w*.6,y-.28*h),(x-w*.85,y-.25*h),(x-w*.42,y-h*.57),(x-w*.63,y-h*.51)]
    poly(img,pts,shade)
    if h>40:line(img,[pts[0],pts[1]],mix(shade,'f49554',.45))

def gate(img,t,g,cam,n):
    x,y,z=track(g);fog=max(0,min(1,(g-t)/7.5))
    if g<t-.8 or fog>=1:return
    ang=atan2(dx(g),V);co,si=cos(ang),sin(ang)
    def pt(a,r):
        return cam.project((x+cos(a)*r*co,y+sin(a)*r,z-cos(a)*r*si))
    def arc(a,b,r,col,width=1):
        points=[pt(a+(b-a)*k/22,r) for k in range(23)]
        if all(points):line(img,points,mix(col,'ae5752',fog),width)
    radius=4.45
    thickness=max(1,min(30,round(162/max(2,z-cam.z))))
    for i in range(8):
        a=i*pi/4+t*.14
        arc(a+.019,a+pi/4-.019,radius+.18,'75372d',thickness*2+1)
        arc(a+.026,a+pi/4-.026,radius+.17,'ff9d54',thickness+1)
        arc(a+.041,a+pi/4-.041,radius+.14,'ffda89',max(1,thickness//2))
        arc(a+.011,a+pi/4-.011,radius-.035,'fff6c7',max(1,thickness//3))
        if i%2==0:arc(a+.15,a+pi/4-.15,radius+.41,'f8b566',max(1,thickness//5))
    for j in range(48):
        a=t*.14+j*pi/24
        p,q=pt(a,radius+.28),pt(a,radius+(.62 if j%3==0 else .36))
        if p and q:line(img,[p,q],mix('ffc975','ae5752',fog),max(1,thickness//5))
        if j%6==0:
            p,q,h=pt(a-.047,radius-.14),pt(a+.047,radius-.14),pt(a,radius-.59)
            if p and q and h:poly(img,[p,q,h],mix('ffe8a4','ae5752',fog))
    if t<g-.18 and g-t<3.8:
        r=max(2,cam.f*.23/(z-cam.z));p=pt(pi/2.,radius+1.08)
        if p:
            xx,yy=p
            for i in range(n+1):
                a=xx+(i-n*.5)*r*2.5
                poly(img,[(a,yy-r),(a+r,yy),(a,yy+r),(a-r,yy)],'fff4b0')
def pose(t):
    a=bank(t);cs,sn=cos(a),sin(a)
    yaw=atan2(dx(t),V);co,si=cos(yaw),sin(yaw)
    pitch=atan2(dy(t),V)*.47+.069*sin(t*3.41)
    xa,ya,za=track(t);ya+=.108*sin(t*4.13)
    cp,sp=cos(pitch),sin(pitch)
    def point(p):
        x,y,z=p
        X=x*cs-y*sn;Y=x*sn+y*cs
        h=Y*cp+z*sp;d=z*cp-Y*sp
        return xa+X*co+si*d,ya+h,za+d*co-si*X
    return point
def tip(t,side):
    lift=.21+.9*sin(t*3.41)+.22*sin(t*6.82-.5)
    return side*(2.94-.16*lift**2),lift+.62,-1.05-.15*lift
def glider(img,t,cam):
    # Folded surfaces rotate around the body axis; only the outermost joints flap.
    transform=pose(t)
    def project(p):return cam.project(transform(p))
    def surface(points,col,edge=None):
        pts=[project(p) for p in points]
        if all(pts):
            poly(img,pts,col)
            if edge:line(img,pts,edge,1,True)
    chest=(0,-.49,.3);spine=(0,.37,-.17);tail=(0,.08,-2.55);hip=(0,.02,-.93)
    neck=(0,1.28,1.17);brow=(0,1.38,1.48);beak=(0,1.,2.06)
    for side in (-1,1):
        shoulder=(side*.38,.04,.37)
        surface([chest,neck,shoulder],'d54c31')
        surface([shoulder,neck,spine],'fff1c7' if side>0 else 'eb713b','ffc879')
        surface([neck,brow,beak],'ff893d','fdaa57')
        surface([neck,brow,(side*.19,1.16,1.52)],'ffebac','ffc969')
        surface([(side*.19,1.16,1.52),beak,brow],'ee552e')
        surface([shoulder,spine,hip],'ca392c')
    for side in (1,-1):
        path=[]
        for i in range(26,-1,-1):
            prior=t-i*.009;p=cam.project(pose(prior)(tip(prior,side)))
            if p:path.append(p)
        if len(path)>2:
            for i,(u,v) in enumerate(zip(path,path[1:])):
                bg=tuple(int(z) for z in img[max(0,min(H-1,round(v[1]))),max(0,min(W-1,round(v[0])))])
                lift=((i+1)/len(path))**.77
                line(img,[u,v],mix(bg,'ffcf86',lift),1+int(lift>.57))
                line(img,[(a+2,b+7) for a,b in (u,v)],mix(bg,'f98843',lift*.72),1)
        wing=tip(t,side);hinge=(side*.97,.15,-.72);aft=(side*.52,-.08,-1.25)
        spar=(side*1.35,.27+wing[1]*.33,.26)
        shoulder=(side*.38,.04,.37);start=(side*.13,.31,.56)
        surface([start,spar,wing],'ffad58','ffdc85')
        surface([start,wing,hinge],'fff3d0' if side==1 else 'ffdf9a','ffedc2')
        surface([start,hinge,spine],'ffab57','ffca78')
        surface([hinge,wing,aft],'fa7437','ffd790')
        surface([aft,spine,hinge],'df4630')
        surface([hip,start,spine],'d54a2e')
        surface([spine,aft,hip],'ec6932','ffb860')
        surface([spine,hip,(side*.19,-.05,-1.13)],'ff9e43')
        u=tuple(.76*wing[i]+.24*start[i] for i in range(3))
        q=tuple(.72*wing[i]+.28*hinge[i] for i in range(3))
        surface([u,wing,q],'eb5931','ffbf70')
        pp=project(wing)
        if pp:cross(img,*pp,7+2*sin(7*t+side),'fff1b9')
    for side in (-1,1):
        root=(side*.32,-.01,-.86)
        surface([spine,root,tail],'ffbd61' if side<0 else 'ec6534','ffcf78')
        surface([hip,root,tail],'a43931' if side>0 else 'df492b')
    p=project(spine)
    if p:cross(img,*p,10,'fff6bc')
def glints(img,t,cam):
    rnd=random.Random(884)
    for i in range(165):
        z=(rnd.random()*112-t*V)%112
        p=cam.project((22*rnd.uniform(-1,1)+cam.x,9+10*rnd.uniform(-1,1),cam.z+z))
        if not p or p[0]<0 or p[0]>W or p[1]<0 or p[1]>H:continue
        k=1+sin(t*2.4+i*3.)
        if i%4==0:cross(img,*p,1+min(9,k*49/(z+1)),'ffdc80')
        else:dot(img,p,1+min(1.8,k*8/(z+1)),'ffc66f')
    for g in GATES:
        if not g<t<g+1.08:continue
        a=t-g
        for i in range(68):
            angle=2.4*i+g
            r=(42+230*a+120*a*a)*(i%9+5)*.14
            x=cam.ox+cos(angle)*r*1.4;y=cam.oy+170+sin(angle)*r
            k=max(1,(1-a)*14)
            line(img,[(x,y),(x+k*cos(angle)*1.3,y+k*sin(angle))],('fffacd' if i%3 else 'ffbb66'),1 if i%3 else 2)
def ui(img,t):
    cx,cy=960,70
    for i in range(-12,13):
        x=cx+i*18+int(10*sin(.95*t))
        line(img,[(x,cy),(x,cy-(10 if i%4==0 else 4))],'ffdbac' if abs(i)<=9 else 'd5916a')
    poly(img,[(cx-6,cy+7),(cx+6,cy+7),(cx,cy+14)],'ffebbd')
    for j,g in enumerate(GATES):
        x,y=75+j*46,73
        col='ffeaac' if t>=g else 'd8aea0'
        pts=[(x,y-10),(x+10,y),(x,y+10),(x-10,y)]
        line(img,pts,col,2,True)
        if t>=g:
            poly(img,[(x,y-6),(x+6,y),(x,y+6),(x-6,y)],col)
            if t-g<.52:cross(img,x,y,26*(1-(t-g)/.52),col)
        if j<2:line(img,[(x+17,y),(x+28,y)],col)
    for x1,y1,a,b in [(44,41,1,1),(W-44,41,-1,1),(44,H-41,1,-1),(W-44,H-41,-1,-1)]:
        line(img,[(x1+a*34,y1),(x1,y1),(x1,y1+b*24)],'f5c9a5',2)
    for i in range(3):
        x=1813+14*i
        poly(img,[(x,59),(x+9,59),(x+1,79),(x-8,79)],'f49664' if i<2 else 'ffe4ae')
def render(t):
    cam=Camera(t);sx=round(690+cam.yaw*900)
    img=SKY[:,sx:sx+W,:].copy()
    landscape(img,t,cam)
    for n,g in reversed(list(enumerate(GATES))):gate(img,t,g,cam,n)
    glider(img,t,cam);glints(img,t,cam);ui(img,t)
    return img


def sound(path):
    rate=48000
    rng=np.random.default_rng(208421)
    clock=np.arange(rate*T)/rate
    def breeze(hz):
        points=np.arange(hz*T+1)/hz
        return np.interp(clock,points,rng.normal(0,1,len(points)))
    z=breeze(300)*.006+breeze(1350)*.002
    audio=np.stack((z+.001*breeze(3800),z+.001*breeze(3800)),axis=1)
    for k,(sec,freq) in enumerate(zip(GATES,(523.25,659.26,784.0))):
        a=clock-sec
        sweep=(.018*breeze(500)+.004*breeze(2700))*np.exp(-((a+.06)/.29)**2)
        pan=np.tanh(a*4)*(.28 if k%2==0 else -.28)
        audio[:,0]+=sweep*(1+pan)
        audio[:,1]+=sweep*(1-pan)
        pos=np.maximum(a,0)
        for partial,level,decay in ((1,.11,3.1),(2,.043,5.6),(3.01,.017,7.8),(4,.01,8)):
            chime=np.sin(tau*freq*partial*pos)*np.exp(-decay*pos)*(1-np.exp(-160*pos))
            audio+=level*chime[:,None]
    audio*=np.minimum(1,np.minimum(clock,T-clock)*2.5)[:,None]
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,rate,0,'NONE','not compressed'))
        out.writeframes(np.rint(audio.clip(-.9,.9)*32767).astype('<i2').tobytes())
def main():
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--out',default='flight',type=Path)
    arg.add_argument('--ffmpeg',default='ffmpeg')
    opts=arg.parse_args()
    opts.out.mkdir(parents=True,exist_ok=True)
    movie=opts.out/'flight.mp4'
    poster=opts.out/'flight.jpg'
    if movie.exists() or poster.exists():arg.error('Choose an empty output folder')
    with tempfile.TemporaryDirectory() as tmp:
        wav=Path(tmp)/'wind.wav'
        sound(wav)
        flags=['-v','error','-n','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}',
               '-r',str(FPS),'-i','pipe:0','-i',str(wav),'-map','0:v:0','-map','1:a:0',
               '-c:v','libx264','-crf','20','-preset','fast','-threads','4','-pix_fmt','yuv420p',
               '-g',str(FPS),'-c:a','aac','-b:a','160k','-movflags','+faststart',str(movie)]
        with subprocess.Popen([opts.ffmpeg]+flags,stdin=subprocess.PIPE) as enc:
            for i in range(T*FPS):
                img=render(i/FPS)
                if i==int(15.6*FPS):
                    success,data=cv.imencode('.jpg',cv.resize(img,(1280,720),interpolation=cv.INTER_AREA),
                                             [cv.IMWRITE_JPEG_QUALITY,90])
                    if not success:raise RuntimeError('Could not encode cover')
                    with poster.open('xb') as f:f.write(data)
                enc.stdin.write(memoryview(img))
                if i%240==0:print(f'Rendered {i//FPS}s of {T}s',flush=True)
            enc.stdin.close()
            if enc.wait():raise RuntimeError('FFmpeg failed')
    print(f'{movie}  {movie.stat().st_size/1048576:.2f} MiB')
if __name__=='__main__':main()
