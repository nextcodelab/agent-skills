# Maya — reusable Roblox-inspired character

Original, editable block-style 3D character inspired by the user-provided Roblox avatar reference; this is not an exported marketplace avatar.

## Wardrobe and use
Maya wears a high-neck long-sleeve teal tunic, full-length slate trousers, and closed shoes. Append the `CHARACTER` collection into a Blender scene and hide/remove the optional preview stage. The armature has ready-to-use `Idle_Breath`, `Wave_Hello`, `Talk_Gestures`, and `Walk_Cycle` actions; the NLA editor also contains a short showcase track.

## Files
- `Maya_Roblox_Style_Reusable_Character.blend` — editable Blender scene, rig and materials.
- `Maya_Wave_Preview.png` — full-body PNG preview.
- `Maya_Animation_Showcase.mp4` — silent vertical preview of the sample actions.
- `build_maya_character.py` — saved Blender Python builder for recreating the asset.

The geometry and materials were built locally. The rig uses rigidly parented block parts, so keep bends and gestures moderate to avoid visible gaps at joints. Blender's built-in Python API (`bpy`) drives the builder; no separate Python package is needed for this scene.
