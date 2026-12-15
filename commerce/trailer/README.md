# Daybook cuts

The 38.4-second desktop and phone MP4s share an original synthesized score at 150 BPM and an English Kokoro narration. Each 30 fps edit renders its own composition. English captions are in daybook.vtt. Numbers and dashboard panels come from the fictional November report.

For a repeat render on macOS, work from the repository root. Create .context/tmp/audio and .context/tmp/video. Install @napi-rs/canvas 1.2.1 with npm in the video folder. Place the Anton Regular and Inter variable TTFs from [Google Fonts](https://github.com/google/fonts) in .context/tmp as Anton.ttf and Inter.ttf. The editor uses Menlo for labels.

1. Run npm run build and serve commerce/dist/showcase on loopback port 5229. Run `node commerce/trailer/capture.mjs` for the panels.
2. In the audio folder use Python 3.12 with kokoro-onnx 0.6.1, scipy, soundfile and numpy. Place [Kokoro v1.0 model files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) kokoro-v1.0.int8.onnx and voices-v1.0.bin there as kokoro.onnx and voices.bin. Run narrate.py followed by score.py from that directory. Remove cached WAVs when changing the script. FFmpeg with libx264 must be on PATH.
3. From the root, run `TRAILER_URL=moiz.prithvibharadwaj.com node commerce/trailer/render.mjs` then repeat with `--vertical`. Add `--preview` to review keyframes without encoding. Copy both finished MP4s from .context/tmp/video into commerce/trailer and rebuild the public site.
