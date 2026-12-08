---
name: wildlife-shorts-local
description: Develop and edit original wildlife and natural-history episodes for a standalone YouTube Shorts or Reels channel. Use for curiosity hooks, science verification, scene-by-scene animation, narration, captions, local renders, and episode review.
---

# Wildlife Shorts

Build each episode around one surprising behavior and one answer the viewer can see or hear. Use reference channels to study story structure and pacing. Create original narration, shots, illustrations, sound design, and channel identity.

## Research and script

1. Pick a specific observable behavior. Verify each factual beat against a primary paper, museum, university, or comparable subject authority. Record the source URL and the exact claim it supports. Mark uncertainty in the narration when the finding is limited to a species, setting, or study.
2. Write two first lines that make the same promise. Start with action, a contradiction, or a concrete question. Give a useful clue early, reveal the mechanism visibly, then end with a payoff that answers the opening. Start with a 25–45 second edit and lengthen it only when the explanation needs more time.
3. Open `references/barn-owl.json` for an original pilot plan. Copy it to the external episode folder. For each timed shot, write what the audience sees, the spoken line, and the source IDs for its claims. Keep reference URLs and asset provenance with the external project. Label illustrative reconstructions where viewers could mistake them for documented footage or recordings.

## Edit locally

1. Check the plan and export a shot list for the editor. From the toolkit root, run the following with the existing local Python runtime:
   ```text
   python tools/wildlife-shorts/episode.py /path/to/episode.json --csv /path/to/external-project/shot-list.csv
   ```
   Omit `--csv` for validation alone. Times are contiguous integer milliseconds from zero. The CSV is an editorial shot list for reference while editing.
2. Use `brief2mp4-local` and the bundled HyperFrames workflow for annotated visuals and motion graphics. Use `animation-2d-local` for layered scenes or locally available Blender when a 3D view explains the mechanism. Use rights-cleared, user-provided, or locally authored visual and audio assets. Apply the workspace's local-only media policy.
3. Record or use supplied narration, then time the cut to the recording. Use local Whisper through `opusclip-local` for final captions, and review species names, line breaks, and readability. Use `professional-local-editing` for the audio mix, FFmpeg finishing, and export checks. Default to vertical 1080 × 1920, 30 fps, H.264/AAC.
4. Check the first frame, the early clue, and the reveal with audio muted. Review the same edit with audio on and check caption safe areas, sourcing, and agreement between the visuals and narration. Keep the editable project and new export beside the source media in the external project folder.
5. Prepare a title, credits, disclosure notes when applicable, and both hooks for review. If the user provides analytics, compare first-seconds retention, completion, and shares across episodes. Change one element between comparable hook tests and record the result.
