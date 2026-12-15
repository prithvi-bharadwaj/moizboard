"""Narration for the two Daybook edits. Run inside the audio work directory."""
from kokoro_onnx import Kokoro
import soundfile as sf
import numpy as np
from pathlib import Path
import os
K=Kokoro("kokoro.onnx","voices.bin")
voice=os.getenv('NARRATOR','am_michael')
lines=[
"Sales up thirty-four percent. Profit down twenty-four grand.",
"Daybook compares three brands on one P and L.",
"Your morning brief flags a spike in refunds.",
"Remove auto renewals. Repeat drops twelve points.",
"Claude explains the drop in contribution per order.",
"Match Shopify and Amazon to the bank. Trace a payout gap to December.",
"Rush one order. Avoid six days out of stock.",
"See thirteen weeks of cash, including freight.",
"Compare store velocity and margins after deductions.",
"Next, I'd connect your accounts, replay three monthly closes, and send exceptions straight to your phone.",
]
for i,line in enumerate(lines):
    dst=Path(f'{voice}-{i}.wav')
    if not dst.exists():
        x,sr=K.create(line,voice=voice,speed=1.08,lang='en-us',sentence_pause=.10,clause_pause=.04)
        x=np.nan_to_num(x)
        x=x/np.max(np.abs(x))*.85
        sf.write(dst,x,sr)
    print(i,round(sf.info(dst).duration,2),line,flush=True)
