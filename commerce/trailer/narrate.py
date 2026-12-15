"""Generate the walkthrough narration locally from the audio work directory."""
from kokoro_onnx import Kokoro
import soundfile as sf
import numpy as np
from pathlib import Path
import os,hashlib
K=Kokoro("kokoro.onnx","voices.bin")
voice=os.getenv('NARRATOR','am_michael')
lines=[
"Let's try this with sample data for Native and Caskers.",
"Open Native. Here's the monthly P and L.",
"Expand gross sales to see what each channel brought in.",
"Profit's up, but we're making less per order. Why?",
"Claude points to a drop in average order value.",
"Switch off auto renewals. Repeat drops from forty-nine to thirty-seven percent.",
"Let's close November. One deposit's missing.",
"Tap review gap. That Amazon payout cleared December second.",
"Apply the adjustment. All eight checks pass. Profit stays the same.",
"Export the P and L with every check.",
"Next, I'd check this against your last three closes.",
]
for i,line in enumerate(lines):
    dst=Path(f'walk-{i}.wav')
    key=Path(f'walk-{i}.txt')
    if not dst.exists() or not key.exists() or key.read_text()!=voice+line:
        x,sr=K.create(line,voice=voice,speed=1.04,lang='en-us',sentence_pause=.14,clause_pause=.055)
        x=np.nan_to_num(x)
        x=x/np.max(np.abs(x))*.85
        sf.write(dst,x,sr)
        key.write_text(voice+line)
    print(i,round(sf.info(dst).duration,2),line,flush=True)
