import { initShell, escapeHtml, copyText, getLang, onLangChange } from '/shared/shell.js?v=20270101b';
import {
  IGNIS_THEMES,
  DEFAULT_THEME_ID,
  deriveThemeTokens,
  findThemeById,
  formatCssTokenSnippet
} from './themes.js?v=20270101a';

const STORAGE_KEY = 'fnxlabs_ignis_sandbox_v104';
const DEFAULT_LIGHT_THEME_ID = 'paper-light';

const I18N = {
  en: {
    pageTitle: 'Ignis v1.4.1 Interactive Sandbox Demo - FNX Labs',
    metaDesc: 'Live interactive sandbox demo of Ignis v1.4.1, the categorized self-hosted dashboard by FNX Labs featuring native OpenSSL Argon2id + SQLite login, optional Passkeys and 2FA TOTP, configurable login branding, SSRF protection, live online/offline ping, 10 Midnight Collection themes, and HSL + WCAG token engine.',
    customSandboxName: 'Custom Sandbox',
    greetingMorning: 'Good morning!',
    greetingAfternoon: 'Good afternoon!',
    greetingEvening: 'Good evening!',
    metricPolarityLabel: 'Polarity & Mode',
    metricPolarityLight: 'Light Surface Adaptation',
    metricPolarityDark: 'Midnight Dark Elevation',
    metricTextLabel: 'Text vs Surface',
    metricMutedLabel: 'Muted Ink vs Surface',
    metricAccentLabel: 'Accent vs Surface',
    metricSurfaceLabel: 'Derived Surface',
    metricHslLabel: 'Base HSL',
    allCategory: 'All',
    categories: {
      infrastructure: 'Infrastructure',
      observability: 'Observability',
      devsecops: 'DevSecOps',
      homelab: 'Homelab'
    },
    appSingular: 'application',
    appPlural: 'applications',
    catSingular: 'category',
    catPlural: 'categories',
    acrossWord: 'across',
    expand: 'Expand',
    collapse: 'Collapse',
    online: 'Online',
    removeAria: 'Remove',
    removeTitle: 'Remove custom app',
    uniformTilesPrefix: 'Uniform tiles: ',
    uniformTilesAuto: 'auto',
    toastThemeApplied: 'Theme applied: ',
    toastAppAddedPrefix: 'Added "',
    toastAppAddedSuffix: '" to local sandbox',
    toastReset: 'Sandbox restored to Ignis v1.4.1 defaults',
    toastCopiedTokens: 'Copied derived CSS tokens for ',
    toastClipboardUnavailable: 'Clipboard permission unavailable',
    toastRemovedCustom: 'Removed custom tile',
    errNameShort: 'Enter an application name (at least 2 characters).',
    errUrlInvalid: 'Enter a valid URL starting with https:// or http://.',
    errUrlProto: 'Only http:// and https:// URLs are permitted.',
    errDescShort: 'Enter a brief description for the tile.'
  },
  es: {
    pageTitle: 'Ignis v1.4.1 Demo Interactiva en Sandbox - FNX Labs',
    metaDesc: 'Demo interactiva en vivo de Ignis v1.4.1, el panel self-hosted categorizado de FNX Labs con inicio de sesión nativo OpenSSL Argon2id + SQLite, Passkeys y 2FA TOTP opcionales, marca configurable, protección SSRF, ping en vivo, 10 temas Midnight y motor de tokens HSL + WCAG.',
    customSandboxName: 'Sandbox Personalizado',
    greetingMorning: '¡Buenos días!',
    greetingAfternoon: '¡Buenas tardes!',
    greetingEvening: '¡Buenas noches!',
    metricPolarityLabel: 'Polaridad y Modo',
    metricPolarityLight: 'Adaptación de Superficie Clara',
    metricPolarityDark: 'Elevación Oscura Midnight',
    metricTextLabel: 'Texto vs Superficie',
    metricMutedLabel: 'Texto Secundario vs Superficie',
    metricAccentLabel: 'Acento vs Superficie',
    metricSurfaceLabel: 'Superficie Derivada',
    metricHslLabel: 'HSL Base',
    allCategory: 'Todas',
    categories: {
      infrastructure: 'Infraestructura',
      observability: 'Observabilidad',
      devsecops: 'DevSecOps',
      homelab: 'Homelab'
    },
    appSingular: 'aplicación',
    appPlural: 'aplicaciones',
    catSingular: 'categoría',
    catPlural: 'categorías',
    acrossWord: 'en',
    expand: 'Expandir',
    collapse: 'Contraer',
    online: 'En línea',
    removeAria: 'Quitar',
    removeTitle: 'Quitar aplicación personalizada',
    uniformTilesPrefix: 'Tarjetas uniformes: ',
    uniformTilesAuto: 'automático',
    toastThemeApplied: 'Tema aplicado: ',
    toastAppAddedPrefix: 'Se agregó "',
    toastAppAddedSuffix: '" al sandbox local',
    toastReset: 'Sandbox restablecido a los valores predeterminados de Ignis v1.4.1',
    toastCopiedTokens: 'Tokens CSS derivados copiados para ',
    toastClipboardUnavailable: 'Permiso del portapapeles no disponible',
    toastRemovedCustom: 'Tarjeta personalizada eliminada',
    errNameShort: 'Ingresa un nombre de aplicación (al menos 2 caracteres).',
    errUrlInvalid: 'Ingresa una URL válida que comience con https:// o http://.',
    errUrlProto: 'Solo se permiten URLs con http:// y https://.',
    errDescShort: 'Ingresa una descripción breve para la tarjeta.'
  }
};

const DEFAULT_APP_DESC_ES = {
  'app-proxmox': 'Clúster de hipervisor, pools de almacenamiento ZFS y control del ciclo de vida de VMs.',
  'app-traefik': 'Proxy inverso con terminación TLS 1.3 y etiquetas de enrutamiento automáticas.',
  'app-cloudflared': 'Conectores salientes Zero Trust sin ningún puerto de origen expuesto.',
  'app-pihole': 'Resolvedor recursivo DNSSEC combinado con filtrado DNS para toda la red.',
  'app-grafana': 'Paneles de telemetría de flota, tasas de consumo de SLO y canales de alerta.',
  'app-prometheus': 'Recolección de métricas de series temporales para nodos Debian y contenedores OCI.',
  'app-status': 'Sondas sintéticas de disponibilidad HTTP, TLS y DNS en múltiples zonas.',
  'app-dozzle': 'Transmisión en tiempo real de logs de contenedores Docker con consumo mínimo.',
  'app-catalog': 'Catálogo de contenedores Debian 13 endurecidos, 0 CVEs corregibles, Cosign OIDC y SLSA L3.',
  'app-gitea': 'Repositorios Git autoalojados, runners CI y espejos OCI inmutables.',
  'app-trivy': 'Escáner dual bloqueante de CVEs sobre SBOM que exige cero hallazgos corregibles.',
  'app-audit': 'Pre-chequeo instantáneo de Dockerfile y Compose más portal de auditoría escrita en 48h.',
  'app-nextcloud': 'Sincronización privada de archivos, CalDAV, CardDAV y copias de seguridad cifradas.',
  'app-homeassistant': 'Automatización domótica local, sensores y medición de consumo energético.',
  'app-stirling': 'Fusión de PDF autoalojada, OCR, firma y censura privada de documentos.',
  'app-ignis-docs': 'Reemplazo directo de Flame con autenticación Argon2id + SQLite, Passkeys y TOTP opcionales, marca configurable y ping en vivo.'
};

function t(key) {
  const dict = I18N[state.lang] || I18N.en;
  return dict[key] !== undefined ? dict[key] : I18N.en[key];
}

function getCategoryName(catId) {
  const dict = I18N[state.lang] || I18N.en;
  return (dict.categories && dict.categories[catId]) || (I18N.en.categories && I18N.en.categories[catId]) || catId;
}

function getAppDescription(app) {
  if (!app.custom && state.lang === 'es' && DEFAULT_APP_DESC_ES[app.id]) {
    return DEFAULT_APP_DESC_ES[app.id];
  }
  return app.description;
}

const CATEGORIES = [
  { id: 'infrastructure', name: 'Infrastructure', order: 1 },
  { id: 'observability', name: 'Observability', order: 2 },
  { id: 'devsecops', name: 'DevSecOps', order: 3 },
  { id: 'homelab', name: 'Homelab', order: 4 }
];

const DEFAULT_APPS = [
  // Infrastructure
  {
    id: 'app-proxmox',
    category: 'infrastructure',
    name: 'Proxmox VE',
    host: 'pve.lab.local',
    url: 'https://www.proxmox.com/',
    description: 'Hypervisor cluster, ZFS storage pools, and VM lifecycle control.',
    icon: 'server',
    latency: '4 ms',
    custom: false
  },
  {
    id: 'app-traefik',
    category: 'infrastructure',
    name: 'Traefik Proxy',
    host: 'edge.lab.local',
    url: 'https://traefik.io/',
    description: 'Reverse proxy with TLS 1.3 termination and automatic route labels.',
    icon: 'globe',
    latency: '6 ms',
    custom: false
  },
  {
    id: 'app-cloudflared',
    category: 'infrastructure',
    name: 'Cloudflare Tunnel',
    host: 'edge.fnxlabs.net.ar',
    url: 'https://www.cloudflare.com/',
    description: 'Outbound zero-trust connectors with zero exposed origin ports.',
    icon: 'shield',
    latency: '14 ms',
    custom: false
  },
  {
    id: 'app-pihole',
    category: 'infrastructure',
    name: 'Pi-hole + Unbound',
    host: 'dns.lab.local',
    url: 'https://pi-hole.net/',
    description: 'Recursive DNSSEC resolver paired with network-wide DNS filtering.',
    icon: 'layers',
    latency: '2 ms',
    custom: false
  },
  // Observability
  {
    id: 'app-grafana',
    category: 'observability',
    name: 'Grafana',
    host: 'metrics.lab.local',
    url: 'https://grafana.com/',
    description: 'Fleet telemetry dashboards, SLO burn rates, and alert channels.',
    icon: 'activity',
    latency: '9 ms',
    custom: false
  },
  {
    id: 'app-prometheus',
    category: 'observability',
    name: 'Prometheus',
    host: 'prom.lab.local',
    url: 'https://prometheus.io/',
    description: 'Time-series metrics scraping for Debian nodes and OCI containers.',
    icon: 'database',
    latency: '7 ms',
    custom: false
  },
  {
    id: 'app-status',
    category: 'observability',
    name: 'FNX Status Monitor',
    host: 'status.fnxlabs.net.ar',
    url: 'https://status.fnxlabs.net.ar/',
    description: 'Synthetic HTTP, TLS, and DNS availability checks across zones.',
    icon: 'globe',
    latency: '18 ms',
    custom: false
  },
  {
    id: 'app-dozzle',
    category: 'observability',
    name: 'Dozzle Logs',
    host: 'logs.lab.local',
    url: 'https://dozzle.dev/',
    description: 'Real-time Docker container log streaming with minimal footprint.',
    icon: 'terminal',
    latency: '5 ms',
    custom: false
  },
  // DevSecOps
  {
    id: 'app-catalog',
    category: 'devsecops',
    name: 'FNX Container Catalog',
    host: 'catalog.fnxlabs.net.ar',
    url: 'https://catalog.fnxlabs.net.ar/',
    description: 'Hardened Debian 13 container catalog, 0 fixable CVEs, Cosign OIDC, SLSA L3.',
    icon: 'shield',
    latency: '16 ms',
    custom: false
  },
  {
    id: 'app-gitea',
    category: 'devsecops',
    name: 'Gitea Registry',
    host: 'git.lab.local',
    url: 'https://about.gitea.com/',
    description: 'Self-hosted Git repositories, CI runners, and immutable OCI mirrors.',
    icon: 'terminal',
    latency: '8 ms',
    custom: false
  },
  {
    id: 'app-trivy',
    category: 'devsecops',
    name: 'Trivy & Grype Gate',
    host: 'sec.lab.local',
    url: 'https://trivy.dev/',
    description: 'Dual blocking SBOM CVE scanner enforcing zero fixable findings.',
    icon: 'layers',
    latency: '11 ms',
    custom: false
  },
  {
    id: 'app-audit',
    category: 'devsecops',
    name: 'FNX Async Audit',
    host: 'audit.fnxlabs.net.ar',
    url: 'https://audit.fnxlabs.net.ar/',
    description: 'Instant Dockerfile and Compose pre-check plus written 48h audit portal.',
    icon: 'flame',
    latency: '15 ms',
    custom: false
  },
  // Homelab
  {
    id: 'app-nextcloud',
    category: 'homelab',
    name: 'Nextcloud',
    host: 'cloud.lab.local',
    url: 'https://nextcloud.com/',
    description: 'Private file synchronization, CalDAV, CardDAV, and encrypted backups.',
    icon: 'database',
    latency: '12 ms',
    custom: false
  },
  {
    id: 'app-homeassistant',
    category: 'homelab',
    name: 'Home Assistant',
    host: 'home.lab.local',
    url: 'https://www.home-assistant.io/',
    description: 'Local-first smart home automation, sensors, and energy metering.',
    icon: 'activity',
    latency: '6 ms',
    custom: false
  },
  {
    id: 'app-stirling',
    category: 'homelab',
    name: 'Stirling-PDF',
    host: 'pdf.lab.local',
    url: 'https://github.com/Stirling-Tools/Stirling-PDF',
    description: 'Self-hosted PDF merge, OCR, signing, and private document redaction.',
    icon: 'layers',
    latency: '10 ms',
    custom: false
  },
  {
    id: 'app-ignis-docs',
    category: 'homelab',
    name: 'Ignis v1.4.1 Source',
    host: 'github.com/dgcosenza/ignis',
    url: 'https://github.com/dgcosenza/ignis',
    description: 'Drop-in Flame upgrade with Argon2id + SQLite auth, optional Passkeys and TOTP, configurable login branding, and live ping.',
    icon: 'flame',
    latency: '13 ms',
    custom: false
  }
];

const ICON_SVG = {
  server: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
  activity: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>',
  globe: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  terminal: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
  database: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  flame: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.8 2.5C10.9 7 6.8 9.2 6.8 14.5C6.8 18.3 9.3 21 12.6 21C16 21 18.2 18.4 18.2 14.9C18.2 11.8 16.3 9.8 15.2 7.5C14.7 9.2 13.7 10 12.9 10.2C13.9 8 14 4.8 12.8 2.5Z"/></svg>'
};

const state = {
  lang: 'en',
  themeId: DEFAULT_THEME_ID,
  lastDarkThemeId: DEFAULT_THEME_ID,
  lastLightThemeId: DEFAULT_LIGHT_THEME_ID,
  customTheme: null,
  apps: cloneDefaultApps(),
  collapsedCategories: [],
  activeCategoryFilter: 'all',
  searchQuery: '',
  galleryOpen: false,
  lastTilePx: null
};

let shellApi = null;
let toastTimer = null;
let equalizeRaf = null;
let tileResizeObserver = null;

function isKnownThemeId(id) {
  for (let i = 0; i < IGNIS_THEMES.length; i += 1) {
    if (IGNIS_THEMES[i].id === id) {
      return true;
    }
  }
  return false;
}

function isThemeIdLight(id) {
  return deriveThemeTokens(findThemeById(id)).isLight;
}

function cloneDefaultApps() {
  return DEFAULT_APPS.map((item) => Object.assign({}, item));
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.themeId === 'string') {
      state.themeId = parsed.themeId;
    }
    if (parsed && typeof parsed.lastDarkThemeId === 'string' && isKnownThemeId(parsed.lastDarkThemeId) && !isThemeIdLight(parsed.lastDarkThemeId)) {
      state.lastDarkThemeId = parsed.lastDarkThemeId;
    }
    if (parsed && typeof parsed.lastLightThemeId === 'string' && isKnownThemeId(parsed.lastLightThemeId) && isThemeIdLight(parsed.lastLightThemeId)) {
      state.lastLightThemeId = parsed.lastLightThemeId;
    }
    if (
      parsed &&
      parsed.customTheme &&
      typeof parsed.customTheme.base === 'string' &&
      typeof parsed.customTheme.primary === 'string' &&
      typeof parsed.customTheme.accent === 'string'
    ) {
      state.customTheme = parsed.customTheme;
    }
    if (parsed && Array.isArray(parsed.apps) && parsed.apps.length > 0) {
      state.apps = parsed.apps.filter(isValidAppRecord);
      if (state.apps.length === 0) {
        state.apps = cloneDefaultApps();
      }
    }
    if (parsed && Array.isArray(parsed.collapsedCategories)) {
      state.collapsedCategories = parsed.collapsedCategories.filter((id) => typeof id === 'string');
    }
  } catch (_err) {
    state.apps = cloneDefaultApps();
  }
}

function isSafeHttpUrl(urlStr) {
  if (typeof urlStr !== 'string' || !urlStr.trim()) {
    return false;
  }
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (_err) {
    return false;
  }
}

function isValidAppRecord(item) {
  return Boolean(
    item &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.url === 'string' &&
    isSafeHttpUrl(item.url) &&
    typeof item.category === 'string'
  );
}

function saveState() {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        themeId: state.themeId,
        lastDarkThemeId: state.lastDarkThemeId,
        lastLightThemeId: state.lastLightThemeId,
        customTheme: state.customTheme,
        apps: state.apps,
        collapsedCategories: state.collapsedCategories
      })
    );
  } catch (_err) {
    // Ignore private browsing storage limits
  }
}

function showToast(message) {
  const toastEl = document.getElementById('ignis-toast');
  if (!toastEl) {
    return;
  }
  toastEl.textContent = message;
  toastEl.hidden = false;
  if (toastTimer) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function getActiveThemeSeed() {
  if (state.themeId === 'custom' && state.customTheme) {
    return {
      id: 'custom',
      name: t('customSandboxName'),
      base: state.customTheme.base,
      primary: state.customTheme.primary,
      accent: state.customTheme.accent
    };
  }
  return findThemeById(state.themeId);
}

function applyActiveTheme(options) {
  const opts = options || {};
  const syncShell = opts.syncShell !== false;
  const persistShell = Boolean(opts.persistShell);
  const root = document.documentElement;
  const seed = getActiveThemeSeed();
  const derived = deriveThemeTokens(seed);

  if (seed.id === 'custom') {
    root.setAttribute('data-ignis-theme', 'custom');
    const keys = Object.keys(derived.cssVars);
    for (let i = 0; i < keys.length; i += 1) {
      root.style.setProperty(keys[i], derived.cssVars[keys[i]]);
    }
  } else {
    const keys = Object.keys(derived.cssVars);
    for (let i = 0; i < keys.length; i += 1) {
      root.style.removeProperty(keys[i]);
    }
    root.setAttribute('data-ignis-theme', seed.id);
  }

  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) {
    metaTheme.setAttribute('content', derived.cssVars['--ignis-bg']);
  }

  if (seed.id !== 'custom') {
    if (derived.isLight) {
      state.lastLightThemeId = seed.id;
    } else {
      state.lastDarkThemeId = seed.id;
    }
  }

  const desiredPolarity = derived.isLight ? 'light' : 'dark';
  if (syncShell && shellApi && typeof shellApi.setTheme === 'function') {
    if (shellApi.getTheme() !== desiredPolarity || persistShell) {
      shellApi.setTheme(desiredPolarity, { persist: persistShell, source: 'ignis' });
    }
  }

  const nameEl = document.getElementById('active-theme-name');
  if (nameEl) {
    nameEl.textContent = seed.name;
  }

  const wcagEl = document.getElementById('active-theme-wcag');
  if (wcagEl) {
    wcagEl.textContent = derived.metrics.wcagLevel + ' ' + derived.metrics.textContrast + ':1';
  }

  syncSeedPickers(seed);
  renderTokenMetrics(seed, derived);
  updateThemeSelectionStates();
}

function syncSeedPickers(seed) {
  const pairs = [
    ['seed-base', 'seed-base-hex', seed.base],
    ['seed-primary', 'seed-primary-hex', seed.primary],
    ['seed-accent', 'seed-accent-hex', seed.accent]
  ];
  for (let i = 0; i < pairs.length; i += 1) {
    const input = document.getElementById(pairs[i][0]);
    const code = document.getElementById(pairs[i][1]);
    if (input) {
      input.value = pairs[i][2];
    }
    if (code) {
      code.textContent = pairs[i][2];
    }
  }
}

function renderTokenMetrics(seed, derived) {
  const container = document.getElementById('token-metrics-row');
  if (!container) {
    return;
  }
  const items = [
    { label: t('metricPolarityLabel'), val: derived.isLight ? t('metricPolarityLight') : t('metricPolarityDark') },
    { label: t('metricTextLabel'), val: derived.metrics.textContrast + ':1 (' + derived.metrics.wcagLevel + ')' },
    { label: t('metricMutedLabel'), val: derived.metrics.mutedContrast + ':1 (AA+)' },
    { label: t('metricAccentLabel'), val: derived.metrics.accentContrast + ':1 (AA+)' },
    { label: t('metricSurfaceLabel'), val: derived.cssVars['--ignis-surface'] },
    { label: t('metricHslLabel'), val: Math.round(derived.baseHsl.h) + 'deg / ' + Math.round(derived.baseHsl.s) + '% / ' + Math.round(derived.baseHsl.l) + '%' }
  ];

  container.innerHTML = items
    .map((m) => (
      '<div class="metric-chip">' +
      '<span class="metric-chip-label">' + escapeHtml(m.label) + '</span>' +
      '<span class="metric-chip-val">' + escapeHtml(m.val) + '</span>' +
      '</div>'
    ))
    .join('');
}

function renderQuickMidnightStrip() {
  const container = document.getElementById('quick-theme-swatches');
  if (!container) {
    return;
  }
  const midnightThemes = IGNIS_THEMES.filter((t) => t.collection === 'midnight');
  container.innerHTML = midnightThemes
    .map((theme) => {
      const shortName = theme.name.replace('Midnight ', '');
      const pressed = state.themeId === theme.id ? 'true' : 'false';
      return (
        '<button type="button" class="quick-swatch-btn" data-theme-select="' + escapeHtml(theme.id) + '" data-preview-theme="' + escapeHtml(theme.id) + '" aria-pressed="' + pressed + '" title="' + escapeHtml(theme.name + ' (' + theme.base + ' / ' + theme.accent + ')') + '">' +
        '<span class="quick-swatch-dot" aria-hidden="true"></span>' +
        '<span>' + escapeHtml(shortName) + '</span>' +
        '</button>'
      );
    })
    .join('');
}

function buildThemeMiniCardHtml(theme) {
  const derived = deriveThemeTokens(theme);
  const pressed = state.themeId === theme.id ? 'true' : 'false';
  return (
    '<button type="button" class="theme-mini-card" data-theme-select="' + escapeHtml(theme.id) + '" data-preview-theme="' + escapeHtml(theme.id) + '" aria-pressed="' + pressed + '">' +
    '<div class="mini-wireframe" aria-hidden="true">' +
    '<div class="mini-wire-top">' +
    '<span class="mini-wire-bar"></span>' +
    '<span class="mini-wire-dot"></span>' +
    '</div>' +
    '<div class="mini-wire-tiles">' +
    '<span class="mini-wire-tile"><span class="mini-wire-icon"></span><span class="mini-wire-line"></span></span>' +
    '<span class="mini-wire-tile"><span class="mini-wire-icon"></span><span class="mini-wire-line"></span></span>' +
    '</div>' +
    '</div>' +
    '<div class="mini-card-meta">' +
    '<span class="mini-card-name">' + escapeHtml(theme.name) + '</span>' +
    '<span class="mini-card-wcag">' + escapeHtml(derived.metrics.wcagLevel + ' ' + derived.metrics.textContrast + ':1') + '</span>' +
    '</div>' +
    '<span class="mini-card-hexes">' + escapeHtml(theme.base + ' / ' + theme.primary + ' / ' + theme.accent) + '</span>' +
    '</button>'
  );
}

function renderThemeGallery() {
  const midnightGrid = document.getElementById('midnight-theme-grid');
  const classicGrid = document.getElementById('classic-theme-grid');
  if (midnightGrid) {
    midnightGrid.innerHTML = IGNIS_THEMES
      .filter((t) => t.collection === 'midnight')
      .map(buildThemeMiniCardHtml)
      .join('');
  }
  if (classicGrid) {
    classicGrid.innerHTML = IGNIS_THEMES
      .filter((t) => t.collection === 'classic')
      .map(buildThemeMiniCardHtml)
      .join('');
  }
}

function updateThemeSelectionStates() {
  const buttons = document.querySelectorAll('[data-theme-select]');
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    const id = btn.getAttribute('data-theme-select');
    btn.setAttribute('aria-pressed', id === state.themeId ? 'true' : 'false');
  }
}

function selectTheme(themeId, opts) {
  const options = opts || {};
  const chosen = findThemeById(themeId);
  state.themeId = chosen.id;
  state.customTheme = null;
  const isLight = isThemeIdLight(chosen.id);
  if (isLight) {
    state.lastLightThemeId = chosen.id;
  } else {
    state.lastDarkThemeId = chosen.id;
  }
  saveState();
  applyActiveTheme({
    syncShell: options.syncShell !== false,
    persistShell: options.persistShell !== false
  });
  if (options.announce !== false) {
    showToast(t('toastThemeApplied') + chosen.name);
  }
}

function toggleGallery(forceState) {
  const next = typeof forceState === 'boolean' ? forceState : !state.galleryOpen;
  state.galleryOpen = next;
  const panel = document.getElementById('theme-gallery-panel');
  const btnTop = document.getElementById('btn-toggle-gallery');
  const btnPill = document.getElementById('btn-active-theme-pill');
  if (panel) {
    panel.hidden = !next;
  }
  if (btnTop) {
    btnTop.setAttribute('aria-expanded', next ? 'true' : 'false');
  }
  if (btnPill) {
    btnPill.setAttribute('aria-expanded', next ? 'true' : 'false');
  }
}

function updateClockAndGreeting() {
  const now = new Date();
  const hour = now.getHours();
  let greeting = t('greetingEvening');
  if (hour >= 5 && hour < 12) {
    greeting = t('greetingMorning');
  } else if (hour >= 12 && hour < 18) {
    greeting = t('greetingAfternoon');
  }

  const greetingEl = document.getElementById('ignis-greeting');
  if (greetingEl) {
    greetingEl.textContent = greeting;
  }

  const locale = state.lang === 'es' ? 'es-AR' : 'en-US';
  const clockEl = document.getElementById('ignis-clock');
  if (clockEl) {
    const timeFmt = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    clockEl.textContent = timeFmt.format(now);
  }

  const dateEl = document.getElementById('ignis-date');
  if (dateEl) {
    const dateFmt = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    dateEl.textContent = dateFmt.format(now);
  }
}

function getFilteredApps() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.apps.filter((app) => {
    if (state.activeCategoryFilter !== 'all' && app.category !== state.activeCategoryFilter) {
      return false;
    }
    if (!q) {
      return true;
    }
    const haystack = (
      app.name + ' ' +
      app.host + ' ' +
      app.description + ' ' +
      (DEFAULT_APP_DESC_ES[app.id] || '') + ' ' +
      app.category + ' ' +
      getCategoryName(app.category) + ' ' +
      app.url
    ).toLowerCase();
    return haystack.indexOf(q) !== -1;
  });
}

function renderCategoryFilterChips() {
  const container = document.getElementById('category-filter-chips');
  if (!container) {
    return;
  }
  const counts = {};
  for (let i = 0; i < CATEGORIES.length; i += 1) {
    counts[CATEGORIES[i].id] = 0;
  }
  for (let i = 0; i < state.apps.length; i += 1) {
    const cat = state.apps[i].category;
    if (typeof counts[cat] === 'number') {
      counts[cat] += 1;
    }
  }

  const parts = [];
  const allPressed = state.activeCategoryFilter === 'all' ? 'true' : 'false';
  parts.push(
    '<button type="button" class="category-chip" data-cat-filter="all" aria-pressed="' + allPressed + '">' +
    '<span>' + escapeHtml(t('allCategory')) + '</span>' +
    '<span class="category-chip-count">' + state.apps.length + '</span>' +
    '</button>'
  );

  for (let i = 0; i < CATEGORIES.length; i += 1) {
    const cat = CATEGORIES[i];
    const pressed = state.activeCategoryFilter === cat.id ? 'true' : 'false';
    parts.push(
      '<button type="button" class="category-chip" data-cat-filter="' + escapeHtml(cat.id) + '" aria-pressed="' + pressed + '">' +
      '<span>' + escapeHtml(getCategoryName(cat.id)) + '</span>' +
      '<span class="category-chip-count">' + counts[cat.id] + '</span>' +
      '</button>'
    );
  }

  container.innerHTML = parts.join('');
}

function renderApplications() {
  const root = document.getElementById('ignis-categories-root');
  const emptyState = document.getElementById('ignis-empty-state');
  const summaryEl = document.getElementById('search-summary');
  const clearBtn = document.getElementById('btn-clear-search');

  if (clearBtn) {
    clearBtn.hidden = state.searchQuery.trim().length === 0;
  }

  const filtered = getFilteredApps();
  const visibleCategories = [];

  for (let i = 0; i < CATEGORIES.length; i += 1) {
    const cat = CATEGORIES[i];
    const catApps = filtered.filter((a) => a.category === cat.id);
    if (catApps.length > 0) {
      visibleCategories.push({ category: cat, apps: catApps });
    }
  }

  if (summaryEl) {
    const appWord = filtered.length === 1 ? t('appSingular') : t('appPlural');
    const catWord = visibleCategories.length === 1 ? t('catSingular') : t('catPlural');
    summaryEl.textContent = filtered.length + ' ' + appWord + ' ' + t('acrossWord') + ' ' + visibleCategories.length + ' ' + catWord;
  }

  if (!root || !emptyState) {
    return;
  }

  if (visibleCategories.length === 0) {
    root.innerHTML = '';
    emptyState.hidden = false;
    updateTileSyncBadge(null);
    return;
  }

  emptyState.hidden = true;
  const html = visibleCategories
    .map((entry) => {
      const cat = entry.category;
      const isCollapsed = state.collapsedCategories.indexOf(cat.id) !== -1 && state.searchQuery.trim() === '';
      const toggleLabel = isCollapsed ? t('expand') : t('collapse');
      const tilesHtml = isCollapsed
        ? ''
        : '<div class="app-tile-grid">' + entry.apps.map(buildAppTileHtml).join('') + '</div>';

      return (
        '<section class="app-category-section" data-category-id="' + escapeHtml(cat.id) + '">' +
        '<div class="app-category-head">' +
        '<div class="app-category-title-wrap">' +
        '<h2 class="app-category-title">' + escapeHtml(getCategoryName(cat.id)) + '</h2>' +
        '<span class="app-category-badge">' + entry.apps.length + '</span>' +
        '</div>' +
        '<button type="button" class="cat-toggle-btn" data-cat-collapse="' + escapeHtml(cat.id) + '" aria-expanded="' + (isCollapsed ? 'false' : 'true') + '">' + escapeHtml(toggleLabel) + '</button>' +
        '</div>' +
        tilesHtml +
        '</section>'
      );
    })
    .join('');

  root.innerHTML = html;
  scheduleTileEqualization();
}

function buildAppTileHtml(app) {
  const iconSvg = ICON_SVG[app.icon] || ICON_SVG.server;
  const safeHref = isSafeHttpUrl(app.url) ? app.url : 'https://ignis-demo.fnxlabs.net.ar/';
  const removeBtn = app.custom
    ? '<button type="button" class="tile-remove-btn" data-remove-app="' + escapeHtml(app.id) + '" aria-label="' + escapeHtml(t('removeAria') + ' ' + app.name) + '" title="' + escapeHtml(t('removeTitle')) + '">x</button>'
    : '';
  return (
    '<article class="app-tile">' +
    '<a class="app-tile-link" href="' + escapeHtml(safeHref) + '" target="_blank" rel="noopener noreferrer">' +
    '<div class="app-tile-top">' +
    '<span class="app-tile-icon">' + iconSvg + '</span>' +
    '<div class="app-tile-heading">' +
    '<h3 class="app-tile-name">' + escapeHtml(app.name) + '</h3>' +
    '<span class="app-tile-host">' + escapeHtml(app.host) + '</span>' +
    '</div>' +
    '</div>' +
    '<p class="app-tile-desc">' + escapeHtml(getAppDescription(app)) + '</p>' +
    '<div class="app-tile-foot">' +
    '<span class="status-pill"><span class="status-dot" aria-hidden="true"></span><span>' + escapeHtml(t('online')) + '</span></span>' +
    '<span class="tile-latency">' + escapeHtml(app.latency || '8 ms') + '</span>' +
    '</div>' +
    '</a>' +
    removeBtn +
    '</article>'
  );
}

function updateTileSyncBadge(px) {
  state.lastTilePx = typeof px === 'number' && px > 0 ? px : null;
  const badge = document.getElementById('tile-sync-badge');
  if (!badge) {
    return;
  }
  if (state.lastTilePx) {
    badge.textContent = t('uniformTilesPrefix') + state.lastTilePx + 'px';
  } else {
    badge.textContent = t('uniformTilesPrefix') + t('uniformTilesAuto');
  }
}

function equalizeTileHeights() {
  const root = document.getElementById('ignis-categories-root');
  if (!root) {
    return;
  }
  const tiles = root.querySelectorAll('.app-tile');
  if (tiles.length === 0) {
    updateTileSyncBadge(null);
    return;
  }

  root.style.setProperty('--ignis-tile-min-height', '0px');
  let maxHeight = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    const h = Math.ceil(tiles[i].getBoundingClientRect().height);
    if (h > maxHeight) {
      maxHeight = h;
    }
  }
  if (maxHeight > 0) {
    root.style.setProperty('--ignis-tile-min-height', maxHeight + 'px');
    updateTileSyncBadge(maxHeight);
  }
}

function scheduleTileEqualization() {
  if (equalizeRaf) {
    window.cancelAnimationFrame(equalizeRaf);
  }
  equalizeRaf = window.requestAnimationFrame(() => {
    equalizeRaf = null;
    equalizeTileHeights();
  });
}

function setupTileResizeObserver() {
  const root = document.getElementById('ignis-categories-root');
  if (!root || typeof window.ResizeObserver !== 'function') {
    window.addEventListener('resize', scheduleTileEqualization);
    return;
  }
  tileResizeObserver = new window.ResizeObserver(() => {
    scheduleTileEqualization();
  });
  tileResizeObserver.observe(root);
}

function extractHost(urlStr) {
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname;
  } catch (_err) {
    return urlStr;
  }
}

function handleAddAppSubmit(event) {
  event.preventDefault();
  const errorEl = document.getElementById('add-app-error');
  const nameInput = document.getElementById('app-name-input');
  const categoryInput = document.getElementById('app-category-input');
  const urlInput = document.getElementById('app-url-input');
  const descInput = document.getElementById('app-desc-input');
  const iconInput = document.getElementById('app-icon-input');

  const name = nameInput ? nameInput.value.trim() : '';
  const category = categoryInput ? categoryInput.value : 'homelab';
  const rawUrl = urlInput ? urlInput.value.trim() : '';
  const description = descInput ? descInput.value.trim() : '';
  const icon = iconInput ? iconInput.value : 'server';

  if (!name || name.length < 2) {
    showDialogError(errorEl, t('errNameShort'));
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch (_err) {
    showDialogError(errorEl, t('errUrlInvalid'));
    return;
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    showDialogError(errorEl, t('errUrlProto'));
    return;
  }
  if (!description || description.length < 4) {
    showDialogError(errorEl, t('errDescShort'));
    return;
  }

  if (errorEl) {
    errorEl.hidden = true;
    errorEl.textContent = '';
  }

  const newApp = {
    id: 'custom-' + Date.now(),
    category,
    name,
    host: extractHost(parsedUrl.toString()),
    url: parsedUrl.toString(),
    description,
    icon,
    latency: '5 ms',
    custom: true
  };

  state.apps.push(newApp);
  state.collapsedCategories = state.collapsedCategories.filter((id) => id !== category);
  if (state.activeCategoryFilter !== 'all' && state.activeCategoryFilter !== category) {
    state.activeCategoryFilter = 'all';
  }
  saveState();
  renderCategoryFilterChips();
  renderApplications();

  const dialog = document.getElementById('add-app-dialog');
  const form = document.getElementById('add-app-form');
  if (form) {
    form.reset();
  }
  if (dialog && typeof dialog.close === 'function') {
    dialog.close();
  }
  showToast(t('toastAppAddedPrefix') + name + t('toastAppAddedSuffix'));
}

function showDialogError(el, msg) {
  if (!el) {
    return;
  }
  el.textContent = msg;
  el.hidden = false;
}

function handleCustomSeedChange() {
  const baseInput = document.getElementById('seed-base');
  const primaryInput = document.getElementById('seed-primary');
  const accentInput = document.getElementById('seed-accent');
  if (!baseInput || !primaryInput || !accentInput) {
    return;
  }
  state.themeId = 'custom';
  state.customTheme = {
    base: baseInput.value.toUpperCase(),
    primary: primaryInput.value.toUpperCase(),
    accent: accentInput.value.toUpperCase()
  };
  saveState();
  applyActiveTheme({ syncShell: true, persistShell: true });
}

function resetDemo() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (_err) {
    // Ignore storage error
  }
  const currentShellTheme = shellApi && typeof shellApi.getTheme === 'function' ? shellApi.getTheme() : 'dark';
  state.lastDarkThemeId = DEFAULT_THEME_ID;
  state.lastLightThemeId = DEFAULT_LIGHT_THEME_ID;
  state.themeId = currentShellTheme === 'light' ? DEFAULT_LIGHT_THEME_ID : DEFAULT_THEME_ID;
  state.customTheme = null;
  state.apps = cloneDefaultApps();
  state.collapsedCategories = [];
  state.activeCategoryFilter = 'all';
  state.searchQuery = '';

  const searchInput = document.getElementById('ignis-search');
  if (searchInput) {
    searchInput.value = '';
  }
  applyActiveTheme({ syncShell: false });
  renderCategoryFilterChips();
  renderApplications();
  showToast(t('toastReset'));
}

function bindEvents() {
  const toggleBtn = document.getElementById('btn-toggle-gallery');
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => toggleGallery());
  }

  const activePill = document.getElementById('btn-active-theme-pill');
  if (activePill) {
    activePill.addEventListener('click', () => toggleGallery());
  }

  const closeGalleryBtn = document.getElementById('btn-close-gallery');
  if (closeGalleryBtn) {
    closeGalleryBtn.addEventListener('click', () => toggleGallery(false));
  }

  const resetBtn = document.getElementById('btn-reset-demo');
  if (resetBtn) {
    resetBtn.addEventListener('click', resetDemo);
  }

  const copyTokensBtn = document.getElementById('btn-copy-tokens');
  if (copyTokensBtn) {
    copyTokensBtn.addEventListener('click', async () => {
      const seed = getActiveThemeSeed();
      const derived = deriveThemeTokens(seed);
      const snippet = formatCssTokenSnippet(seed.name, derived);
      try {
        await copyText(snippet);
        showToast(t('toastCopiedTokens') + seed.name);
      } catch (_err) {
        showToast(t('toastClipboardUnavailable'));
      }
    });
  }

  const seedIds = ['seed-base', 'seed-primary', 'seed-accent'];
  for (let i = 0; i < seedIds.length; i += 1) {
    const input = document.getElementById(seedIds[i]);
    if (input) {
      input.addEventListener('input', handleCustomSeedChange);
    }
  }

  const openAddBtn = document.getElementById('btn-open-add-app');
  const dialog = document.getElementById('add-app-dialog');
  const closeDialogBtn = document.getElementById('btn-close-add-dialog');
  const cancelDialogBtn = document.getElementById('btn-cancel-add-app');
  const addForm = document.getElementById('add-app-form');

  if (openAddBtn && dialog) {
    openAddBtn.addEventListener('click', () => {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      const nameInput = document.getElementById('app-name-input');
      if (nameInput) {
        nameInput.focus();
      }
    });
  }

  const closeAddModal = () => {
    if (dialog && typeof dialog.close === 'function') {
      dialog.close();
    } else if (dialog) {
      dialog.removeAttribute('open');
    }
  };
  if (closeDialogBtn) {
    closeDialogBtn.addEventListener('click', closeAddModal);
  }
  if (cancelDialogBtn) {
    cancelDialogBtn.addEventListener('click', closeAddModal);
  }
  if (addForm) {
    addForm.addEventListener('submit', handleAddAppSubmit);
  }

  const searchInput = document.getElementById('ignis-search');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value;
      renderApplications();
    });
  }

  const clearSearchBtn = document.getElementById('btn-clear-search');
  if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      renderApplications();
    });
  }

  const emptyClearBtn = document.getElementById('btn-empty-clear');
  if (emptyClearBtn) {
    emptyClearBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.activeCategoryFilter = 'all';
      if (searchInput) {
        searchInput.value = '';
      }
      renderCategoryFilterChips();
      renderApplications();
    });
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const themeBtn = target.closest('[data-theme-select]');
    if (themeBtn) {
      const id = themeBtn.getAttribute('data-theme-select');
      if (id) {
        selectTheme(id);
      }
      return;
    }

    const filterBtn = target.closest('[data-cat-filter]');
    if (filterBtn) {
      const catId = filterBtn.getAttribute('data-cat-filter') || 'all';
      state.activeCategoryFilter = catId;
      renderCategoryFilterChips();
      renderApplications();
      return;
    }

    const collapseBtn = target.closest('[data-cat-collapse]');
    if (collapseBtn) {
      const catId = collapseBtn.getAttribute('data-cat-collapse');
      if (catId) {
        const idx = state.collapsedCategories.indexOf(catId);
        if (idx === -1) {
          state.collapsedCategories.push(catId);
        } else {
          state.collapsedCategories.splice(idx, 1);
        }
        saveState();
        renderApplications();
      }
      return;
    }

    const removeBtn = target.closest('[data-remove-app]');
    if (removeBtn) {
      event.preventDefault();
      const appId = removeBtn.getAttribute('data-remove-app');
      if (appId) {
        state.apps = state.apps.filter((a) => a.id !== appId);
        saveState();
        renderCategoryFilterChips();
        renderApplications();
        showToast(t('toastRemovedCustom'));
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    const active = document.activeElement;
    const isTyping = active && (
      active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT'
    );

    if (event.key === '/' && !isTyping && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      if (searchInput) {
        searchInput.focus();
      }
      return;
    }

    if (event.key === 'Escape') {
      if (state.galleryOpen) {
        toggleGallery(false);
      } else if (searchInput && document.activeElement === searchInput && state.searchQuery) {
        state.searchQuery = '';
        searchInput.value = '';
        renderApplications();
      }
    }
  });
}

function bindShellThemeSync() {
  if (!shellApi || typeof shellApi.onThemeChange !== 'function') {
    return;
  }
  shellApi.onThemeChange((polarity, meta) => {
    if (meta && meta.source === 'ignis') {
      return;
    }
    const currentDerived = deriveThemeTokens(getActiveThemeSeed());
    if (polarity === 'light' && !currentDerived.isLight) {
      selectTheme(state.lastLightThemeId || DEFAULT_LIGHT_THEME_ID, {
        syncShell: false,
        persistShell: false,
        announce: meta && meta.source === 'user'
      });
    } else if (polarity === 'dark' && currentDerived.isLight) {
      selectTheme(state.lastDarkThemeId || DEFAULT_THEME_ID, {
        syncShell: false,
        persistShell: false,
        announce: meta && meta.source === 'user'
      });
    }
  });
}

function alignInitialThemeWithShell() {
  const shellPolarity = shellApi && typeof shellApi.getTheme === 'function'
    ? shellApi.getTheme()
    : (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  const currentDerived = deriveThemeTokens(getActiveThemeSeed());
  if (shellPolarity === 'light' && !currentDerived.isLight) {
    state.themeId = state.lastLightThemeId || DEFAULT_LIGHT_THEME_ID;
    state.customTheme = null;
  } else if (shellPolarity === 'dark' && currentDerived.isLight) {
    state.themeId = state.lastDarkThemeId || DEFAULT_THEME_ID;
    state.customTheme = null;
  }
}

function applyLanguage(lang) {
  state.lang = lang === 'es' ? 'es' : 'en';
  document.documentElement.lang = state.lang;
  document.title = t('pageTitle');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', t('metaDesc'));
  }
  applyActiveTheme({ syncShell: false });
  renderCategoryFilterChips();
  renderApplications();
  updateClockAndGreeting();
  updateTileSyncBadge(state.lastTilePx);
}

function boot() {
  try {
    if (typeof initShell === 'function') {
      shellApi = initShell({
        appId: 'ignis',
        title: 'Ignis v1.4.1',
        bilingual: true,
        defaultLang: 'en'
      });
    }
  } catch (_err) {
    shellApi = null;
  }

  state.lang = typeof getLang === 'function' ? (getLang() === 'es' ? 'es' : 'en') : 'en';

  loadState();
  alignInitialThemeWithShell();
  renderQuickMidnightStrip();
  renderThemeGallery();
  applyLanguage(state.lang);
  bindShellThemeSync();

  if (typeof onLangChange === 'function') {
    onLangChange((nextLang) => {
      applyLanguage(nextLang);
    });
  }

  window.setInterval(updateClockAndGreeting, 1000);
  setupTileResizeObserver();
  bindEvents();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
