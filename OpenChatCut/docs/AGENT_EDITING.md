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

These controls are also available in the manual editor. Composited clips use a dissolve fallback instead of raw-pixel shader transitions that would ignore their edits. Automatic subject segmentation, motion tracking, smooth speed curves and physical touchscreen/export verification remain separate work.


## Stabilization and stepped speed profiles

- `stabilize_clip` with `action:"apply"` and optional `strength:"light"|"medium"|"strong"` runs the local FFmpeg deshake filter on an uploaded video. `action:"clear"` restores the original picture. The generated silent visual proxy preserves original audio and timeline timing. Long source videos may exceed the command's processing timeout. This is camera-shake reduction, not subject tracking.
- `set_clip_speed_profile` accepts 2–32 ordered local-frame/rate pairs starting at frame zero. It splits the original clip at those boundaries and retimes the segments as one undoable transaction, returning their IDs. This is a stepped ramp rather than a continuous interpolation. Apply before animation/transcription or transitions. The manual speed inspector includes a fast–slow–fast preset.
- Touch timelines now expose wider trim handles on coarse pointers and cancel incomplete drags on pointer cancellation.
