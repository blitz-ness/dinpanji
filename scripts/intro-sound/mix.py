"""usage: mix.py out.wav pitch hello=file habit=file ... ; lays the voice over the music and turns the music down under it"""
import sys,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfilt
from music import make,SR,N
AT={'hello':2.2,'habit':4.15,'grow':7.5,'areas':10.75,'yours':13.2,'ready':15.95}
END={'hello':4.0,'habit':7.2,'grow':10.4,'areas':12.95,'yours':15.6,'ready':19.2}
out,p=sys.argv[1],float(sys.argv[2])
v=np.zeros(N)
for a in sys.argv[3:]:
    n,f=a.split('='); x,sr=sf.read(f); x=x.astype('float64')
    # Read as if recorded a little slower: higher and quicker together, a small creature's voice.
    x=resample_poly(x,SR//10,int(round(sr*p/10)))
    x=sosfilt(butter(2,110,'hp',fs=SR,output='sos'),x); x*=.115/np.sqrt(np.mean(x[np.abs(x)>.02*np.abs(x).max()]**2))
    k=int(.008*SR); x[:k]*=np.linspace(0,1,k); x[-4*k:]*=np.linspace(1,0,4*k)
    i=int(AT[n]*SR); e=AT[n]+len(x)/SR; print(n,round(AT[n],2),round(e,2),'LATE' if e>END[n] else ''); v[i:i+len(x)]+=x[:N-i]
v=np.tanh(v*1.5)/1.5
m,s=make()
g=(np.abs(v)>.004).astype(float); w=int(.18*SR); g=np.convolve(np.minimum(1,np.convolve(g,np.ones(w),'same')),np.hanning(w)/np.hanning(w).sum(),'same')
bed=(m*.72+s*.8)*(1-.55*g)[:,None]
x=bed+v[:,None]
x=np.tanh(x/np.abs(x).max()*1.05)*.82
fade=int(.6*SR); x[-fade:]*=np.linspace(1,0,fade)[:,None]
sf.write(out,x,SR)
on=g>.9; print('voice over music dB',round(20*np.log10(np.sqrt((v[on]**2).mean())/np.sqrt((bed[on].mean(1)**2).mean())),1))
