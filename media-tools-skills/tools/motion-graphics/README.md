# Animated titles and lower thirds

Run the renderer from the toolkit root using the shared Python, Pillow, and FFmpeg.

```powershell
& '.\tools\python\python.cmd' '.\tools\motion-graphics\render.py' --title 'Inside a camera lens' --subtitle 'Animated explainer' --output 'D:\Video\lens-title.mov'
```

Use a `.mov` output for ProRes 4444 with transparency or `.mp4` for an opaque video. Select `--layout title` for a centered card. Set `--width 1080 --height 1920` for vertical delivery, and match `--fps` to the edit. The renderer also accepts `--duration`, a hex `--accent`, and an optional local `--font`.

For timed interface graphics, charts, and custom 3D scenes, use the local HyperFrames and Three.js workflow in `tools/brief2mp4-local/` or the portable Blender runtime in `tools/animation-2d/`.
