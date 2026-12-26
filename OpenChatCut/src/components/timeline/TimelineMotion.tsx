import { useLayoutEffect, useRef } from 'react';
import { trackAlias, trackKind, type TimelineState, type TrackId } from '../../editor/types';
import { dismissEditMotion } from '../../agent/editMotion';
import { HEADER_W, RULER_H, fmt, type Drag } from './timelineUtil';
import './TimelineMotion.css';

type Layout = { state: TimelineState; timeline: string; px: number; drag: Drag | null; lanes: Map<TrackId, Lane> };
type Lane = { y: number; height: number };

export function dragReadout(drag: Drag) {
  const moving = drag.mode === 'move';
  const right = drag.mode === 'trim-right';
  const delta = right ? Math.max(1 - drag.baseDur, drag.deltaF)
    : Math.max(-drag.baseStart, moving ? drag.deltaF : Math.min(drag.baseDur - 1, drag.deltaF));
  const start = drag.baseStart + (right ? 0 : delta);
  const duration = drag.baseDur + (moving ? 0 : right ? delta : -delta);
  return { start, duration, edge: right ? start + duration : start, delta };
}

// Overlay coordinates are in the scrollable lane space. Never transform a real
// clip: its hit targets, trim handles and pointer capture stay frame-accurate.
function paintChanges(layer: HTMLDivElement, prev: Layout, next: Layout) {
  const viewport = layer.closest<HTMLElement>('[data-edit-viewport]');
  if (!viewport || document.hidden || typeof layer.animate !== 'function') return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { scrollLeft, scrollTop, clientWidth, clientHeight } = viewport;
  const past = new Map(prev.state.items.map(item => [item.id, item]));
  let painted = 0;
  for (const item of next.state.items) {
    const old = past.get(item.id);
    if (old && old.track === item.track && old.startFrame === item.startFrame && old.durationInFrames === item.durationInFrames) continue;
    const lane = next.lanes.get(item.track);
    const x = item.startFrame * next.px;
    const w = Math.max(2, item.durationInFrames * next.px);
    if (!lane || x + w < scrollLeft || x > scrollLeft + clientWidth - HEADER_W ||
        lane.y + lane.height < scrollTop || lane.y > scrollTop + clientHeight - RULER_H) continue;
    const outline = document.createElement('div');
    outline.className = 'cc-placement';
    const padding = item.kind === 'video' ? 0 : 4;
    Object.assign(outline.style, {
      left: x + 'px', top: lane.y + padding + 'px', width: w + 'px', height: lane.height - padding * 2 + 'px',
    });
    layer.append(outline);
    const oldLane = old && prev.lanes.get(old.track);
    const from = old && oldLane
      ? `translate(${(old.startFrame - item.startFrame) * next.px}px, ${oldLane.y - lane.y}px) scale(${old.durationInFrames / item.durationInFrames}, ${oldLane.height / lane.height})`
      : 'translateY(-7px) scale(.93,.82)';
    // The pointer has already moved the clip in real time. Only pulse on release.
    const pulse = reduced || prev.drag;
    const animation = outline.animate(pulse
      ? [{ opacity: .9 }, { opacity: 0 }]
      : [{ opacity: .65, transform: from }, { opacity: 1, transform: 'none', offset: .6 }, { opacity: 0, transform: 'none' }],
      { duration: pulse ? 260 : 520, easing: 'cubic-bezier(.25,.62,.35,1)', fill: 'both' });
    animation.onfinish = animation.oncancel = () => outline.remove();
    if (++painted === 16) break;
  }
}

export function TimelineMotion({ state, timeline, px, drag, tracks, rowHeight }: {
  state: TimelineState; timeline: string; px: number; drag: Drag | null;
  tracks: TrackId[]; rowHeight: (id: TrackId) => number;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const previous = useRef<Layout | null>(null);
  const lanes = new Map<TrackId, Lane>();
  let y = 0;
  for (const id of tracks) {
    const height = rowHeight(id);
    lanes.set(id, { y, height });
    y += height;
  }
  useLayoutEffect(() => dismissEditMotion, [timeline, px]);
  useLayoutEffect(() => {
    const prev = previous.current;
    const next = { state, timeline, px, drag, lanes };
    previous.current = next;
    const el = layer.current;
    if (!prev || !el) return;
    if (prev.timeline !== timeline || prev.px !== px || drag || prev.state.items !== state.items) {
      el.replaceChildren();
      if (!drag && prev.timeline === timeline && prev.px === px && prev.state.items !== state.items)
        paintChanges(el, prev, next);
    }
  });
  const base = drag && lanes.get(drag.baseTrack);
  const dest = drag && !state.tracks?.[drag.targetTrack]?.locked &&
    trackKind(state, drag.targetTrack) === trackKind(state, drag.baseTrack) && lanes.has(drag.targetTrack)
    ? drag.targetTrack : drag?.baseTrack;
  const target = dest && lanes.get(dest);
  const pos = drag && dragReadout(drag);
  return <div aria-hidden className="cc-motion-plane" style={{ left: HEADER_W, top: RULER_H, height: y }}>
    <div ref={layer} />
    {drag && base && target && dest && pos && (pos.delta !== 0 || dest !== drag.baseTrack) && <>
      <div className="cc-placement cc-footprint" style={{ left: drag.baseStart * px, width: drag.baseDur * px, top: base.y + 3, height: base.height - 6 }} />
      {dest !== drag.baseTrack && <div className="cc-placement" style={{ left: pos.start * px, width: pos.duration * px, top: target.y + 3, height: target.height - 6 }} />}
      <div className="cc-drag-readout" style={{ left: `clamp(0px, ${pos.edge * px}px, 100% - 154px)`, top: target.y + 4 }}>
        <strong>{drag.mode === 'move' ? trackAlias(state, dest) : 'Trim'}</strong>
        {fmt(drag.mode === 'move' ? pos.start : pos.duration, state.fps)}
        <span>{pos.delta > 0 ? '+' : ''}{pos.delta}f</span>
      </div>
    </>}
  </div>;
}
