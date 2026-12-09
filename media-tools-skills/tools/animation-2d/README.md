# Portable 2D animation tools

Run the following from the media toolkit folder on Windows x64.

```powershell
& ./tools/animation-2d/install-portable.ps1
```

The script downloads official release ZIPs, checks the published SHA-256 for
Blender and Krita, and extracts the programs under this folder's Git-ignored
runtime directory. It can be run again and skips each complete installation. Pass `-Tools Blender52`, `-Tools Blender`, `-Tools Krita`, or `-Tools Rhubarb` to install one package. The default also keeps Blender 4.5 LTS beside Blender 5.2.5 LTS.

| Tool | Executable relative to this folder | Use |
| --- | --- | --- |
| [Blender 4.5 LTS](https://download.blender.org/release/Blender4.5/) | runtime/blender-4.5.17/blender-4.5.17-windows-x64/blender.exe | Existing projects and backward-compatible workflows |
| [Blender 5.2.5 LTS](https://www.blender.org/download/LTS/) | runtime/blender-5.2.5/blender-5.2.5-windows-x64/blender.exe | Current production LTS; required for the added Blender 5.x skill pack |
| [Krita](https://krita.org/en/download/) | runtime/krita-5.3.5/krita-x64-5.3.5/bin/krita.exe | Original characters, mouth drawings and backgrounds |
| [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0) | runtime/rhubarb-1.14.0/Rhubarb-Lip-Sync-1.14.0-Windows/rhubarb.exe | Mouth cues from speech |

## Working with local audio

Use the Church-provided MP3 approved for the intended ad. Keep the original in
the external project folder and import a copy into Blender's Video Sequencer.
Place dialogue on its own track so it can be heard clearly over the music.
Use the existing [media lab](../media-lab/README.md) or FFmpeg for conversion
and mixing. Provide Rhubarb with isolated WAV dialogue, with no music:

```powershell
ffmpeg -i dialogue-source.mp3 -ac 1 -ar 16000 dialogue.wav
& ./tools/animation-2d/runtime/rhubarb-1.14.0/Rhubarb-Lip-Sync-1.14.0-Windows/rhubarb.exe -r phonetic -f json -o mouth-cues.json dialogue.wav
```

Use FFmpeg from PATH or the toolkit's bundled executable. Review the JSON
timing against the Taglish recording, then key the matching mouth drawings in
Blender. The cue file alone does not rig or animate a character.

DaVinci Resolve and Cartoon Animator are optional desktop installations.
The bundled FFmpeg and Blender can handle the first ad's audio and final edit.

## Shared character assets

Reusable Blender characters are cataloged at [the shared library](../../assets/characters/) with editable `.blend` files, previews, and wardrobe/provenance notes. Check the library before modeling another character. For character-specific workflows, see [Blender characters and reusable assets](../../.agents/skills/blender-characters-local/SKILL.md).
