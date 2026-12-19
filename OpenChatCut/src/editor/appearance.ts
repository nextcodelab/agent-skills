import type { CSSProperties } from 'react';
import type { ClipFilters, ClipMask, ClipCrop, BlendMode } from './types';

export const BLEND_MODES: BlendMode[] = ['normal','multiply','screen','overlay','darken','lighten','difference','soft-light','hard-light'];
export const DEFAULT_MASK: ClipMask = { shape: 'ellipse', x: 50, y: 50, width: 70, height: 70, feather: 10, invert: false };
export const DEFAULT_CROP: ClipCrop = { top: 0, right: 0, bottom: 0, left: 0 };
export const COLOR_RANGES = {
  brightness: [0, 2], contrast: [0, 2], saturate: [0, 3], blur: [0, 30],
  hue: [-180, 180], grayscale: [0, 1], sepia: [0, 1], opacity: [0, 1],
} as const;
const numeric = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

export function validateAppearance(raw: unknown): { patch: ClipFilters } | { error: string } {
  if (!record(raw) || !Object.keys(raw).length) return { error: 'Supply one or more appearance properties' };
  const patch: ClipFilters = {};
  for (const [key,value] of Object.entries(raw)) {
    if (Object.hasOwn(COLOR_RANGES,key)) {
      const prop = key as keyof typeof COLOR_RANGES;
      const [min,max] = COLOR_RANGES[prop];
      if (!numeric(value,min,max)) return { error: key+' must be between '+min+' and '+max };
      patch[prop] = value;
    } else if (key === 'blendMode') {
      if (!BLEND_MODES.includes(value as BlendMode)) return { error: 'Unknown blend mode' };
      patch.blendMode = value as BlendMode;
    } else if (key === 'flipX' || key === 'flipY') {
      if (typeof value !== 'boolean') return { error: key+' must be boolean' };
      patch[key] = value;
    } else if (key === 'crop') {
      if (value === null) { patch.crop = null; continue; }
      if (!record(value) || Object.keys(value).some(k => !Object.hasOwn(DEFAULT_CROP,k))) return { error: 'Invalid crop' };
      const { top=0,right=0,bottom=0,left=0 } = value;
      if (!numeric(top,0,99)||!numeric(right,0,99)||!numeric(bottom,0,99)||!numeric(left,0,99)||top+bottom>=100||left+right>=100) return { error: 'Crop margins must leave positive width and height' };
      patch.crop = { top,right,bottom,left };
    } else if (key === 'mask') {
      if (value === null) { patch.mask = null; continue; }
      if (!record(value) || Object.keys(value).some(k => !Object.hasOwn(DEFAULT_MASK,k))) return { error: 'Invalid mask' };
      const { shape='ellipse',x=50,y=50,width=70,height=70,feather=shape==='rectangle'?0:10,invert=false } = value;
      if ((shape!=='ellipse'&&shape!=='rectangle')||!numeric(x,0,100)||!numeric(y,0,100)||!numeric(width,1,100)||!numeric(height,1,100)||!numeric(feather,0,95)||typeof invert!=='boolean') return { error: 'Invalid mask dimensions or shape' };
      if (shape==='rectangle'&&(invert||feather!==0)) return {error:'Rectangle masks require feather:0 and invert:false; ellipse masks support both'};
      patch.mask = {shape,x,y,width,height,feather,invert};
    } else return {error:'Unknown appearance property: '+key};
  }
  return {patch};
}
export function colorFilter(filters?: ClipFilters): string | undefined {
  if (!filters) return undefined;
  return `brightness(${filters.brightness??1}) contrast(${filters.contrast??1}) saturate(${filters.saturate??1}) blur(${filters.blur??0}px) hue-rotate(${filters.hue??0}deg) grayscale(${filters.grayscale??0}) sepia(${filters.sepia??0})`;
}
export function maskStyle(mask: ClipMask): CSSProperties {
  const {shape,x,y,width,height,feather,invert}=mask;
  if(shape==='rectangle') return {clipPath:`inset(${y-height/2}% ${100-x-width/2}% ${100-y-height/2}% ${x-width/2}%)`};
  return { maskImage:`radial-gradient(ellipse ${width/2}% ${height/2}% at ${x}% ${y}%, ${invert?'transparent':'#000'} ${100-feather}%, ${invert?'#000':'transparent'} 100%)` };
}
