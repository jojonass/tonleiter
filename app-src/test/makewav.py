import numpy as np, wave, sys, json
sr=48000
def tone(m, dur, amp=0.22, seed=0):
    rng=np.random.default_rng(seed+m)
    f0=440*2**((m-69)/12); B=0.00025 if m<48 else 0.0006
    n=int(dur*sr); t=np.arange(n)/sr; out=np.zeros(n)
    H=min(25,int(8000/f0))
    for h in range(1,H+1):
        fh=h*f0*np.sqrt(1+B*h*h); a=amp/h**1.1*(0.7+0.6*rng.random())
        if h==1 and m<45: a*=0.35
        tau=(1.6 if m<50 else 0.9)/h**0.6
        out+=a*np.exp(-t/tau)*np.sin(2*np.pi*fh*t+rng.random()*6.28)
    out*=np.minimum(1,t/0.004)
    rel=int(0.08*sr); out[-rel:]*=np.linspace(1,0,rel)
    k=int(0.02*sr); out[:k]+=amp*0.15*(rng.random(k)*2-1)*np.exp(-np.arange(k)/(0.004*sr))
    return out
def render(events, total):
    y=np.zeros(int(total*sr))
    for (m,t,d,a) in events:
        s=tone(m,d,a); i=int(t*sr); y[i:i+len(s)]+=s[:len(y)-i]
    # Schroeder reverb + room noise + 50 Hz hum
    combs=[0.0297,0.0371,0.0411,0.0437]; wet=np.zeros_like(y)
    for d in combs:
        D=int(d*sr); buf=y.copy()
        for k in range(1,12): buf[D*k:]+=y[:len(y)-D*k]*0.78**k
        wet+=buf
    y=y+0.25*wet/4
    t=np.arange(len(y))/sr
    y+=0.003*np.random.default_rng(1).standard_normal(len(y))+0.003*np.sin(2*np.pi*50*t)
    y*=0.7/np.max(np.abs(y))
    return y
def write(path,y):
    w=wave.open(path,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((y*32767).astype(np.int16).tobytes()); w.close()
seq=json.loads(sys.argv[1]); beat=float(sys.argv[2]); out=sys.argv[3]
ev=[]; t=float(sys.argv[4]) if len(sys.argv)>4 else 2.0
for item in seq:  # [ [midis...], beats ]
    ms, b = item
    for m in ms: ev.append((m, t, b*beat+0.05, 0.22 if len(ms)==1 else 0.16))
    t+=b*beat
write(out, render(ev, t+2.0)); print(out, round(t+2,1),'s')
