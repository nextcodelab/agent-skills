---
name: narration-local
description: Generate offline narration, multilingual voiceovers, and scenes with multiple speaking voices for a video. Use when producing narrator tracks, character dialogue, dubbed lines, or voiceovers from a local recording in the portable media toolkit.
---

# Local video narration

Use `tools/python/python.cmd` and the commands in [the narration tool README](../../../tools/narration/README.md). Run from the toolkit root and save takes in the video project directory.

- Use the full-precision Kokoro packs for their English and Mandarin voices, Piper for numbered English speakers, and Pocket TTS for a local reference voice. Meta MMS supplies Tagalog with the terms listed in the tool README.
- Pass `--model MODEL --list-voices` to `tools/narration/narrate.py` for IDs, names, locales, languages, and documented gender. Add `--json` for machine-readable output. See the tool README for all model IDs and the distinction between a speaker's locale and verified synthesis languages.
- Set `--rate 1.05` for slightly quicker narration or `--pitch -1` for a semitone lower. A multi-voice plan accepts `rate` and `pitch` on each line.
- For several speakers, create a UTF-8 plan for `tools/narration/narrate-batch.py`. Keep one voice and model per character or narrator. Put a new line in the plan when the picture needs a separate timing cue.
- For character casting, start with the [local age and voice auditions](../../../tools/narration/character-voice-auditions.json). They include childlike, adult, and older-sounding deliveries as rate and pitch presets.
- For **Everyday Crossroads**, use Jessica (`kokoro-1.0`, `af_jessica`) as the default female narrator and Liam (`kokoro-1.0`, `am_liam`) as the default male narrator. Follow the [Everyday Crossroads Animation skill](../../../../productions/Everyday%20Crossroads/.agents/skills/everyday-crossroads-animation/SKILL.md) for the approved alternatives.
- Fit shots and captions to the measured durations in `timings.json`. Audition pronunciation and pacing, then regenerate any line that needs a different delivery. Keep the WAV masters for editing.

