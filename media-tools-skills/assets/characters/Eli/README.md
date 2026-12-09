# Eli — storybook boy character

A new, separate child character based on Robel's supplied storybook reference. Eli is designed as a soft, polished storybook 3D boy, not a Roblox avatar. His design has warm medium-brown skin, layered dark swept hair, a forest-green long-sleeve hoodie, full-length khaki trousers, and closed cream sneakers. The outfit is modest and covers arms and legs.

## Files

- `Eli_Storybook_Boy.blend` — editable Blender scene, built and saved in Blender 5.2.5 LTS.
- `Eli_Storybook_Boy_Preview.png` — full-body still preview.
- `build_eli_character.py` — procedural rebuild source; Blender's bundled Python (`bpy`) is required.
- `reference-storybook-boy.webp` — user-provided visual reference, retained locally with this asset.

## Scene contents and handoff

The character is grouped in `CHARACTER - Eli`. Preview lighting, camera, and floor are isolated in `PREVIEW STAGE - hide for scene use`. The scene includes a named child armature in a neutral pose for future rigging work. Current body meshes are separate modeled parts and are **not yet skinned/weight-painted** to the armature; no animation actions are included. Treat this as an editable still-character base, not a production animation rig.

## Provenance

Original procedural model created for the Everyday Crossroads reusable character library from the user-supplied image reference. No external character model or downloaded mesh is used. Keep this folder as a separate character; it does not replace Maya, Leah, or Noah.
