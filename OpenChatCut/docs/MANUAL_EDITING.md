# Manual editing guide

## Add and edit text

1. Open a project in the editor and position the playhead.
2. Select **+ Text** in the preview header. The editor calls `addTextClip` at the current frame with an initial three-second duration.
3. Select the new text clip in the timeline.
4. In the Inspector, change text, font size, color, alignment and weight.
5. Double-click selected text in the preview to open the inline text editor. Press **Ctrl+Enter** to save, or click outside. This newly added path still needs UI verification.
6. Use the timeline's trim and move controls to adjust the clip's duration and placement. Verify the exact text-clip behavior before relying on it in production.

Text stays editable in the project, rather than being flattened into an image.

## Touch preview

With a supported visual clip selected and active at the playhead, drag to reposition, pinch with two pointers to scale and twist to rotate. The code commits a transform on gesture completion. The preview interaction is under active development and has not yet been tested on a Surface device.

## Keyframes and animation

The editor data model supports position, scale, rotation and opacity keyframes. Use the selected clip's Inspector keyframe controls where available. Entrance/exit text animation presets and complete touch parity remain development targets.

## Troubleshooting

If text is not visible, confirm the playhead falls within the clip duration, that its track is visible, and that the clip is on a suitable visual track. If preview editing conflicts with captions or touch gestures, use the Inspector text field until the interaction is verified.

## Advanced editing

In the Inspector, select an uploaded image or video. **AI remove background** creates a transparent subject proxy; **Restore background** restores the picture. For video, enter continuous speed knots as comma-separated position:rate values (e.g. `0:2, 0.5:0.5, 1:2`) and choose **Render continuous curve**. You can restore the original speed before trimming or further retiming.

For motion tracking, add a visual overlay on a higher track, align its start and duration with the source video, then select the video. Choose the overlay and enter the normalized source region (x, y, width, height). Position the overlay at the initial target first. Press **Track motion**; the generated x/y keyframes are editable. If tracking loses confidence, no changes are applied.

All three operations show a running state and final result in the footer Activity history. For prerequisites, constraints and agent command examples, see [Agent editing](AGENT_EDITING.md#advanced-local-media-processing).
