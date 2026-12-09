---
name: cinematic-footage-local
description: Edit realistic footage or generated stills offline using camera pushes, pulls, pans, tilts, punch-ins, layered parallax, and motion interpolation. Use for short cinematic shots and landscape or vertical reframes.
---

# Cinematic footage offline

1. Name the subject and the reveal. Use a push toward a story detail, a pull to establish context, or a pan or tilt that follows an action. Trim each shot after the reveal has registered. Keep the source and render a separate file.
2. For a single still or existing shot, use the [Media Lab camera command](../../../tools/media-lab/README.md). Choose a crop bias toward the subject and check the first and last frame in the delivery aspect ratio. A crop move uses the existing view. For depth, separate foreground and background into planes, fill their hidden edges, and use a Blender camera. Use Blender masks and tracking to keep overlays attached to moving subjects.
3. For smoother motion, run bundled RIFE on a single shot, through Video2X from its own folder. Inspect hands, water, and crossing edges for in-between artifacts. Probe both frame counts and duration. Use FFmpeg motion interpolation if Video2X fails or drops frames. Interpolate shot by shot to avoid crossing hard cuts.
4. Use local transitions or compositing only when they serve a cut. For social exports, check phone-size framing and caption safe areas. Apply the [social video policy notes](../../../SOCIAL_VIDEO_POLICIES.md) when realistic generated shots illustrate events.

RIFE synthesizes in-between frames from an existing sequence. For new object or character motion from a still, use layered animation or a separate image-to-video model that has passed a local render test.

For narration B-roll, choose a visual that illustrates the line at the moment it matters. Use a short, clean shot with room for captions. For a generated still or a still-to-video diffusion test, follow the [local diffusion setup and render commands](../../../tools/image-to-video/README.md). Keep the source plate and use the in- and out-points needed by the narration.
