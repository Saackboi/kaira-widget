// Injects widget shadow DOM and global page styles without requiring unsafe-inline CSS.

import { PREFIX } from './state';
import { registry } from './controls/base';
import widgetCSS from './ui/styles.css?raw';

const GLOBAL_STYLE_ID = `${PREFIX}-styles-global`;
const BACKDROP_CSS = `#${PREFIX}-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.22);z-index:999998;opacity:0;pointer-events:none;transition:opacity 0.3s ease;}`;

let globalInjected = false;

function getScriptNonce(): string {
  if (typeof document === 'undefined') return '';
  const s = document.currentScript as HTMLScriptElement | null;
  return s?.nonce || s?.getAttribute('nonce') || s?.getAttribute('data-csp-nonce') || '';
}

export const SCRIPT_NONCE = getScriptNonce();

export function applyStyleSheet(target: Document | ShadowRoot, cssText: string, fallbackId?: string): void {
  if (
    typeof CSSStyleSheet !== 'undefined' &&
    'replaceSync' in CSSStyleSheet.prototype &&
    'adoptedStyleSheets' in target
  ) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(cssText);
      target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
      return;
    } catch {
      // Fall back to <style> injection if constructable stylesheets fail in this environment.
    }
  }

  const style = document.createElement('style');
  if (fallbackId) style.id = fallbackId;
  if (SCRIPT_NONCE) style.nonce = SCRIPT_NONCE;
  style.textContent = cssText;
  const parent = target instanceof Document ? target.head : target;
  parent.appendChild(style);
}

export function injectStyles(root: ShadowRoot): void {
  applyStyleSheet(root, widgetCSS);

  if (globalInjected || document.getElementById(GLOBAL_STYLE_ID)) return;
  globalInjected = true;

  const globalCSS = [BACKDROP_CSS, ...registry.filter((c) => c.css).map((c) => c.css!)].join('\n');
  applyStyleSheet(document, globalCSS, GLOBAL_STYLE_ID);
}
