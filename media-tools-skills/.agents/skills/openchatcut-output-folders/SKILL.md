---
name: openchatcut-output-folders
description: Organize reusable OpenChatCut project media and finished exports with the Output folder picker and the My Media library.
---

# OpenChatCut output folders

Use **Projects → Output folder → Choose folder → Save** to assign a parent folder. The editor stores editable project data in **Projects/**, reusable media in **Assets/** (with new generated files grouped by engine), and finished video, audio, subtitle, FCPXML, and motion graphic exports in **Exports/**. Restart after changing the Projects path so the editor can copy and merge the existing project data.

1. Verify the active project and list its media pool before generating or importing a duplicate.
2. Use the editor's import and generation tools to register files in **My Media**. Use **Voice** for narration and dialogue, **Audio** for music and sound effects, **Images** for artwork and backgrounds, **Video** for footage and generated clips, and **Motion Graphics** for editable code-backed graphics.
3. Use `manage_media_pool` to create or reuse those project folders and move the asset IDs into them. Name reusable assets clearly, for example `Juan Tamad - Tagalog Narration`.
4. These category folders are in the project library. The app manages the physical storage under **Assets/** and keeps stable `/media/uploads/…` links. Import files created by an external local tool through the editor so they become library assets.
5. For a requested finished export, use the editor export workflow and report the saved path. Live timeline edits and preview playback need no export.

## Use the start page's selected output folder

- Before each export, read the current Output folder selection on the OpenChatCut Projects start page or its saved folder settings.
- Treat the saved selection as authoritative. It may change between sessions. Never hardcode a previous folder or assume the repository's output directory.
- The picker assigns Projects, Assets and Exports beneath the chosen root. Use the saved EXPORT_DIR for finished files and the corresponding configured folders for project data and assets.
- Verify the destination before rendering. If the picker has no saved selection, use the start page picker and Save with the user before choosing a destination.
- If a local fallback renderer writes elsewhere, place its finished files in a new project folder under the saved EXPORT_DIR and verify the files there. Preserve existing files and source media.
- Report the actual saved paths.
