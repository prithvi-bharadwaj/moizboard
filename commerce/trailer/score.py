"""Original 150 BPM stereo score and precisely timed narration. No samples."""
import numpy as np
from scipy import signal
import soundfile as sf
import subprocess
from pathlib import Path
R=48000
duration=38.4
rng=np.random.default_rng(825)
tape=np.zeros((round(R*duration),2))
def sec(dt): return np.arange(round(R*dt))/R
def put(at,a,pan=0):
    n=round(at*R)
    if n<0:a=a[-n:];n=0
    y=a[:max(0,len(tape)-n)]
    if len(y): tape[n:n+len(y)]+=y[:,None]*np.sqrt([1-pan,1+pan])
def s(x):return np.sin(2*np.pi*x)
def filtered(a,f,kind):return signal.sosfilt(signal.butter(2,f,btype=kind,fs=R,output='sos'),a)
def noise(t,f):return filtered(rng.normal(size=len(t)),f,'highpass')
def hit(at,gain=1):
    t=sec(.59)
    put(at,gain*(.53*s(50*t+2.8*(1-np.exp(-44*t)))*np.exp(-9*t)+.08*noise(t,2000)*np.exp(-220*t)))
def swell(at,length,gain):
    t=sec(length)
    for pan in [-.65,.65]:
        put(at-length,filtered(noise(t,420),2800,'lowpass')*(t/length)**3*gain,pan)
    t=sec(.55)
    put(at,.10*gain*noise(t,3500)*np.exp(-10*t))
def blip(at,pitch=1175,gain=.07):
    t=sec(.19)
    put(at,gain*(s(pitch*t)+.34*s(pitch*2*t))*np.exp(-40*t))
def stab(at,f,gain,dt):
    t=sec(dt)
    q=2*np.pi*t*f
    env=np.minimum(1,t/.006)*np.minimum(1,(dt-t)/.05)*np.exp(-2*t)
    for detune,pan in [(.997,-.74),(1.002,.74)]:
        y=np.sin(q*detune)+.35*np.sin(2*q*detune)+.20*np.sin(3*q*detune)
        put(at,env*gain*np.tanh(y*1.8),pan)
def drop(at,g):
    t=sec(1.3)
    put(at,g*(s(34*t+8*(1-np.exp(-5*t)))+.17*s(69*t))*np.exp(-3.4*t))
    for pan in [-.8,.8]:
        put(at,g*.23*filtered(noise(t,200),1500,'lowpass')*np.exp(-4*t),pan)
# Syncopated bass, metallic percussion, staccato strings and off-beat synth echoes.
for b in range(24):
    start=b*1.6
    f=[55,55,43.65,49,55,55,43.65,49,55,65.41,43.65,49,55,55,65.41,49,43.65,49,55,55,43.65,49,51.91,55][b]
    if b in [0,1,19,23]:
        stab(start,f,.064,1.5)
        continue
    if b in [9,12,18,22]:swell(start+1.6,1.13,.21)
    pattern=[0,.6,.8,1.4] if b%2==0 else [0,.3,.6,.8,1.1,1.4]
    for a in pattern:
        if b==2 and a<.8:continue
        hit(start+a,.62 if a%0.8==0 else .42)
        stab(start+a,f,.097,.20 if a==0 else .132)
    for i in range(8):
        x=start+i*.2
        t=sec(.106)
        put(x,noise(t,6900)*(.039 if i%2 else .021)*np.exp(-64*t),(-1)**i*.4)
        if i in (2,6):
            t=sec(.24)
            put(x,(.092*filtered(noise(t,900),7100,'lowpass')+.069*s(206*t))*np.exp(-22*t))
        if b>=4 and b!=10:
            note=f*2*[2,3,4,3,2,3,4,6][i]
            stab(x,note,.019 if i%2 else .026,.137)
            stab(x+.285,note,.009,.12)
    if b>=12:stab(start,2*f,.032,1.53)
for at in [0,2,4,6.8,9.6,12.8,16,20.8,24,26.8,30.4,32,33.6,35.2,36.8]:
    hit(at,.78);drop(at,.30)
    if at>0:swell(at,.32,.26)
for at in [1.2,5.4,7.9,10.6,13.5,17.1,18.8,21.7,24.8,27.6,31.9,33.5,35.1]:
    blip(at,1109);blip(at+.066,1661,.047)
for j,n in enumerate([220,330,440,554.37,659.25,880]):
    stab(36.8+j*.052,n,.052,1.25)
t=sec(duration)
beds=tape.copy()
tape.fill(0)
times=[0,4,6.8,9.6,12.8,16,20.8,24,26.8,30.4,36.8]
for i,(a,b) in enumerate(zip(times,times[1:])):
    name='am_michael-%s.wav'%i
    speed=max(1.0,sf.info(name).duration/(b-a-.14))
    data=subprocess.check_output(['ffmpeg','-v','error','-i',name,'-af',f'atempo={speed},highpass=f=78,equalizer=f=3200:t=q:w=1:g=2.2,acompressor=threshold=0.09:ratio=3:attack=4:release=100','-ar',str(R),'-f','f32le','-'])
    v=np.frombuffer(data,dtype='float32')
    put(a+.053,v*.16/np.sqrt(np.mean(v**2)))
spoken=tape[:,0]
duck=signal.sosfilt(signal.butter(2,5,fs=R,output='sos'),np.abs(spoken))
level=np.clip(1.02-np.roll(duck,-int(.04*R))*3.8,.52,1)
mix=tape+beds*level[:,None]*.75
mix=np.tanh(mix*1.34)*.94*np.clip((duration-t)*2.5,0,1)[:,None]
sf.write('soundtrack.wav',mix,R)
