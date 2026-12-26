import type { TimelineState } from '../editor/types';
import { RULER_H } from '../components/timeline/timelineUtil';

type Change = { id: string; name: string; action: string };
let lastFlight: AbortController | undefined;

export function dismissEditMotion() {
  lastFlight?.abort();
  lastFlight = undefined;
}

export function changedClips(before: TimelineState, after: TimelineState): Change[] {
  const old = new Map(before.items.map(i => [i.id, i]));
  const changes: Change[] = [];
  for (const item of after.items) {
    const prior = old.get(item.id);
    if (prior === item || (prior && JSON.stringify(prior) === JSON.stringify(item))) continue;
    const action = !prior ? 'Add' : prior.track !== item.track ? 'Move' :
      prior.durationInFrames !== item.durationInFrames ? 'Trim' : prior.startFrame !== item.startFrame ? 'Move' : 'Edit';
    changes.push({ id: item.id, name: item.name || item.kind, action });
  }
  return changes;
}

function flyTo(change: Change, x: number, y: number, duration: number, signal: AbortSignal) {
  const origin = document.querySelector('.studio-route')?.getBoundingClientRect();
  const sx = origin ? origin.left + origin.width * .55 : 60;
  const sy = origin ? origin.top : 100;
  const cursor = document.createElement('div');
  cursor.setAttribute('aria-hidden', 'true');
  cursor.style.cssText = 'position:fixed;left:0;top:0;z-index:10000;pointer-events:none;display:flex;gap:5px;align-items:flex-start;filter:drop-shadow(0 3px 4px #0006);transform-origin:0 0';
  const arrow = document.createElement('div');
  arrow.style.cssText = 'width:16px;height:20px;background:var(--cc-accent);clip-path:polygon(0 0,100% 53%,59% 60%,43% 100%)';
  const badge = document.createElement('div');
  badge.style.cssText = 'margin-top:10px;max-width:175px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:4px 8px;border:1px solid var(--cc-border-light);background:var(--cc-panel-alt);border-radius:4px;font:600 11px Segoe UI;color:var(--cc-text-strong)';
  badge.textContent = '✦ ' + change.action + ' · ' + change.name;
  if (x > window.innerWidth - 220) Object.assign(badge.style, { position: 'absolute', right: '18px' });
  if (y > window.innerHeight - 50) badge.style.marginTop = '-28px';
  cursor.append(arrow, badge);
  document.body.append(cursor);
  const pose = (a: number, b: number, scale: number) => `translate3d(${a}px,${b}px,0) scale(${scale})`;
  const motion = cursor.animate([
    { transform: pose(sx, sy, .7), opacity: 0 },
    { transform: pose((sx + x) / 2, Math.min(sy, y) - 32, 1), opacity: 1, offset: .22 },
    { transform: pose(x, y, 1), offset: .45 },
    { transform: pose(x, y, .88), offset: .52 },
    { transform: pose(x, y, 1), opacity: 1, offset: .79 },
    { transform: pose(x, y - 8, .96), opacity: 0 },
  ], { duration, fill: 'both' });
  signal.addEventListener('abort', () => motion.cancel(), { once: true });
  motion.finished.then(() => cursor.remove(), () => cursor.remove());
}

export function showEdits(before: TimelineState, after: TimelineState, demo = false) {
  if (typeof document === 'undefined' || document.hidden) return 0;
  const changes = demo ? after.items.map(i => ({ id: i.id, name: i.name || i.kind, action: 'Preview' })) : changedClips(before, after);
  const scroller = document.querySelector<HTMLElement>('[data-edit-viewport]');
  if (!changes.length || !scroller || typeof scroller.animate !== 'function') return 0;
  dismissEditMotion();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clips = new Map(Array.from(scroller.querySelectorAll<HTMLElement>('[data-edit-clip]'), el => [el.dataset.editClip, el] as const));
  const firstTarget = changes.map(change => clips.get(change.id)).find(Boolean);
  const viewport = scroller.getBoundingClientRect();
  const leftEdge = viewport.left + Number(scroller.dataset.editViewport || 0);
  if (!demo && firstTarget) {
    const rect = firstTarget.getBoundingClientRect();
    if (rect.bottom <= viewport.top + RULER_H || rect.top >= viewport.bottom)
      scroller.scrollTop += rect.top - viewport.top - scroller.clientHeight / 2 + rect.height / 2;
    if (rect.right <= leftEdge || rect.left >= viewport.right)
      scroller.scrollLeft += rect.left - leftEdge - (viewport.right - leftEdge) / 3;
  }
  // One cursor per batch. A new batch or a manual interaction takes precedence.
  const flight = new AbortController();
  lastFlight = flight;
  const cancel = () => flight.abort();
  const options = { signal: flight.signal, once: true };
  document.addEventListener('pointerdown', cancel, { ...options, capture: true });
  scroller.addEventListener('wheel', cancel, options);
  window.addEventListener('resize', cancel, options);
  document.addEventListener('visibilitychange', cancel, options);
  const timeout = window.setTimeout(cancel, 2400);
  flight.signal.addEventListener('abort', () => window.clearTimeout(timeout), { once: true });
  let count = 0;
  for (const change of changes) {
    const el = clips.get(change.id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    const left = Math.max(rect.left, leftEdge);
    const right = Math.min(rect.right, viewport.right);
    const top = Math.max(rect.top, viewport.top + RULER_H);
    const bottom = Math.min(rect.bottom, viewport.bottom);
    if (right <= left || bottom <= top) continue;
    const duration = demo ? 1350 : 950;
    const flash = el.animate([
      { outline: '2px solid var(--cc-accent)', outlineOffset: '-2px' },
      { outline: '2px solid transparent', outlineOffset: '-2px' },
    ], { duration: reduced ? 350 : 530, delay: reduced ? 0 : count * 105 + duration * .42 });
    flight.signal.addEventListener('abort', () => flash.cancel(), { once: true });
    if (!reduced && !count) flyTo(change, Math.min(left + 65, (left + right) / 2), (top + bottom) / 2, duration, flight.signal);
    if (++count === 8) break;
  }
  return count;
}
