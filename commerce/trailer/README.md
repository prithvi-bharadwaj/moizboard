# Recording the Moizboard walkthrough

The phone and desktop edits each run 39.7 seconds. The script opens the portfolio in Chrome and runs the same workflow in two layouts. It captures browser frames, scroll positions, pointer coordinates and the actual exported reconciliation. The renderer adds the pointer, tap feedback, camera moves, narration and captions. The example reports use Native and Caskers as labels. Every figure is fictional.

1. Run `npm ci` in the standalone repository and `npm run build`. Serve `commerce/dist/showcase` on loopback port 5229. Install Chrome and FFmpeg with libx264.
2. From the repository root, run `node commerce/trailer/capture.mjs`. This writes the captures and export files in `.context/tmp/video`. Install @napi-rs/canvas 1.2.1 in that directory and put the Inter variable TTF from [Google Fonts](https://fonts.google.com/specimen/Inter) in `.context/tmp/Inter.ttf`.
3. In `.context/tmp/audio` use Python 3.12 with kokoro-onnx 0.6.1, scipy, soundfile and numpy. Place [Kokoro v1.0 model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) kokoro-v1.0.int8.onnx and voices-v1.0.bin there as kokoro.onnx and voices.bin. Run `python ../../../commerce/trailer/narrate.py` followed by `python ../../../commerce/trailer/score.py`. The narration uses the am_michael synthetic voice.
4. From the root, run `node commerce/trailer/render.mjs` then repeat with `--vertical`. Add `--preview` to review frames without encoding. Copy both MP4 and JPG pairs from `.context/tmp/video` into `commerce/trailer` and rebuild.
