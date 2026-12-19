# Capabilities and status

This is a living inventory, based on repository inspection on 2026-12-19. **Unverified** means code exists but a successful build and end-to-end test have not been established.

| Capability | Current evidence | Status |
| --- | --- | --- |
| Multitrack timeline, clip selection, trimming and splitting | Timeline components, editor commands | Implemented in code; integration verification pending |
| Add editable text clip | `commands.addTextClip`, preview `+ Text` | Implemented in code; unverified |
| Text properties | Inspector `TextControl` for text, font size, color, weight and alignment | Implemented in code; unverified |
| Double-click/tap text to edit in preview | `PreviewSelectionOverlay`, Save/Cancel dialog | Implemented; UI verification pending |
| Context-sensitive right inspector | `InspectorPanel`, timeline/preview shared selection | Desktop dock, compact drawer and touch controls; build and selection logic tested |
| Click/tap visual layers, drag, pinch and twist | `PreviewSelectionOverlay`, shared timeline selection | Selection/gesture logic tested; real-time Electron and Surface testing pending |
| Text duration resize by dragging timeline edges | Existing timeline trim infrastructure | Needs text-specific end-to-end verification |
| Keyframe position, scale, rotation and opacity | `ItemKeyframes`, `TimelineComposition` | Implemented in code; unverified |
| Captions and transcript editing | Caption editor and timeline tools | Implemented in code; unverified |
| Agent edit commands and preview inspection | External agent bridge and MCP tool dispatch | Implemented in code; command coverage varies |
| Agent footer progress | Broker and chat tool lifecycle, per-project history | Running, queued, completed, failed and timed-out logs; indeterminate progress |
| Live preview of agent edits | `showEdits` after commands | Partial; intermediate frames not guaranteed |
| AI subject removal | `remove_background`, local U2-NetP | Optional Python/model; inference and app export not yet verified |
| Motion tracking | `track_motion`, template matching to overlay keyframes | Synthetic translation test passed; occlusion/scale tracking not supported |
| Continuous speed curve | `set_continuous_speed_curve`, timestamp retiming | Synthetic video/audio test passed; no optical flow |
| Optical-flow interpolation | Roadmap | Planned |

## Planned milestones

1. Stabilize touch transforms, accurate layer selection and preview updates.
2. Complete editable text workflow: insert, resize, move, style, animate, preview and export.
3. Verify all manual timeline actions and touch/mouse parity.
4. Add robust transitions, effects, audio and export workflows.
5. Provide complete MCP action coverage, per-project isolation, cancellation, audit history and live edit feedback.
6. Add automated tests, integration checks and capability-level documentation.

Update this inventory whenever a feature is tested or changed.
