"""The intro's music and effects, written out as sound: nothing sampled, nothing licensed."""
import numpy as np
SR=44100; LEN=19.5; N=int(SR*LEN)
rng=np.random.default_rng(7)
T=lambda d:np.arange(int(SR*d))/SR
hz=lambda m:440*2**((m-69)/12)
def put(b,at,x,g=1,pan=0):
    i=int(at*SR); x=x[:max(0,N-i)]
    b[i:i+len(x),0]+=x*g*np.cos((pan+1)*np.pi/4)*1.2; b[i:i+len(x),1]+=x*g*np.sin((pan+1)*np.pi/4)*1.2
def soft(x,a=.004,r=.02):
    n,m=int(a*SR),int(r*SR); x=x.copy(); x[:n]*=np.linspace(0,1,n); x[-m:]*=np.linspace(1,0,m); return x
def marimba(m,d=.7):
    t=T(d);f=hz(m); return soft(np.sin(2*np.pi*f*t)*np.exp(-t*6)+.35*np.sin(2*np.pi*4*f*t)*np.exp(-t*22)+.12*np.sin(2*np.pi*10*f*t)*np.exp(-t*50))
def bell(m,d=1.8):
    t=T(d);f=hz(m); return soft(np.sin(2*np.pi*f*t+1.2*np.exp(-t*5)*np.sin(2*np.pi*3.5*f*t))*np.exp(-t*2.6))
def pluck(m,d=.8):
    f=hz(m);p=int(SR/f);n=int(SR*d);x=np.zeros(n);x[:p]=np.convolve(rng.uniform(-1,1,p+5),np.ones(6)/6,'valid')
    for i in range(p+1,n): x[i]=.4975*(x[i-p]+x[i-p-1])
    return soft(x,.002)*2
def bass(m,d=.45):
    t=T(d);f=hz(m); return soft(np.tanh(1.6*np.sin(2*np.pi*f*t))*np.exp(-t*5),.006)
def pad(ms,d):
    t=T(d);x=sum(np.sin(2*np.pi*hz(m)*t*(1+c))+.3*np.sin(4*np.pi*hz(m)*t*(1-c)) for m in ms for c in (-.0016,.0016)); return soft(x/len(ms),.5,.7)
def noise(d,lo,hi):
    X=np.fft.rfft(rng.normal(size=int(SR*d)));F=np.fft.rfftfreq(int(SR*d),1/SR);X[(F<lo)|(F>hi)]=0;x=np.fft.irfft(X,int(SR*d));return x/np.abs(x).max()
def shaker(d=.07): return noise(d,5000,12000)*np.exp(-T(d)*55)
def kick(d=.22): t=T(d); return soft(np.sin(2*np.pi*(48*t+ (110/28)*(1-np.exp(-28*t))))*np.exp(-t*16))
def sweep(f0,f1,d,curve=1): t=T(d);u=(t/d)**curve; return soft(np.sin(2*np.pi*np.cumsum(f0*(f1/f0)**u)/SR),.01,.05)
def whoosh(d,up=True): x=noise(d,300,3500); t=T(d)/d; return x*(np.sin(np.pi*(t if up else 1-t)**1.6)**2)
def make():
    m=np.zeros((N,2)); s=np.zeros((N,2))
    C={'C':(48,55,64,67),'F':(53,57,60,65),'Am':(45,57,60,64),'G':(43,55,59,62),'Fm7':(53,60,64,69),'Dm':(50,57,62,65)}
    for at,c,d in ((0,'C',2.6),(2,'F',2.4),(4,'C',2.4),(6,'Am',2.4),(8,'F',1.4),(9,'G',1.5),(10,'Fm7',2.4),(12,'Am',1.9),(13.5,'Dm',1.5),(14.5,'G',1.5),(15.75,'C',3.6)): put(m,at,pad([x+12 for x in C[c]],d),.045)
    # Night: a music box, half asleep.
    for i,(at,n) in enumerate(((.1,79),(.6,76),(1.1,72),(2.1,77),(2.35,81),(2.6,84),(3.1,81),(3.35,77),(3.6,79))): put(m,at,bell(n),.085,(-.3,.3)[i%2])
    # Running: bass, plucked chords and a tune that steps along.
    prog=[(4,'C'),(5,'C'),(6,'Am'),(7,'Am'),(8,'F'),(9,'G')]
    for at,c in prog:
        r=C[c][0]
        for k,o in ((0,0),(.5,7)): put(m,at+k,bass(r-12+o if r>48 else r+o),.2); put(m,at+k,kick(),.3)
        for k in (.25,.75): 
            for j,n in enumerate(C[c][1:]): put(m,at+k+j*.008,pluck(n+12,.35),.085,.35)
        for k in range(8): put(m,at+k*.125,shaker(),.03 if k%2 else .055,-.35)
    tune=[(4,72),(4.25,76),(4.5,79),(4.75,76),(5,84),(5.5,79),(6,72),(6.25,76),(6.5,81),(6.75,76),(7,84),(7.5,81),(8,77),(8.25,81),(8.5,84),(8.75,81),(9,83),(9.25,86),(9.5,91)]
    for at,n in tune: put(m,at,marimba(n),.2,-.15)
    # Far away: slow rising notes, one for each area.
    for i,n in enumerate((65,69,72,76,79,84,81,76,72,76,79,84)): put(m,10.25+i*.25,bell(n,1.6),.075,np.sin(i)*.6)
    for at,n in ((13.5,74),(13.75,77),(14,81),(14.5,74),(14.75,79),(15,83)): put(m,at,marimba(n,.9),.13)
    # Home: a run up and the last chord.
    for i,n in enumerate((67,71,74,79)): put(m,15.25+i*.125,marimba(n),.2)
    for k in (15.75,16.25,16.75): put(m,k,kick(),.3); put(m,k,bass(48),.18)
    for at,n in ((15.75,84),(16,79),(16.25,84),(16.5,88),(16.75,91)): put(m,at,marimba(n,.9),.2)
    for j,n in enumerate((60,64,67,72,76,79,84)): put(m,17.25+j*.03,pluck(n,2.1),.12,(j-3)/5); put(m,17.25+j*.03,bell(n+12,2.1),.035)
    # What happens on the screen.
    put(s,1.1,sweep(1500,700,.36),.035); t=T(.16); put(s,1.5,soft(np.sin(2*np.pi*(700*t+2600*t**2))*np.exp(-t*18)),.4)
    for at,b in ((2.1,60),(5.3,64),(7.3,67),(9.3,72)): put(s,at,sweep(hz(b),hz(b+12),.2)*np.exp(-T(.2)*6),.22)
    for at in (5,7.1,9.1):
        for j,n in enumerate((88,91,96)): put(s,at+j*.055,bell(n,.9),.07,.3)
    put(s,10.2,whoosh(1.0),.10); 
    for i in range(6): put(s,10.95+i*.18,sweep(500+i*70,900+i*110,.07),.10,np.cos(i))
    put(s,13.0,whoosh(.8,False),.09); t=T(.05); put(s,14.0,noise(.05,900,5000)*np.exp(-t*120),.28); put(s,14.09,noise(.05,500,3000)*np.exp(-t*90),.34); put(s,14.1,bell(79,.8),.06)
    put(s,15.6,sweep(350,1100,.3,1)*np.hanning(int(SR*.3)),.10); put(s,15.4,whoosh(.8),.08)
    for i in range(14): put(s,16.0+i*.09,bell(int(rng.choice([84,88,91,96,98,100])),.6),.022,rng.uniform(-.8,.8))
    # A small room.
    L=int(SR*.9); ir=np.stack([rng.normal(size=L)*np.exp(-np.arange(L)/SR*6.5) for _ in (0,1)],1); ir/=np.sqrt((ir**2).sum(0)); F=2**21
    for b,w in ((m,.13),(s,.12)):
        wet=np.fft.irfft(np.fft.rfft(b,F,axis=0)*np.fft.rfft(ir,F,axis=0),F,axis=0)[:N]; b+=wet*w
    return m,s
if __name__=='__main__':
    import soundfile as sf
    m,s=make(); x=m+s; print('peaks',np.abs(m).max(),np.abs(s).max(),'rms/s',[round(float(np.sqrt((x[int(i*SR):int((i+1)*SR)]**2).mean())),3) for i in range(19)]); sf.write('music.wav',x/np.abs(x).max()*.8,SR)
