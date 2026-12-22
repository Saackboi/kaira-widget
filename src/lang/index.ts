// Dynamic language system. LANG is a live binding — call setLang() and all imports update.

import { BASE, type LangPack } from './en';
import { ES } from './es';
import { PT } from './pt';
import { FR } from './fr';

export const SUPPORTED_LANGS = ['en', 'es', 'pt', 'fr'] as const;
export type SupportedLang = (typeof SUPPORTED_LANGS)[number];

export const LANG_OPTIONS: ReadonlyArray<{ code: SupportedLang; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'pt', label: 'PT' },
  { code: 'fr', label: 'FR' },
];

const packs: Record<SupportedLang, Partial<LangPack>> = {
  en: BASE,
  es: ES,
  pt: PT,
  fr: FR,
};

function merge(base: LangPack, partial: Partial<LangPack>): LangPack {
  const result: Record<string, unknown> = { ...base };
  for (const key of Object.keys(partial) as (keyof LangPack)[]) {
    const val = partial[key];
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      result[key] = { ...(base[key] as Record<string, unknown>), ...(val as Record<string, unknown>) };
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result as unknown as LangPack;
}

// Extract and validate the primary BCP-47 language subtag against supported locales.
export function normalizeLang(code: string | null | undefined): SupportedLang | null {
  if (!code || typeof code !== 'string') return null;
  const primary = code.trim().toLowerCase().split(/[-_]/)[0];
  return (SUPPORTED_LANGS as readonly string[]).includes(primary) ? (primary as SupportedLang) : null;
}

export function detectBrowserLang(): SupportedLang {
  if (typeof navigator === 'undefined') return 'en';
  const candidates: string[] = [];
  if (typeof navigator.language === 'string' && navigator.language) {
    candidates.push(navigator.language);
  }
  if (Array.isArray(navigator.languages)) {
    for (const lang of navigator.languages) {
      if (typeof lang === 'string' && lang) candidates.push(lang);
    }
  }
  for (const candidate of candidates) {
    const normalized = normalizeLang(candidate);
    if (normalized) return normalized;
  }
  return 'en';
}

export function resolveLang(savedLang?: string | null): SupportedLang {
  return normalizeLang(savedLang) ?? detectBrowserLang();
}

// Auto-detect on first load. init() may override this after loadPrefs().
const detected = detectBrowserLang();
export let LANG: LangPack = detected === 'en' ? BASE : merge(BASE, packs[detected]);

export function setLang(code: string): void {
  const normalized = normalizeLang(code);
  const partial = normalized && normalized !== 'en' ? packs[normalized] : null;
  LANG = partial ? merge(BASE, partial) : BASE;
}

export type { LangPack };
