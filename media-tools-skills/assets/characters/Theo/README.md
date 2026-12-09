# Theo — storybook boy character

Separate reusable character modeled from the user-provided front reference. The front-facing appearance follows the reference: softly rounded young face, chestnut swept hair, mustard-and-navy striped long-sleeve shirt, blue denim overalls with a bib pocket and full-length trouser legs, and red sneakers with light toe caps and laces. Side and back clothing details are guided by the included four-view design sheet.

This is a full editable 3D interpretation. Details hidden in the original single image were designed consistently; they are not claims about unseen source pixels.

## Files

- `Theo_Storybook_Boy.blend` — editable Blender 5.2.5 LTS scene.
- `Theo_Storybook_Boy_Preview.png` — full-body still render.
- `build_theo_character.py` — reproducible procedural Blender builder; run with Blender's bundled `bpy` Python.
- `reference-front.webp` — original user-provided reference.
- `Theo_Turnaround_Guide.png` — generated front/profile/back visual guide based on the reference.

## Scene and limitations

The character meshes are grouped in `CHARACTER - Theo`; the camera, lights, and floor are isolated in `PREVIEW STAGE - hide for scene use`. A named neutral armature is included as a starting point. The meshes are currently separate and are **not yet skinned or weight-painted** to the armature. There are no animation actions. This is ready for further modeling and rigging, not a finished deformation rig.

The design is a hand-built, editable procedural 3D interpretation. It matches the visible reference features and outfit, while hidden views are inferred from the turnaround guide; it is not a pixel-identical reconstruction of an underlying source 3D model.

## Provenance

Original procedural asset created for Everyday Crossroads. The supplied reference and generated turnaround guide are retained in this folder. No downloaded character mesh is used. Theo is an additional character and does not replace Maya, Leah, Noah, or Eli.
