---
name: blender-characters-local
description: Create, inspect, rig, and reuse local Blender character assets for videos. Use when building or adapting a 3D character, checking a Blender model or rig, or managing the shared character library.
---

# Blender characters and reusable assets

## Check the library first

- Read [`assets/README.md`](../../../assets/README.md), then inspect the most relevant folder in `assets/characters/` before creating a new model. Reuse or adapt an existing character when it fits the role and visual style.
- Character folders contain the editable `.blend`, preview, build source when applicable, and a README with wardrobe and provenance. Keep the shared asset library at `media-tools-skills/assets/characters/<Name>/`; keep episode-specific exports in their production folder.
- Keep each character in a named Blender collection, separate from optional preview lights, camera, and stage. Give reusable objects and armature bones clear names.

## Build and prepare characters

- Make a distinct design from the supplied reference; do not extract marketplace avatars or unlicensed models. If using imported assets, verify their license and record source and required attribution in the character README.
- Treat style as character-specific. Do not turn every design into the same block avatar: Maya is Roblox-inspired, while Noah and Leah use a softly rounded storybook style. Apply Roblox proportions only when the request calls for them.
- Follow any project-specific character design skill. For Everyday Crossroads, use the project's modest character guidance and keep full wardrobe continuity across poses and shots.
- Make the model useful to a video artist: clean full-body framing, clear silhouette, separated body parts or a deforming rig, named materials, and an editable Blender scene. Add actions or render an animation preview only when requested; a rigged static asset can be handed off ready for future animation.
- Save a still preview and notes about intended use, appearance, rig controls, actions, source assets, and known limitations. Update the shared asset index after adding or moving a library asset.

## Blender and Python

- Use the toolkit Blender executable in `tools/animation-2d/runtime/` unless a newer version has been adopted and verified for this toolkit. Keep versioned portable installations side by side during evaluation; do not overwrite a working runtime or rewrite source `.blend` files during a compatibility check.
- Use Blender's bundled `bpy` Python for scene creation and Blender automation. Use `tools/python/python.cmd` for separate toolkit scripts when its installed packages support the task; avoid adding a second Python runtime for operations Blender already handles.
- For procedural assets, keep a rebuild script beside the `.blend` and use relative or clearly documented absolute paths. Do not package machine-specific paths as hidden dependencies.
- Open the saved project in Blender and inspect a rendered still before delivery. Preserve the editable source; do not replace it with a flattened render.

Blender scripting reference: [Blender scripting](https://www.blender.org/features/scripting/) and the built-in Python API. The `bpy` module is part of Blender; use it for scene and character creation before adding external Python dependencies.


