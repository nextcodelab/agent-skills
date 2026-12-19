# Manual editing guide

## Add and edit text

1. Open a project in the editor and position the playhead.
2. Select **+ Text** in the preview header. The editor calls `addTextClip` at the current frame with an initial three-second duration.
3. Select the new text clip in the timeline.
4. In the Inspector, change text, font size, color, alignment and weight.
5. Double-click selected text in the preview to open the inline text editor. Press **Ctrl+Enter** or **Save** to commit, or **Cancel** to discard. Double-tap also opens the editor.
6. Use the timeline's trim and move controls to adjust the clip's duration and placement. Verify the exact text-clip behavior before relying on it in production.

Text stays editable in the project, rather than being flattened into an image.

## Touch preview

Tap or click a visible object to select it, then drag to reposition, pinch with two pointers to scale and twist to rotate. A drag can begin on the same press that selects the clip. Gesture completion commits one undoable transform; cancellation discards the draft. Scene hit targets follow layer stacking and rendered geometry. Hidden or inactive clips are skipped; locked layers can be inspected but not transformed. Semi-transparent pixels and complex masks are selected by their layer bounds rather than per-pixel alpha. Surface device testing is still pending.

## Keyframes and animation

The editor data model supports position, scale, rotation and opacity keyframes. Use the selected clip's Inspector keyframe controls where available. Entrance/exit text animation presets and complete touch parity remain development targets.

## Troubleshooting

If text is not visible, confirm the playhead falls within the clip duration, that its track is visible, and that the clip is on a suitable visual track. If preview editing conflicts with captions or touch gestures, use the Inspector text field until the interaction is verified.

## Advanced editing

In the Inspector, select an uploaded image or video. **AI remove background** creates a transparent subject proxy; **Restore background** restores the picture. For video, enter continuous speed knots as comma-separated position:rate values (e.g. `0:2, 0.5:0.5, 1:2`) and choose **Render continuous curve**. You can restore the original speed before trimming or further retiming.

For motion tracking, add a visual overlay on a higher track, align its start and duration with the source video, then select the video. Choose the overlay and enter the normalized source region (x, y, width, height). Position the overlay at the initial target first. Press **Track motion**; the generated x/y keyframes are editable. If tracking loses confidence, no changes are applied.

All three operations show a running state and final result in the footer Activity history. For prerequisites, constraints and agent command examples, see [Agent editing](AGENT_EDITING.md#advanced-local-media-processing).


## Right-side clip inspector

Select a clip on the timeline or click/tap a visible layer in the preview. Both surfaces share the same selected clip ID. A plain timeline click outside the selected clip's current playhead range seeks to the clicked frame. The preview outlines the active selected layer. The right-side inspector opens on selection and displays only relevant sections: timing and content, transforms, appearance, animation, audio, speed, advanced processing, transitions and fades as appropriate to the selected kind.

Use the section buttons to scroll directly to the controls. The timing fields accept exact frame values; video/audio duration is bounded by the known source span (if unknown, the inspector only allows shortening). Resize the inspector by dragging its left divider. On narrow workspaces it opens as a right-side drawer; hide it with the close button to manipulate the currently selected object without covering the canvas, and reopen with **Properties** or a timeline clip click. Touch devices use larger buttons, fields and slider hit targets. Captions have their own direct-edit overlay; text clips have the regular clip inspector.

Automated checks cover selection order, inactive/hidden/locked layers, fit geometry and drag/pinch/rotation calculations. Live Electron, pen and physical touchscreen verification remain pending.
