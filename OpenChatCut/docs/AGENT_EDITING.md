# AI agent editing guide — Codex and Claude Code

OpenChatCut exposes an external-agent bridge for editing a live project through MCP. Agents should use **registered tool schemas** from the connected editor as the authoritative list of available actions. This document is a guide, not a substitute for tool discovery.

## Recommended agent workflow

1. Connect to the running OpenChatCut editor and confirm the intended project and timeline.
2. Discover available tools and read the current timeline before editing.
3. Identify clips by stable IDs, track and frame ranges; never assume a clip's index is stable after a split.
4. Apply the smallest required edit through a registered tool. Do not invent tool names or arguments.
5. Inspect the returned result and timeline; use `live_preview` or the available preview capture tool when needed.
6. Confirm that the edit was saved and that the preview and exported output match before declaring completion.
7. If a tool fails, report the error; do not claim success because a status animation appeared.

## Agent status footer

The bridge has an `agent_progress` tool accepting `{ "message": "Adding text", "phase": "working" }`, where `phase` is `working`, `done`, or `error`. A completion message uses `"phase": "done"`. The bridge also automatically shows activity for many mutating commands.

The footer's animated bar is **indeterminate**: it does not indicate a numerical percentage. A completed command can trigger timeline change visualization, but continuous intermediate video frames are not guaranteed.

## Current bridge operations

The code includes `live_preview` (actions `status`, `play`, `pause`, `demo`), a preview capture tool, `attach_local_captions`, and title/layer editing helpers. Additional tools come from `TOOL_SCHEMAS`; discover them from the active editor rather than guessing their signatures.

## Safety and limitations

- Do not modify another open project; verify project and timeline identity.
- Avoid overlapping agent writes until project isolation and command cancellation are verified.
- Distinguish read-only calls from mutating calls.
- Re-read state after a split or multi-step edit.
- Do not imply that progress messages are proof of a saved or rendered result.
- Human editing and AI editing must operate on the same editable timeline objects.

## Precise clip editing

- `read_timeline` returns the active sequence ID, canvas dimensions, clip types, exclusive end frames, source in-points, speed, transforms, filters and keyframes.
- `split_item` accepts an absolute timeline frame and returns `leftItemId` and `rightItemId`. Use the appropriate returned ID to change only one segment.
- `set_clip_transform` sets position (percent of canvas), scale (1 = original size), and rotation in degrees. It rejects locked clips and properties already animated.
- `animate_clip` sets one or more local-frame keyframe curves as one undoable edit. Example: `{"itemId":"<rightItemId>","curves":{"scale":[{"frame":0,"value":1},{"frame":29,"value":1.4,"easing":"easeInOut"}]}}`. The frame range must fit the clip. Use `replace:false` to merge with existing curves.
- `add_text_clip` creates and selects a text overlay, returning its ID. Specify `text`, `startFrame`, `durationInFrames`, and optionally font, outline, shadow, entrance (fade, slide, zoom, typewriter), or exit (fade, slide, zoom). The text is editable in the inspector and preview.

A timeout before dispatch cancels that queued command. A timeout after dispatch does not guarantee cancellation: read the timeline before retrying.

## Command activity history

Every MCP tool invocation is recorded by the broker, including project-control tools, reads, preview captures, queued edits, success, errors and timeouts. Open **Activity** in the editor footer to see command name, source, timestamps, duration and final state. The footer shows the currently running/queued command and an indeterminate animated line. The built-in AI chat records each actual tool execution too; a completed draft command is not an applied proposal. The editor keeps the latest 200 completed entries (plus active entries) per project in local browser storage. Tool arguments and results are not stored in this history; `agent_progress` may explicitly attach a short status message. Asynchronous job submission completion means the submission command returned, not that rendering or generation has finished; use the corresponding tracking tool.

## Compositing, presets and audio

- `set_clip_appearance`: non-destructive crop (four margins in canvas percent), masks (ellipse with feather/inversion or hard rectangle), flip, blend mode, static opacity, hue, brightness, contrast, saturation, blur, grayscale and sepia. Send `crop:null` or `mask:null` to clear. Example: `{"itemId":"clip-id","appearance":{"crop":{"left":10,"right":10},"blendMode":"screen","opacity":0.8}}`.
- `set_chroma_key`: green-screen or uniform-color removal for video/image clips; configurable `color`, `similarity`, `smoothness`, `spill`. `enabled:false` removes the effect. This is not automatic subject segmentation.
- `apply_clip_animation`: fade-in/out, slide-in/out, zoom-in/out, bounce-in, pulse, spin-in. Duration uses local frames; existing affected curves require `replace:true`. Presets become editable keyframes.
- `add_sticker`: editable built-in symbol sticker (star, heart, sparkle, arrow, check, music, sun, lightning, circle, diamond), with start, duration, color and size. Custom images can be imported and placed with `edit_item`.
- `set_clip_speed`: constant playback speed for video or untranscribed audio; preserves source span and ripples the same track.
- `set_clip_audio`: volume and clip fades. Video fades affect both picture and audio.

These controls are also available in the manual editor. Composited clips use a dissolve fallback instead of raw-pixel shader transitions that would ignore their edits. See the advanced local processing commands below. Physical touchscreen/export verification remains separate work.


## Stabilization and stepped speed profiles

- `stabilize_clip` with `action:"apply"` and optional `strength:"light"|"medium"|"strong"` runs the local FFmpeg deshake filter on an uploaded video. `action:"clear"` restores the original picture. The generated silent visual proxy preserves original audio and timeline timing. Long source videos may exceed the command's processing timeout. This is camera-shake reduction, not subject tracking.
- `set_clip_speed_profile` accepts 2–32 ordered local-frame/rate pairs starting at frame zero. It splits the original clip at those boundaries and retimes the segments as one undoable transaction, returning their IDs. This is a stepped ramp rather than a continuous interpolation. Apply before animation/transcription or transitions. The manual speed inspector includes a fast–slow–fast preset.
- Touch timelines now expose wider trim handles on coarse pointers and cancel incomplete drags on pointer cancellation.

## Advanced local media processing

All three commands are registered in the editor tool catalog for Codex, Claude Code and the built-in chat. Call `read_timeline` first for exact clip IDs. The shared footer records running, success and failure; these synchronous jobs have a 145-second worker deadline. No fake progress percentage is reported. A concurrent advanced job is rejected rather than competing for memory.

Install Python (3.11 or 3.12 recommended), FFmpeg and FFprobe on PATH, plus:

```sh
python -m pip install "rembg[cpu]" numpy Pillow
```

If using a virtual environment, set `OPENCHATCUT_PYTHON` to its Python executable before launching the desktop app. Provision the model in that environment before editing: `python -c "from rembg import new_session; new_session('u2netp')"`. Initial model download requires Internet; subsequent processing is local. Dependencies and model weights are not bundled.

- **`remove_background`**: `{"itemId":"clip-id","action":"apply"}` (or `"clear"`). Uses U2-NetP subject segmentation for images and video, no green screen required. Produces PNG or transparent VP9 visual media; original source/audio remain. Video is limited to 300 full-source frames at timeline FPS; per-frame inference can flicker and may time out. Use a short uploaded source. Do not stack with stabilization, WebGL effects or transcript edits.
- **`set_continuous_speed_curve`**: `{"itemId":"clip-id","action":"apply","knots":[{"position":0,"rate":2},{"position":0.5,"rate":0.5},{"position":1,"rate":2}]}`. Position is normalized source time, not output time. Provide 2–16 strictly increasing knots spanning 0–1; rates 0.1–8. Produces a single retimed video file with continuously integrated timestamps, frame sampling at project FPS (not optical-flow interpolation), and pitch-preserving audio approximated with short tempo segments. Same-track later clips ripple. Source span max 120s, output max 180s. Apply before animation, transitions, fades, transcription and proxy processing. `action:"clear"` restores the original media and speed if the rendered clip remains full-length, untrimmed and 1x; otherwise use Undo or reinsert the original. Source media is never overwritten.
- **`track_motion`**: `{"itemId":"video-id","targetItemId":"overlay-id","region":{"x":0.3,"y":0.3,"width":0.2,"height":0.2},"stride":2,"confidence":0.65}`. The overlay must be an unlocked visual item on a separate track with the same start and duration. Place it above the video and position it initially. Tracking uses normalized template correlation on sampled source frames, creates editable linear x/y keyframes, and stops below the confidence threshold. Set `allowPartial:true` only if a partial path is acceptable and `replace:true` to overwrite existing x/y keyframes. Not object re-identification, rotation/scale tracking or an occlusion-aware AI tracker. Requires untransformed normal-speed source; max 300 samples.

Synthetic processor checks: `python server/workers/verify-advanced-edit.py`. These verify retimed video/audio duration, a translating textured target, and VP9 alpha codec preservation; they do not verify segmentation inference or Electron export.
