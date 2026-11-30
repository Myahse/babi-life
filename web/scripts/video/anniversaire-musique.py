import numpy as np, wave, sys
SR=44100; TOTAL=float(sys.argv[1]); out=sys.argv[2]
# structure (beats, 3/4): intro 2 bars (6) + verse(25) + verse(25, +2 semitones) + outro 4
BEATS=6+25+25+5
bd=TOTAL/BEATS
N=int(TOTAL*SR)+SR; mix=np.zeros(N); 
rng=np.random.default_rng(7)
def m2f(m): return 440*2**((m-69)/12)
def env(n,a=.005,d=.1,s=.6,r=.08):
    t=np.arange(n)/SR; e=np.ones(n)*s
    ai=int(a*SR); di=int(d*SR); ri=int(r*SR)
    e[:ai]=np.linspace(0,1,ai) if ai else e[:ai]
    e[ai:ai+di]=np.linspace(1,s,len(e[ai:ai+di]))
    if ri and n>ri: e[-ri:]*=np.linspace(1,0,ri)
    return e
def add(x,start,g=1.0):
    i=int(start*SR); j=min(N,i+len(x)); mix[i:j]+=x[:j-i]*g
def saw(f,n,harm=10,vib=0):
    t=np.arange(n)/SR; ph=2*np.pi*f*t + (vib*np.sin(2*np.pi*5.5*t)*np.clip(t*3,0,1))
    return sum(((-1)**(k+1))*np.sin(k*ph)/k for k in range(1,harm+1))*0.6
def tri(f,n):
    t=np.arange(n)/SR; return 2*np.abs(2*((f*t)%1)-1)-1
def sine(f,n): return np.sin(2*np.pi*f*np.arange(n)/SR)
def lead(m,st,du,g=.32,bell=False):
    n=int((du*0.95)*SR)+int(.08*SR)
    x=saw(m2f(m),n,8,vib=0.004*2*np.pi*m2f(m)/5.5)*env(n,.01,.12,.7,.08)
    x+=0.35*sine(m2f(m+12),n)*env(n,.005,.1,.3,.08)
    add(x,st,g)
    if bell:
        b=sine(m2f(m+24),n)*np.exp(-np.arange(n)/SR*6)+.3*sine(m2f(m+31),n)*np.exp(-np.arange(n)/SR*9)
        add(b,st,.16)
def stab(ch,st,g=.09):
    n=int(bd*.55*SR); 
    for m in ch: add(tri(m2f(m),n)*env(n,.004,.08,.35,.06),st,g)
def bass(m,st,g=.38):
    n=int(bd*.9*SR); add((sine(m2f(m),n)+.3*tri(m2f(m),n))*env(n,.004,.15,.5,.05),st,g)
def kick(st,g=.9):
    n=int(.28*SR); t=np.arange(n)/SR; f=50+110*np.exp(-t*30)
    add(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*12),st,g)
def clap(st,g=.25):
    n=int(.18*SR); t=np.arange(n)/SR; x=rng.standard_normal(n)
    x=np.diff(np.concatenate([[0],x]))  # brighter
    e=np.exp(-t*28)+ .6*np.exp(-np.maximum(t-.012,0)*30)*(t>.012)
    add(x*e*.5,st,g)
def shaker(st,g=.06):
    n=int(.07*SR); t=np.arange(n)/SR; x=np.diff(np.concatenate([[0],rng.standard_normal(n)]))
    add(x*np.exp(-t*45)*.6,st,g)
def crash(st,g=.12):
    n=int(1.8*SR); t=np.arange(n)/SR; x=np.diff(np.concatenate([[0],rng.standard_normal(n)]))
    add(x*np.exp(-t*2.2),st,g)
# melody in F (C4=60): beats relative, pickup starts at beat -1
MEL=[(72-12,.75),(60,.25),(62,1),(60,1),(65,1),(64,2),(60,.75),(60,.25),(62,1),(60,1),(67,1),(65,2),(60,.75),(60,.25),
     (72,1),(69,1),(65,1),(64,1),(62,1),(70,.75),(70,.25),(69,1),(65,1),(67,1),(65,3)]
# chords per bar (8 bars) root midi for F major
CH=[(53,[65,69,72]),(48,[64,67,70]),(48,[64,67,70]),(53,[65,69,72]),(53,[65,69,75]),(46,[65,70,74]),(48,[64,67,70]),(53,[65,69,72])]
def groove(bar_start,root,ch,tr=0,full=True):
    bass(root+tr,bar_start); kick(bar_start)
    for k in (1,2):
        stab([m+tr for m in ch],bar_start+k*bd); clap(bar_start+k*bd,.22 if k==1 else .16)
        if full: kick(bar_start+k*bd,.35) if k==2 else None
    for e in range(6): shaker(bar_start+e*bd/2,.07 if e%2 else .04)
t0=0.0
# intro: 2 bars on F with build
for b in range(2):
    groove(t0+b*3*bd,53,[65,69,72])
for k in range(4): clap(t0+5*bd+k*bd/4,.12)  # little roll
def verse(start,tr,bell):
    # pickup occupies beat -1 → melody begins at start-1*bd ; bars start at start
    t=start-bd
    for m,d in MEL:
        lead(m+tr,t,d*bd,bell=bell); t+=d*bd
    for b,(r,ch) in enumerate(CH):
        groove(start+b*3*bd,r,ch,tr)
    crash(start,.10)
v1=t0+6*bd+bd   # pickup sits in last intro beat
verse(v1,0,False)
v2=v1+24*bd+bd
verse(v2,2,True)
end=v2+24*bd
# ta-da ending
for m in [65+2,69+2,72+2,77+2]: 
    n=int(2.5*SR); add(saw(m2f(m),n,6)*env(n,.01,.3,.5,.9),end,.12)
bass(53+2-12,end,.5); kick(end,1.0); crash(end,.2)
x=mix[:int(TOTAL*SR)]
fade=int(.6*SR); x[-fade:]*=np.linspace(1,0,fade)
x/=np.max(np.abs(x))*1.12
st=np.stack([x,x],1)
# tiny stereo widening on shaker/claps skipped; write
w=wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((st*32767).astype('<i2').tobytes()); w.close()
print('bpm',60/bd)
