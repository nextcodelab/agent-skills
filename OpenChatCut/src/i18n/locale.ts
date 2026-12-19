// The English dictionary maps legacy source strings to the visible UI copy.
import { EN } from './dict/en';
import EN_DATA from './dict/en/templates-data';
export type Locale = 'en';

export function getLocale(): Locale {
  return 'en';
}

/** t('已选 {n}', { n: 3 }) —— 中文原文即键;占位符 {name} 两种语言同名。 */
export function t(zh: string, params?: Record<string, string | number>): string {
  const raw = EN[zh] ?? zh;
  if (!params) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match));
}

/** Translate names stored by older versions of the built-in catalog. */
export function tData(text: string): string {
  return EN_DATA[text] ?? text;
}


export function useT(): typeof t {
  return t;
}

