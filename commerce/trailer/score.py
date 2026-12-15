"""Mix narration and a short physical click at each browser interaction."""
from pathlib import Path
import json
import numpy as np
from scipy import signal
import soundfile as sf
rate=48000
rng=np.random.default_rng(5)
starts=[.2,2.55,7,10.9,14.3,19.3,23.2]
D=24.6
base=np.zeros(round(rate*D))
def put(track,at,source):
    i=round(at*rate)
    track[i:i+len(source)]+=source
for i,t in enumerate(starts):
    x,r=sf.read(f'walk-{i}.wav')
    x=signal.resample_poly(x,rate,r)
    x=signal.sosfilt(signal.butter(2,70,'highpass',fs=rate,output='sos'),x)
    put(base,t,x*.14/np.sqrt(np.mean(x*x)))
for edit in ['phone','desktop']:
    mix=base.copy()
    data=json.loads(Path(f'../video/{edit}/track.json').read_text())
    for move in data['moves']:
        if move['click']:
            t=np.arange(4200)/rate
            for off,hz,a in [(0,1020,.065),(.039,1460,.035)]:
                x=(np.sin(t*2*np.pi*hz)+.8*np.sin(t*2*np.pi*hz*.44)+rng.normal(size=len(t))*.31)*np.exp(-t*135)
                put(mix,move['t']+off,x*a)
    # Kept very low, so speech and actions lead the recording.
    for n,ns in enumerate([[196,246.94,369.99],[220,261.63,329.63],[164.81,196,293.66],[174.61,220,261.63]]*3):
        for j in range(8):
            at=n*3+j*.375
            if at>D-.9:break
            t=np.arange(round(.85*rate))/rate
            f=(ns[[0,1,2,1,0,2,1,2][j]]*(.5 if j in (0,4) else 1))
            x=(np.sin(2*np.pi*t*f)+.23*np.sin(4*np.pi*t*f))*np.minimum(1,t/.011)*np.exp(-t*(5 if j%4==0 else 8))
            put(mix,at,x*(.018 if j%4==0 else .009))
    sf.write(edit+'.wav',np.tanh(mix*1.08)*.96,rate)
