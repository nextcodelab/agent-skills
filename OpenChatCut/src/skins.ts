// 换肤引擎:皮肤 = 一整套设计令牌值。theme.ts 的令牌全部是
// var(--cc-*) 间接引用,真值在这里的 SKINS 注册表;boot 时 initSkins() 把全部
// 皮肤生成成一个 <style> 注入 head,切换 = 改 <html data-cc-skin> 一个属性,
// 几百处内联样式零改动、零重渲染。持久化 localStorage('cc.skin')。
// 安全边界(已审计):合成/GL/canvas 均不消费 theme 令牌,导出烧录不受皮肤影响;
// 全仓无 hex 拼接(`${theme.x}22`)与 SVG 属性位(fill= 属性不解析 var)。
// 半透明"墨水"(--cc-ink-rgb)与 accent 辉光(--cc-accent-rgb)以 R,G,B 裸三元组
// 存放,供 index.css 的 rgba(var(--cc-ink-rgb), α) 用——深肤白墨、浅肤黑墨。

export interface SkinTokens {
  bg: string;          // 编辑器虚空 / 时间线底
  inset: string;       // 内凹槽(输入井、深一档的底)
  panel: string;       // 面板底
  panelAlt: string;    // 卡片 / 弹层 / 悬浮底
  hover: string;       // 行悬停 / 激活填充
  border: string;
  borderLight: string;
  text: string;
  textMuted: string;   // 次级文本(比 text 淡、比 dim 亮)
  textDim: string;
  textStrong: string;  // 悬停增亮文本(深肤 #fff,浅肤近黑)
  accent: string;
  accentDeep: string;  // accent 按下 / 主按钮底(#c45c26 档)
  accentRgb: string;   // "R,G,B" 供辉光 rgba() 用
  /** accent 填充上的文字色:深色系皮肤白字;粉彩 accent(摩卡桃/北极冰蓝)
   * 白字对比只有 ~2:1,必须用深字(≥4.5:1,已逐肤断言)。 */
  onAccent: string;
  inkRgb: string;      // "R,G,B" 半透明墨水基色(深肤 255,255,255)
  colorScheme: 'dark' | 'light';
  gold: string;
  select: string;
  success: string;
  danger: string;
  tlTrack: string;
  tlSidePanel: string;
  trackVideo: string;
  trackAudioA1: string;
  trackAudioA2: string;
  clipVideo: string;
  clipAudio: string;
  clipMg: string;
  clipText: string;
}

export interface SkinDef {
  id: string;
  nameZh: string;
  tokens: SkinTokens;
}

const themes = import.meta.glob<SkinDef & {order: number}>('./themes/*.json', {eager: true, import: 'default'});
export const SKINS: readonly SkinDef[] = Object.values(themes).sort((a, b) => a.order - b.order);

const STORAGE_KEY = 'cc.skin';
export const DEFAULT_SKIN = 'graphite';

const kebab = (name: string): string => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function skinBlock(tokens: SkinTokens): string {
  return (Object.entries(tokens) as [string, string][])
    .map(([name, value]) => `  --cc-${kebab(name)}: ${value};`)
    .join('\n');
}

/** 全部皮肤的 CSS 文本::root = 默认皮肤,其余按 data-cc-skin 覆盖。 */
export function buildSkinsCss(): string {
  const base = SKINS.find((s) => s.id === DEFAULT_SKIN) ?? SKINS[0];
  const overrides = SKINS.filter((s) => s.id !== base.id)
    .map((s) => `html[data-cc-skin='${s.id}'] {\n${skinBlock(s.tokens)}\n}`)
    .join('\n');
  return `:root {\n${skinBlock(base.tokens)}\n}\n${overrides}\n` +
    // body 跟随皮肤底色 + 原生控件配色方向(浅肤下 select/滚动条走 light)
    'body { background: var(--cc-bg); color-scheme: var(--cc-color-scheme); }\n';
}

export function getSkin(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && SKINS.some((s) => s.id === saved)) return saved;
  } catch { /* storage 不可用则用默认 */ }
  return DEFAULT_SKIN;
}

export function applySkin(id: string): void {
  const skin = SKINS.some((s) => s.id === id) ? id : DEFAULT_SKIN;
  if (skin === DEFAULT_SKIN) delete document.documentElement.dataset.ccSkin;
  else document.documentElement.dataset.ccSkin = skin;
  try { localStorage.setItem(STORAGE_KEY, skin); } catch { /* 忽略 */ }
}

/** boot 注入(main.tsx 渲染前调):建样式表 + 应用持久化皮肤,避免闪默认色。 */
export function initSkins(): void {
  if (!document.getElementById('cc-skins')) {
    const style = document.createElement('style');
    style.id = 'cc-skins';
    style.textContent = buildSkinsCss();
    document.head.appendChild(style);
  }
  applySkin(getSkin());
}
