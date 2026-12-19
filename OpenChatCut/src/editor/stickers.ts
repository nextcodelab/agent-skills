// Editable Unicode symbol stickers; no proprietary assets or remote downloads.
export const STICKERS = { star:'★', heart:'♥', sparkle:'✦', arrow:'➜', check:'✓', music:'♫', sun:'☀', lightning:'ϟ', circle:'●', diamond:'◆' } as const;
export type StickerName = keyof typeof STICKERS;
export function stickerProps(name: StickerName, color='#ffd45b', fontSize=180) {
  return { text: STICKERS[name], color, fontSize, fontFamily:'system-ui', fontWeight:800, align:'center', shadow:false };
}
