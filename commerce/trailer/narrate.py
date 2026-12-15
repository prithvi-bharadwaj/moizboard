"""Generate the walkthrough narration locally from the audio work directory."""
from kokoro_onnx import Kokoro
import soundfile as sf
import numpy as np
from pathlib import Path
import os,hashlib
K=Kokoro("kokoro.onnx","voices.bin")
voice=os.getenv('NARRATOR','am_michael')
lines=[
"Hey Moiz, here's how this works.",
"Tap a brand and you get the tabs. P and L, retention, ads.",
"If you wanna know why profit moved, tap the bridge.",
"If you wanna ask something, just hit Claude.",
"If you wanna see real repeat buyers, switch off auto renewals.",
"Closing the month? Review the gap, apply, export.",
"That's it.",
]
for i,line in enumerate(lines):
    dst=Path(f'walk-{i}.wav')
    key=Path(f'walk-{i}.txt')
    if not dst.exists() or not key.exists() or key.read_text()!=voice+line:
        x,sr=K.create(line,voice=voice,speed=float(os.getenv('SPEED','1.12')),lang='en-us',sentence_pause=.14,clause_pause=.055)
        x=np.nan_to_num(x)
        x=x/np.max(np.abs(x))*.85
        sf.write(dst,x,sr)
        key.write_text(voice+line)
    print(i,round(sf.info(dst).duration,2),line,flush=True)
