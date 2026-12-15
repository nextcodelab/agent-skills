---
name: whisper-original-ratio-clipping
description: Find and cut strong short moments from long-form video using local Whisper transcription, preserving source aspect ratio when requested.
---

# Whisper Original-Ratio Clipping

Use when editing long-form video into short clips and the brief calls for source-ratio exports or raw clips.

## Workflow

1. Read the client brief and inspect the source with the toolkit ffprobe. Treat brief timestamps as candidates and verify them against the full-source transcript.
2. Transcribe locally with the bundled Whisper executable and model. Extract audio to a temporary or project work folder first when Whisper cannot decode the media container directly. Do not send media or transcripts to hosted services.
3. Review the transcript across the full source. Select distinct moments with natural spoken openings and complete thoughts. Confirm boundaries against transcript timings and source playback.
4. Follow the current brief for aspect ratio. If it requests the original ratio, trim without cropping or reframing. Keep source audio. Add no captions, hooks, graphics, music, or effects when raw clips are requested.
5. Export each selected clip separately to the project output folder. Keep final client exports out of reusable assets.
6. Create a report with source timestamps, duration, selection reason, and filename. Put hook ideas in the report only unless the client asks to include them in the video.
7. Validate exports with ffprobe for dimensions, duration, frame rate, codecs, and audio. Inspect representative frames and listen to samples before delivery.

## Local tools

- Whisper CLI at tools/captioning/whisper-cli.cmd
- English model at tools/captioning/models/ggml-small.en.bin
- Multilingual model at tools/captioning/models/ggml-small.bin
- FFmpeg and ffprobe under tools/ffmpeg/bin/

Keep the source unchanged. Use a new working folder and preserve prior exports unless the user asks to replace them.

