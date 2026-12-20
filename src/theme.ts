// Theme payload validation, CSS color allowlisting, and safe logo URL checks.

export const THEME_COLOR_KEYS = new Set([
  'accent',
  'accent-dark',
  'bg',
  'surface-muted',
  'title',
  'text',
  'text-secondary',
  'icon',
  'subtle',
  'border',
  'border-strong',
  'hover-bg',
  'on-bg',
  'on-hover-bg',
  'muted-bg',
  'danger-bg',
  'danger-border',
  'danger-hover',
  'danger-text',
]);

export const THEME_RGB_KEY = 'accent-rgb';

const CSS_NAMED_COLORS = new Set(
  (
    'transparent aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond ' +
    'blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk ' +
    'crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta ' +
    'darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue ' +
    'darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey ' +
    'dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod ' +
    'gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender ' +
    'lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow ' +
    'lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue ' +
    'lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta ' +
    'maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen ' +
    'mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream ' +
    'mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
    'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum ' +
    'powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown ' +
    'seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen ' +
    'steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' '),
);

function isValidNumber(token: string, min: number, max: number): boolean {
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(token)) return false;
  const n = Number(token);
  return Number.isFinite(n) && n >= min && n <= max;
}

function isValidPercent(token: string): boolean {
  if (!token.endsWith('%')) return false;
  return isValidNumber(token.slice(0, -1), 0, 100);
}

function isValidRgbChannel(token: string): boolean {
  return isValidNumber(token, 0, 255) || isValidPercent(token);
}

function isValidAlpha(token: string): boolean {
  return isValidNumber(token, 0, 1) || isValidPercent(token);
}

function isValidHue(token: string): boolean {
  const match = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:deg|rad|grad|turn)?$/.exec(token);
  if (!match) return false;
  return Number.isFinite(Number(match[1]));
}

function parseFunctionalArgs(
  inner: string,
): { channels: string[]; alpha?: string } | null {
  if (inner.includes(',')) {
    const parts = inner.split(',').map((p) => p.trim());
    if (parts.length !== 3 && parts.length !== 4) return null;
    if (parts.some((p) => !p)) return null;
    return { channels: parts.slice(0, 3), alpha: parts[3] };
  }

  const slashParts = inner.split('/');
  if (slashParts.length > 2) return null;
  const channels = slashParts[0].trim().split(/\s+/);
  if (channels.length !== 3 || channels.some((p) => !p)) return null;
  const alpha = slashParts[1]?.trim();
  if (slashParts.length === 2 && !alpha) return null;
  return { channels, alpha };
}

function isValidRgbFunction(lower: string): boolean {
  const match = /^rgba?\(([^()]+)\)$/.exec(lower);
  if (!match) return false;
  const parsed = parseFunctionalArgs(match[1].trim());
  if (!parsed) return false;
  return (
    parsed.channels.every(isValidRgbChannel) &&
    (parsed.alpha === undefined || isValidAlpha(parsed.alpha))
  );
}

function isValidHslFunction(lower: string): boolean {
  const match = /^hsla?\(([^()]+)\)$/.exec(lower);
  if (!match) return false;
  const parsed = parseFunctionalArgs(match[1].trim());
  if (!parsed) return false;
  return (
    isValidHue(parsed.channels[0]) &&
    isValidPercent(parsed.channels[1]) &&
    isValidPercent(parsed.channels[2]) &&
    (parsed.alpha === undefined || isValidAlpha(parsed.alpha))
  );
}

export function sanitizeColorValue(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 128) return null;

  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (CSS_NAMED_COLORS.has(lower)) {
    return lower;
  }

  if (isValidRgbFunction(lower) || isValidHslFunction(lower)) {
    return lower;
  }

  return null;
}

export function sanitizeRgbTriplet(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 32) return null;
  const match = /^(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})$/.exec(trimmed);
  if (!match) return null;
  const nums = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return `${nums[0]}, ${nums[1]}, ${nums[2]}`;
}

export function sanitizeLogoUrl(value: unknown, baseHref?: string): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  // Reject control characters and backslashes before URL parsing so parser quirks cannot bypass checks.
  if (/[\u0000-\u001f\u007f\\]/.test(trimmed)) return null;

  const base = baseHref ?? (typeof window !== 'undefined' ? window.location.href : '');
  if (!base) return null;

  try {
    const baseUrl = new URL(base);
    if (
      baseUrl.origin === 'null' ||
      (baseUrl.protocol !== 'https:' && baseUrl.protocol !== 'http:')
    ) {
      return null;
    }

    const parsed = new URL(trimmed, baseUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.origin !== baseUrl.origin) return null;

    return parsed.href;
  } catch {
    return null;
  }
}

export interface SanitizedTheme {
  properties: Record<string, string>;
  logoUrl: string | null;
}

export function sanitizeThemePayload(raw: unknown, baseHref?: string): SanitizedTheme | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const proto = Object.getPrototypeOf(raw);
  if (proto !== null && proto !== Object.prototype) return null;

  const properties: Record<string, string> = {};
  let logoUrl: string | null = null;

  for (const key of Object.keys(raw)) {
    const val = (raw as Record<string, unknown>)[key];
    if (key === THEME_RGB_KEY) {
      const safeRgb = sanitizeRgbTriplet(val);
      if (safeRgb !== null) properties[`--kw-${key}`] = safeRgb;
    } else if (THEME_COLOR_KEYS.has(key)) {
      const safeColor = sanitizeColorValue(val);
      if (safeColor !== null) properties[`--kw-${key}`] = safeColor;
    } else if (key === 'logo') {
      logoUrl = sanitizeLogoUrl(val, baseHref);
    }
  }

  return { properties, logoUrl };
}
