import type { TimelineState } from '../editor/types';

const styles = [
  ['Minimalist Line Art', '#dcd5bd', '#28362f', 'fade'],
  ['Action Anime', '#162842', '#ffbf48', 'impact'],
  ['Western TV Cartoon', '#186c75', '#fff1a4', 'bounce'],
  ['Storybook Illustration', '#e7d7b4', '#50432f', 'fade'],
  ['Flat Vector', '#20315d', '#79e4bf', 'slide'],
  ['Whiteboard', '#f1f1e9', '#20372f', 'slide'],
  ['Motion Comic', '#1e2736', '#ffce36', 'impact'],
  ['Pixel Art', '#202845', '#9ae96b', 'step'],
  ['Retro Cel Cartoon', '#244d63', '#ffdb9e', 'bounce'],
  ['2D Cutout & Rigged', '#41645e', '#ffdea0', 'bounce'],
  ['Rubber Hose / 1930s Retro', '#292723', '#f4e5bc', 'bounce'],
  ['Traditional Woodblock / Brush', '#dbc6a0', '#233d56', 'fade'],
  ['Risograph & Screenprint', '#ffc3b8', '#254199', 'slide'],
  ['Linocut & Woodcut', '#efe0bc', '#31271a', 'impact'],
  ['Rough Pencil & Sketch', '#eee5d4', '#403d39', 'fade'],
  ['1970s Psychedelic Pop', '#542b68', '#ffda4b', 'bounce'],
  ['Isometric 2D', '#314e60', '#a8f3df', 'slide'],
  ['Clay Stop Motion', '#185457', '#ffb763', 'clay'],
  ['Silhouette Animation', '#301c47', '#ffd182', 'rise'],
  ['Sand Animation', '#472410', '#ffe1a4', 'drift'],
] as const;

const guidance = [
  ['Use thin outlines, open space, and a restrained palette. Reveal one visual idea at a time.', 'motion-graphics-local'],
  ['Use dramatic poses, speed lines, and quick cuts. Hold the anticipation pose before the impact.', 'animation-2d-local'],
  ['Use bold silhouettes and expressive faces. Add broad anticipation and a clear reaction beat.', 'animation-2d-local'],
  ['Use soft textures and warm colors. Keep motion gentle with layered scenery and a slow camera drift.', 'blender-animation'],
  ['Use clean geometric shapes and solid colors. Stagger the entrance of icons and labels.', 'motion-graphics-local'],
  ['Reveal drawings stroke by stroke. Hold each finished diagram long enough to read before moving on.', 'hyperframes-local'],
  ['Build a sequence of comic panels with halftones. Use pans, punch-ins, and short impact beats.', 'hyperframes-overlays-local'],
  ['Use a fixed pixel grid, a small palette, and stepped poses. Keep edges crisp when scaling sprites.', 'animation-2d-local'],
  ['Use painted backgrounds, flat cel shading, and simple pose changes. Hold strong silhouettes between moves.', 'animation-2d-local'],
  ['Separate the character into layered pieces and set pivots at the joints. Animate poses before adding secondary motion.', 'blender-animation'],
  ['Use curved limbs, rhythmic bounce, and vintage monochrome staging. Keep the silhouette readable through each pose.', 'animation-2d-local'],
  ['Use ink contours, paper textures, and a limited palette. Favor revealing layers and slow camera motion.', 'animation-2d-local'],
  ['Use grainy ink, limited spot colors, and offset print layers. Animate color reveals and short transitions.', 'motion-graphics-local'],
  ['Use high contrast, carved textures, and bold figures. Reveal shapes through decisive cuts and mask wipes.', 'motion-graphics-local'],
  ['Keep construction lines and loose strokes visible. Use rough pose drawings and occasional held frames.', 'animation-2d-local'],
  ['Use saturated colors and looping organic forms. Introduce palette changes at clear musical or visual beats.', 'hyperframes-local'],
  ['Keep all objects on one isometric grid. Reveal components in depth order and use consistent camera angles.', 'blender-animation'],
  ['Use handmade clay shapes, visible texture, and held poses. Advance the figure in small steps and keep the camera and lighting fixed.', 'blender-animation'],
  ['Use opaque foreground silhouettes against a lit background. Keep poses readable and move foreground and background scenery at different speeds.', 'hyperframes-overlays-local'],
  ['Use a warm lightbox palette and a grainy sand texture. Reveal shapes by moving grains away from the light and morph between simple forms.', 'motion-graphics-local'],
] as const;

export const animationStyles = styles.map(([name, background, foreground, motion], index) => ({
  name, background, foreground, motion,
  thumbnail: `/animation-styles/${index}.webp`,
  description: guidance[index][0],
  skills: [...new Set(['animation-2d-local', guidance[index][1]])],
}));

export type AnimationStyle = (typeof animationStyles)[number];

export function animationBrief(style: AnimationStyle): string {
  const paths = style.skills.map(skill => `../media-tools-skills/.agents/skills/${skill}/SKILL.md`);
  return [style.name, style.description, '', 'Local AI skills:', ...paths.map(path => '- ' + path)].join('\n');
}

export function animationStarter(style: AnimationStyle): TimelineState {
  const fps = 24;
  const durationInFrames = 8 * fps;
  const keyframes = {
    opacity: [{ frame: 0, value: 0 }, { frame: 12, value: 1 }, { frame: 172, value: 1 }, { frame: 191, value: 0 }],
    ...(style.motion === 'impact' ? { scale: [{ frame: 0, value: 1.5 }, { frame: 14, value: 0.94 }, { frame: 24, value: 1 }] } : {}),
    ...(style.motion === 'bounce' ? { y: [{ frame: 0, value: -19 }, { frame: 14, value: 4 }, { frame: 23, value: -2 }, { frame: 33, value: 0 }] } : {}),
    ...(style.motion === 'slide' ? { x: [{ frame: 0, value: -27 }, { frame: 24, value: 0 }] } : {}),
    ...(style.motion === 'clay' ? { scale: [
      { frame: 0, value: 0.76 }, { frame: 5, value: 0.76 },
      { frame: 6, value: 0.9 }, { frame: 11, value: 0.9 },
      { frame: 12, value: 1.06 }, { frame: 17, value: 1.06 },
      { frame: 18, value: 1 },
    ] } : {}),
    ...(style.motion === 'rise' ? { y: [{ frame: 0, value: 16 }, { frame: 32, value: 0, easing: 'easeOut' as const }] } : {}),
    ...(style.motion === 'drift' ? { x: [{ frame: 0, value: -5 }, { frame: 191, value: 5 }] } : {}),
    ...(style.motion === 'step' ? { x: [{ frame: 0, value: -16 }, { frame: 8, value: -8 }, { frame: 16, value: 0 }] } : {}),
  };
  return {
    fps, width: 1920, height: 1080, selectedId: null,
    trackOrder: ['track_title', 'track_background'],
    tracks: { track_background: { kind: 'video' }, track_title: { kind: 'video' } },
    items: [
      { id: 'starter-background', track: 'track_background', kind: 'solid', name: 'Background', startFrame: 0, durationInFrames, width: 1920, height: 1080, props: { color: style.background } },
      { id: 'starter-title', track: 'track_title', kind: 'text', name: style.name, startFrame: 0, durationInFrames, width: 1920, height: 1080, props: { text: style.name, color: style.foreground, fontSize: 84, fontWeight: 800, align: 'center' }, keyframes },
    ],
  };
}
