---
name: motion-graphics-local
description: Render animated titles and lower thirds as transparent overlays or standalone clips for video editing. Use for reusable text graphics that need a local file with an editable duration, frame size, and frame rate.
---

# Local motion graphics

Run `tools/motion-graphics/render.py` through `tools/python/python.cmd`. Follow [the tool README](../../../tools/motion-graphics/README.md) for output formats and arguments.

- Match the output dimensions and frame rate to the edit. Export ProRes MOV with alpha for an overlay, or MP4 for a standalone graphic.
- Keep the on-screen wording concise. Check readability at the target frame size and place the overlay where it leaves speaking subjects and existing captions visible.
- Use the local `brief2mp4-local` workflow for custom animated scenes with several visual beats. Use `narration-local` when the graphic follows spoken cues.
