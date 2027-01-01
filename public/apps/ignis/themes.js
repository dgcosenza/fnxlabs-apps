// Ignis v1.4.1 HSL + WCAG Dynamic Theme Token Engine
// All 10 Midnight Collection themes + 4 Classic themes (including Light mode)

export const IGNIS_THEMES = [
  // Midnight Collection (10 curated dark themes)
  {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire',
    collection: 'midnight',
    base: '#0B1020',
    primary: '#E6EDF7',
    accent: '#60A5FA',
    note: 'Default deep-slate canvas with crisp sapphire blue highlights'
  },
  {
    id: 'midnight-arctic',
    name: 'Midnight Arctic',
    collection: 'midnight',
    base: '#08151D',
    primary: '#E5F3F9',
    accent: '#38BDF8',
    note: 'Polar ocean depth with glacier sky accents'
  },
  {
    id: 'midnight-jade',
    name: 'Midnight Jade',
    collection: 'midnight',
    base: '#081617',
    primary: '#E4F4F4',
    accent: '#2DD4BF',
    note: 'Cool sea-glass dark canvas with teal-jade highlights'
  },
  {
    id: 'midnight-emerald',
    name: 'Midnight Emerald',
    collection: 'midnight',
    base: '#071612',
    primary: '#E4F5EE',
    accent: '#34D399',
    note: 'Deep pine night base paired with fresh emerald indicators'
  },
  {
    id: 'midnight-amber',
    name: 'Midnight Amber',
    collection: 'midnight',
    base: '#171208',
    primary: '#F6F0E2',
    accent: '#FBBF24',
    note: 'Warm roasted espresso backdrop with golden amber glow'
  },
  {
    id: 'midnight-ember',
    name: 'Midnight Ember',
    collection: 'midnight',
    base: '#1A0E0B',
    primary: '#F7ECE6',
    accent: '#FB923C',
    note: 'Volcanic dark slate inspired by furnace embers'
  },
  {
    id: 'midnight-crimson',
    name: 'Midnight Crimson',
    collection: 'midnight',
    base: '#1B0B12',
    primary: '#F8E9EE',
    accent: '#FB7185',
    note: 'Velvet burgundy dark surface with bright rose-crimson focus'
  },
  {
    id: 'midnight-amethyst',
    name: 'Midnight Amethyst',
    collection: 'midnight',
    base: '#130C21',
    primary: '#EFEAF9',
    accent: '#C084FC',
    note: 'Deep indigo twilight with luminous amethyst violet'
  },
  {
    id: 'midnight-nord',
    name: 'Midnight Nord',
    collection: 'midnight',
    base: '#141A24',
    primary: '#ECEFF4',
    accent: '#88C0D0',
    note: 'Low-glare Nordic slate with frost cyan highlights'
  },
  {
    id: 'midnight-obsidian',
    name: 'Midnight Obsidian',
    collection: 'midnight',
    base: '#101216',
    primary: '#ECEFF4',
    accent: '#A1B0C8',
    note: 'Neutral monochrome graphite with brushed steel accents'
  },
  // Classic Collection (2 dark + 2 light themes for live Light mode testing)
  {
    id: 'one-dark',
    name: 'One Dark',
    collection: 'classic',
    base: '#21252B',
    primary: '#DCE2EC',
    accent: '#61AFEF',
    note: 'Classic editor charcoal dark palette with clear sky blue'
  },
  {
    id: 'tron',
    name: 'Tron',
    collection: 'classic',
    base: '#0A111A',
    primary: '#DFF6FF',
    accent: '#22D3EE',
    note: 'High-contrast cybernetic grid aesthetic in electric cyan'
  },
  {
    id: 'paper-light',
    name: 'Paper Light',
    collection: 'classic',
    base: '#F4F7FB',
    primary: '#0F172A',
    accent: '#1D4ED8',
    note: 'Daylight studio canvas proving automatic WCAG light adaptation'
  },
  {
    id: 'gazette-light',
    name: 'Gazette Light',
    collection: 'classic',
    base: '#F6F1E7',
    primary: '#1F1A14',
    accent: '#9A3412',
    note: 'Warm editorial newsprint palette with deep terracotta ink'
  }
];

export const DEFAULT_THEME_ID = 'midnight-sapphire';

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHex(input, fallback) {
  if (typeof input !== 'string') {
    return fallback;
  }
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[0] + clean[0];
    const g = clean[1] + clean[1];
    const b = clean[2] + clean[2];
    return ('#' + r + g + b).toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return ('#' + clean).toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex) {
  const safe = normalizeHex(hex, '#0B1020').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16)
  };
}

export function rgbToHex(r, g, b) {
  const toPart = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return ('#' + toPart(r) + toPart(g) + toPart(b)).toUpperCase();
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === rn) {
      h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) * 60;
    } else if (max === gn) {
      h = ((bn - rn) / delta + 2) * 60;
    } else {
      h = ((rn - gn) / delta + 4) * 60;
    }
  }

  return {
    h: Math.round(h * 10) / 10,
    s: Math.round(s * 1000) / 10,
    l: Math.round(l * 1000) / 10
  };
}

export function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v };
  }

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) {
    r1 = c; g1 = x; b1 = 0;
  } else if (hn < 120) {
    r1 = x; g1 = c; b1 = 0;
  } else if (hn < 180) {
    r1 = 0; g1 = c; b1 = x;
  } else if (hn < 240) {
    r1 = 0; g1 = x; b1 = c;
  } else if (hn < 300) {
    r1 = x; g1 = 0; b1 = c;
  } else {
    r1 = c; g1 = 0; b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  };
}

export function hslToHex(h, s, l) {
  const rgb = hslToRgb(h, s, l);
  return rgbToHex(rgb.r, rgb.g, rgb.b);
}

export function mixHex(hexA, hexB, weightB) {
  const w = clamp(weightB, 0, 1);
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
}

export function hexToRgba(hex, alpha) {
  const rgb = hexToRgb(hex);
  const a = clamp(alpha, 0, 1);
  return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + a.toFixed(2) + ')';
}

export function relativeLuminance(hex) {
  const rgb = hexToRgb(hex);
  const linear = [rgb.r, rgb.g, rgb.b].map((channel) => {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(hexA, hexB) {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function ensureContrast(fgHex, bgHex, minRatio) {
  let candidate = normalizeHex(fgHex, '#E6EDF7');
  if (contrastRatio(candidate, bgHex) >= minRatio) {
    return candidate;
  }

  const bgIsLight = relativeLuminance(bgHex) > 0.35;
  const fgRgb = hexToRgb(candidate);
  const hsl = rgbToHsl(fgRgb.r, fgRgb.g, fgRgb.b);
  const step = bgIsLight ? -2.5 : 2.5;

  for (let i = 1; i <= 36; i += 1) {
    const nextL = clamp(hsl.l + step * i, 4, 98);
    candidate = hslToHex(hsl.h, hsl.s, nextL);
    if (contrastRatio(candidate, bgHex) >= minRatio) {
      return candidate;
    }
  }

  return bgIsLight ? '#0B1020' : '#F8FAFC';
}

export function pickReadableInk(bgHex) {
  const darkInk = '#090D18';
  const lightInk = '#FFFFFF';
  const darkContrast = contrastRatio(darkInk, bgHex);
  const lightContrast = contrastRatio(lightInk, bgHex);
  return darkContrast >= lightContrast ? darkInk : lightInk;
}

/**
 * Core Ignis v1.4.1 HSL + WCAG dynamic theme token engine.
 * Derives elevated surfaces, borders, readable muted ink, accessible accents,
 * and WCAG contrast metrics from 3 seed colors (base, primary, accent).
 */
export function deriveThemeTokens(seed) {
  const base = normalizeHex(seed && seed.base, '#0B1020');
  const primary = normalizeHex(seed && seed.primary, '#E6EDF7');
  const accent = normalizeHex(seed && seed.accent, '#60A5FA');

  const baseRgb = hexToRgb(base);
  const baseHsl = rgbToHsl(baseRgb.r, baseRgb.g, baseRgb.b);
  const accentRgb = hexToRgb(accent);
  const accentHsl = rgbToHsl(accentRgb.r, accentRgb.g, accentRgb.b);
  const isLight = relativeLuminance(base) > 0.35;

  let bgElevated;
  let surface;
  let surfaceHover;
  let surfaceStrong;
  let border;
  let borderStrong;
  let bannerBg;
  let inputBg;
  let chipBg;
  let shadow;
  let statusOnline;
  let statusWarn;

  if (isLight) {
    bgElevated = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.6, 0, 45), clamp(baseHsl.l + 3.2, 0, 100));
    surface = '#FFFFFF';
    surfaceHover = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.7, 0, 50), clamp(baseHsl.l + 1.2, 0, 99));
    surfaceStrong = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.85, 0, 55), clamp(baseHsl.l - 4.5, 65, 95));
    border = mixHex(base, primary, 0.16);
    borderStrong = mixHex(base, accent, 0.42);
    bannerBg = mixHex('#FFFFFF', base, 0.38);
    inputBg = '#FFFFFF';
    chipBg = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.75, 0, 45), clamp(baseHsl.l - 3.5, 72, 95));
    shadow = '0 10px 28px rgba(15, 23, 42, 0.08)';
    statusOnline = '#047857';
    statusWarn = '#B45309';
  } else {
    bgElevated = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.94, 4, 65), clamp(baseHsl.l + 3.8, 7, 24));
    surface = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.9, 5, 62), clamp(baseHsl.l + 6.2, 10, 28));
    surfaceHover = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.88, 5, 62), clamp(baseHsl.l + 10.2, 14, 34));
    surfaceStrong = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.84, 5, 58), clamp(baseHsl.l + 13.5, 18, 39));
    border = mixHex(surface, primary, 0.17);
    borderStrong = mixHex(surface, accent, 0.48);
    bannerBg = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.96, 4, 64), clamp(baseHsl.l + 2.4, 5, 21));
    inputBg = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.95, 4, 62), clamp(baseHsl.l + 4.4, 8, 25));
    chipBg = hslToHex(baseHsl.h, clamp(baseHsl.s * 0.88, 5, 58), clamp(baseHsl.l + 8.5, 12, 32));
    shadow = '0 14px 36px rgba(2, 6, 18, 0.44)';
    statusOnline = '#34D399';
    statusWarn = '#FBBF24';
  }

  const text = ensureContrast(primary, surface, 7.0);
  const rawMuted = mixHex(text, surface, isLight ? 0.34 : 0.3);
  const textMuted = ensureContrast(rawMuted, surface, 4.7);
  const accentSafe = ensureContrast(accent, surface, 4.6);
  const accentHover = hslToHex(
    accentHsl.h,
    clamp(accentHsl.s + 4, 15, 96),
    clamp(accentHsl.l + (isLight ? -6 : 6), 18, 86)
  );
  const accentOn = pickReadableInk(accentSafe);
  const accentSoft = hexToRgba(accentSafe, isLight ? 0.11 : 0.15);
  const accentRing = hexToRgba(accentSafe, isLight ? 0.36 : 0.48);
  const statusOnlineSoft = hexToRgba(statusOnline, isLight ? 0.12 : 0.16);

  const textContrast = Math.round(contrastRatio(text, surface) * 10) / 10;
  const mutedContrast = Math.round(contrastRatio(textMuted, surface) * 10) / 10;
  const accentContrast = Math.round(contrastRatio(accentSafe, surface) * 10) / 10;
  const accentOnContrast = Math.round(contrastRatio(accentOn, accentSafe) * 10) / 10;
  const wcagLevel = textContrast >= 7 && mutedContrast >= 4.5 && accentContrast >= 4.5 ? 'AAA' : 'AA';

  const cssVars = {
    '--ignis-bg': base,
    '--ignis-bg-elevated': bgElevated,
    '--ignis-banner-bg': bannerBg,
    '--ignis-surface': surface,
    '--ignis-surface-hover': surfaceHover,
    '--ignis-surface-strong': surfaceStrong,
    '--ignis-input-bg': inputBg,
    '--ignis-chip-bg': chipBg,
    '--ignis-border': border,
    '--ignis-border-strong': borderStrong,
    '--ignis-text': text,
    '--ignis-text-muted': textMuted,
    '--ignis-accent': accentSafe,
    '--ignis-accent-raw': accent,
    '--ignis-accent-hover': accentHover,
    '--ignis-accent-on': accentOn,
    '--ignis-accent-soft': accentSoft,
    '--ignis-accent-ring': accentRing,
    '--ignis-status-online': statusOnline,
    '--ignis-status-online-soft': statusOnlineSoft,
    '--ignis-status-warn': statusWarn,
    '--ignis-shadow': shadow
  };

  return {
    isLight,
    baseHsl,
    accentHsl,
    cssVars,
    metrics: {
      textContrast,
      mutedContrast,
      accentContrast,
      accentOnContrast,
      wcagLevel
    }
  };
}

export function findThemeById(id) {
  for (let i = 0; i < IGNIS_THEMES.length; i += 1) {
    if (IGNIS_THEMES[i].id === id) {
      return IGNIS_THEMES[i];
    }
  }
  return IGNIS_THEMES[0];
}

export function formatCssTokenSnippet(themeName, derived) {
  const lines = ['/* Ignis v1.4.1 derived tokens: ' + themeName + ' */', ':root {'];
  const keys = Object.keys(derived.cssVars);
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    lines.push('  ' + key + ': ' + derived.cssVars[key] + ';');
  }
  lines.push('}');
  return lines.join('\n');
}
