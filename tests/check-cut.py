from pathlib import Path
from hashlib import sha256
import json,math,subprocess,sys,struct
base=Path(sys.argv[1])
assert (base/'trace.txt').read_text(encoding='utf-8-sig').splitlines()[-1]=='PASS'
dest=base/'testprofile'/'cut-test'
assert len(list(dest.iterdir()))==2
clips=list((base/'testprofile'/'Highlights'/'0').glob('*.mp4'))
expected=(base/'input.sha256').read_text().strip().lower()
assert len(clips)==2 and all(sha256(f.read_bytes()).hexdigest()==expected for f in clips)
results=[]
for muted in (False,True):
    f=next(dest.glob('*静音*.mp4' if muted else '*选段*.mp4'))
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(f)]))['streams']
    v=streams[0]
    assert (v['codec_name'],v['width'],v['height'],v['avg_frame_rate'],int(v['nb_frames']))==('h264',1920,1080,'60/1',150),v
    assert abs(float(v['duration'])-2.5)<.002
    assert len(streams)==(1 if muted else 2)
    frame=subprocess.check_output(['ffmpeg','-threads','2','-v','error','-nostdin','-i',str(f),'-vf','crop=100:100:410:430,scale=4:4','-an','-pix_fmt','rgb24','-f','rawvideo','-'])
    assert len(frame)==150*48
    red=[i for i in range(150) if frame[48*i]>210 and frame[48*i+1]<167]
    # Original marker changed to orange at 3.90. After a 3.25 cut its first frame is around 0.65.
    assert abs(min(red)-39)<=1 and abs(max(red)-129)<=1 and len(red)>=89,red
    signal=None
    if not muted:
        a=streams[1]
        assert a['codec_name']=='aac' and a['sample_rate']=='48000' and a['channels']==2 and abs(float(a['duration'])-2.5)<.04
        data=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(f),'-vn','-ac','1','-f','f32le','-'])
        samples=[n[0] for n in struct.iter_unpack('<f',data)][12000:108000]
        peak=round(20*math.log10(max(map(abs,samples))),2)
        hz=round(sum(a<0<=b for a,b in zip(samples,samples[1:]))/2,2)
        assert -65<peak<-36 and abs(hz-524)<3,(peak,hz)
        signal={'rate':48000,'channels':2,'hz':hz,'peakDb':peak}
    results.append(dict(muted=muted,channels=len(streams)-1,span=2.5,frames=len(frame)//48,firstColor=min(red),lastColor=max(red),signal=signal))
print('Verified 1080p60 trims',results)
(base/'cut-proof.json').write_text(json.dumps(dict(passCheck=True,results=results,bothSourcesIntact=True),indent=2))
