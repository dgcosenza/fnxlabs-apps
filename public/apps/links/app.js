import { initShell, copyText, apiJson, getLang, onLangChange } from '/shared/shell.js?v=20270101b';

const BEP20_ADDRESS = '0x4B8b80F6718B3Fdf7a20B3F7884701877093EC51';
const CONTACT_EMAIL = 'contacto@fnxlabs.net.ar';

const DEFAULT_METRICS = {
  totalImages: 80,
  totalHubImages: 88,
  passingCi: 80,
  zeroFixableCves: 80,
  bestPracticesPassing: 80,
  rootlessImages: 53,
  multiArchImages: 76,
  generatedAt: '',
  isLive: false,
};

const state = {
  metrics: Object.assign({}, DEFAULT_METRICS),
  releases: {},
  lang: 'en',
  toastTimer: null,
};

const I18N = {
  en: {
    pageTitle: 'Daniel G. Cosenza | Links, Live OSS Impact & Media Kit | FNX Labs',
    metaDesc: 'Official evergreen link hub, live open-source impact metrics, media kit, verified profiles, and voluntary sponsorship wall for Daniel G. Cosenza, founder of FNX Labs.',
    skip: 'Skip to main content',
    heroBadge: 'Official Link Hub & Media Kit',
    asyncBadge: '100% Async Email Only',
    copyBioBtn: 'Copy Short Bio / Media Kit',
    jumpSupport: 'Support OSS',
    jumpProfiles: 'Verified Profiles',
    navImpact: 'Live Impact',
    navProjects: 'Projects & Tools',
    navProfiles: 'Verified Profiles',
    navSupport: 'Sponsor Wall',
    navMediaKit: 'Media Kit',
    impactTitle: 'Live Open-Source Impact',
    impactSub: 'Machine-verified container supply-chain metrics hydrated directly from the live FNX Labs catalog and release feeds.',
    impactBaseline: 'Baseline verified',
    impactLive: 'Live API snapshot',
    kpiReposLabel: 'Container Repositories',
    kpiReposNote: 'MIT-licensed Debian 13 packaging',
    kpiImagesLabel: 'Published OCI Images',
    kpiImagesNote: 'Identical digests on Hub, GHCR & GitLab',
    kpiOpenSsfLabel: 'OpenSSF Passing',
    kpiOpenSsfNote: 'Cosign, SBOM & SLSA Level 3',
    kpiCvesLabel: 'Fixable CVEs',
    telCi: 'Passing Daily CI',
    telMulti: 'Multi-Arch (amd64 + arm64)',
    telRootless: 'Rootless Runtime',
    telSync: 'Catalog Sync',
    projectsTitle: 'Flagship Projects & Tools',
    projectsSub: 'Open-source infrastructure software, hardened container distributions, and zero-tracker engineering utilities.',
    descCatalog: 'Daily source-built Debian 13 container images with keyless Cosign signatures, SPDX and CycloneDX SBOMs, SLSA Level 3 provenance, and blocking zero-CVE gates.',
    openCatalog: 'Open Catalog',
    descFnxlabs: 'Home of FNX Labs infrastructure engineering, SRE workflows, DevSecOps container hardening standards, and open-source operational tools.',
    visitSite: 'Visit Website',
    descCupo: 'Zero-telemetry cross-platform AI quota monitor covering 46+ providers on macOS, Windows, Linux, and FreeBSD.',
    descIgnis: 'Hardened zero-CVE homelab startpage and curated theme collection engineered for self-hosted infrastructure dashboards.',
    descKorvus: 'Read-only Kubernetes orphaned resource detector and Prometheus exporter for clean, cost-aware cluster operations.',
    descRetro: 'Legal technical reference covering emulator matrices, low-latency tuning, CRT shader mask pairing, ES-DE, Batocera Linux, and CachyOS stacks.',
    freeToolsHeading: 'FNX Labs Free Web Tools',
    toolCheck: 'Audit live HTTP security headers, DNSSEC, SPF/DMARC/DKIM, and HTTPS transport',
    toolStatus: 'Out-of-band Cloudflare edge uptime and latency monitor across sites and registries',
    toolCompose: 'Generate hardened rootless Docker Compose deployments',
    toolAudit: 'Instant Dockerfile and Compose security pre-check plus async written email audit',
    toolRoadmap: 'Public FNX Labs catalog and tooling roadmap',
    toolPortal: 'FNX Labs async client portal for project tickets and written updates',
    toolForum: 'FNX Labs community forum for self-hosting, containers, and retro tech',
    toolBbs: 'Classic web-accessible FNX Labs BBS community board',
    profilesTitle: 'Verified Profiles',
    profilesSub: 'Canonical accounts for code, container registries, writing, videos, and community updates.',
    kindCode: 'Code & GHCR',
    kindRegistry: 'OCI Registry',
    kindMirror: 'Mirror Registry',
    kindUpdates: 'Updates',
    kindVideo: 'Tech & Retro',
    kindBlog: 'Articles',
    kindArchive: 'Archive',
    kindCommunity: 'Community',
    kindFediverse: 'Fediverse',
    kindCareer: 'Professional',
    supportTitle: 'Support & Sponsor Wall',
    supportSub: '100% voluntary donations to sustain daily CI rebuilds, multi-registry mirroring, and free open-source tools. Zero paywalls, zero strings attached.',
    voluntaryBadge: '100% Voluntary · MIT Open Source',
    spKofi: 'Quick voluntary tip with zero platform fee',
    spPatreon: 'Ongoing community patronage',
    spPaypal: 'Direct one-time voluntary contribution',
    cryptoTitle: 'Direct Crypto Support (BEP20 Only)',
    bep20Badge: 'BNB Smart Chain (BEP20) ONLY',
    copyAddress: 'Copy BEP20 Address',
    cryptoWarning: 'Network notice: Send ONLY via BNB Smart Chain (BEP20). Transfers sent over Ethereum (ERC20), Tron (TRC20), native Bitcoin, or native Cardano networks cannot be recovered.',
    mediaTitle: 'Media Kit & Async Contact',
    mediaSub: 'Copy-ready speaker bio and attribution for technical articles, podcasts, and open-source collaborations.',
    mediaBioLabel: 'Short Bio (Conference & Podcast Ready)',
    mediaDetailsLabel: 'Attribution & Contact',
    metaAttrib: 'Canonical Attribution',
    metaEmail: 'Async Email',
    metaPolicy: 'Communication Policy',
    metaPolicyVal: '100% asynchronous written email only.',
    copyShortBio: 'Copy Short Bio',
    copyFullKit: 'Copy Full Media Kit',
    copyEmail: 'Copy Email',
    toastBep20: 'BEP20 address copied. Verify BNB Smart Chain (BEP20) before sending.',
    toastBio: 'Short bio copied to clipboard.',
    toastKit: 'Full media kit copied to clipboard.',
    toastEmail: 'Email address copied: contacto@fnxlabs.net.ar',
    toastFail: 'Clipboard unavailable in this browser context.',
    starsLabel: 'stars',
    releaseFallback: 'Open Source',
  },
  es: {
    pageTitle: 'Daniel G. Cosenza | Enlaces, Impacto Open-Source y Media Kit | FNX Labs',
    metaDesc: 'Hub oficial de enlaces, métricas en vivo de impacto open-source, media kit, perfiles verificados y muro de apoyo voluntario de Daniel G. Cosenza, fundador de FNX Labs.',
    skip: 'Ir al contenido principal',
    heroBadge: 'Hub Oficial de Enlaces y Media Kit',
    asyncBadge: '100% Email Asincrono',
    copyBioBtn: 'Copiar Bio Corta / Media Kit',
    jumpSupport: 'Apoyar OSS',
    jumpProfiles: 'Perfiles Verificados',
    navImpact: 'Impacto en Vivo',
    navProjects: 'Proyectos y Herramientas',
    navProfiles: 'Perfiles Verificados',
    navSupport: 'Muro de Sponsors',
    navMediaKit: 'Media Kit',
    impactTitle: 'Impacto Open Source en Vivo',
    impactSub: 'Metricas verificadas de cadena de suministro de contenedores hidratadas desde el catalogo y releases de FNX Labs.',
    impactBaseline: 'Base verificada',
    impactLive: 'Snapshot API en vivo',
    kpiReposLabel: 'Repositorios de Contenedores',
    kpiReposNote: 'Empaquetado Debian 13 con licencia MIT',
    kpiImagesLabel: 'Imagenes OCI Publicadas',
    kpiImagesNote: 'Digests identicos en Hub, GHCR y GitLab',
    kpiOpenSsfLabel: 'OpenSSF Passing',
    kpiOpenSsfNote: 'Cosign, SBOM y SLSA Nivel 3',
    kpiCvesLabel: 'CVEs Corregibles',
    telCi: 'CI Diario Aprobado',
    telMulti: 'Multi-Arch (amd64 + arm64)',
    telRootless: 'Runtime Rootless',
    telSync: 'Sincronizacion',
    projectsTitle: 'Proyectos y Herramientas Principales',
    projectsSub: 'Software open source de infraestructura, contenedores endurecidos y utilidades de ingenieria sin rastreadores.',
    descCatalog: 'Imagenes Debian 13 compiladas a diario desde fuente oficial con firmas Cosign keyless, SBOMs SPDX y CycloneDX, procedencia SLSA Nivel 3 y cero CVEs corregibles.',
    openCatalog: 'Abrir Catalogo',
    descFnxlabs: 'Sitio principal de FNX Labs: ingenieria de infraestructura, SRE, endurecimiento DevSecOps y herramientas operativas open source.',
    visitSite: 'Visitar Sitio',
    descCupo: 'Monitor multiplataforma de cuotas de IA sin telemetria para mas de 46 proveedores en macOS, Windows, Linux y FreeBSD.',
    descIgnis: 'Pagina de inicio homelab endurecida con cero CVEs y coleccion de temas curados para tableros autoalojados.',
    descKorvus: 'Detector de solo lectura de recursos huerfanos en Kubernetes y exportador Prometheus para operaciones limpias.',
    descRetro: 'Referencia tecnica legal sobre emuladores, baja latencia, shaders CRT, ES-DE, Batocera Linux y stacks CachyOS.',
    freeToolsHeading: 'Herramientas Web Gratuitas de FNX Labs',
    toolCheck: 'Auditar encabezados HTTP, DNSSEC, SPF/DMARC/DKIM y transporte HTTPS en vivo',
    toolStatus: 'Monitor fuera de banda de disponibilidad y latencia desde Cloudflare edge',
    toolCompose: 'Generar stacks Docker Compose rootless endurecidos',
    toolAudit: 'Pre-chequeo instantaneo de Dockerfile y Compose mas auditoria escrita por email',
    toolRoadmap: 'Hoja de ruta publica del catalogo y herramientas de FNX Labs',
    toolPortal: 'Portal asincrono de clientes de FNX Labs para tickets y avances escritos',
    toolForum: 'Foro comunitario de FNX Labs sobre self-hosting, contenedores y retro tech',
    toolBbs: 'Tablon comunitario clasico FNX Labs BBS accesible via web',
    profilesTitle: 'Perfiles Verificados',
    profilesSub: 'Cuentas oficiales de codigo, registros de contenedores, articulos, videos y comunidad.',
    kindCode: 'Codigo y GHCR',
    kindRegistry: 'Registro OCI',
    kindMirror: 'Registro Espejo',
    kindUpdates: 'Novedades',
    kindVideo: 'Tech y Retro',
    kindBlog: 'Articulos',
    kindArchive: 'Archivo',
    kindCommunity: 'Comunidad',
    kindFediverse: 'Fediverso',
    kindCareer: 'Profesional',
    supportTitle: 'Apoyo y Muro de Sponsors',
    supportSub: 'Donaciones 100% voluntarias para sostener compilaciones CI diarias, espejos OCI y herramientas gratuitas. Sin muros de pago y sin compromisos.',
    voluntaryBadge: '100% Voluntario · MIT Open Source',
    spKofi: 'Aporte voluntario rapido sin comision de plataforma',
    spPatreon: 'Apoyo continuo de la comunidad',
    spPaypal: 'Contribucion voluntaria directa por unica vez',
    cryptoTitle: 'Apoyo Cripto Directo (Solo BEP20)',
    bep20Badge: 'SOLO BNB Smart Chain (BEP20)',
    copyAddress: 'Copiar Direccion BEP20',
    cryptoWarning: 'Aviso de red: Enviar UNICAMENTE por BNB Smart Chain (BEP20). Los envios por Ethereum (ERC20), Tron (TRC20), Bitcoin nativo o Cardano nativo se pierden de forma irreversible.',
    mediaTitle: 'Media Kit y Contacto Asincrono',
    mediaSub: 'Biografia lista para copiar y atribucion oficial para charlas, podcasts, articulos y colaboraciones.',
    mediaBioLabel: 'Bio Corta (Listo para Conferencias y Podcasts)',
    mediaDetailsLabel: 'Atribucion y Contacto',
    metaAttrib: 'Atribucion Oficial',
    metaEmail: 'Email Asincrono',
    metaPolicy: 'Politica de Contacto',
    metaPolicyVal: 'Comunicacion 100% asincrona por correo escrito.',
    copyShortBio: 'Copiar Bio Corta',
    copyFullKit: 'Copiar Media Kit Completo',
    copyEmail: 'Copiar Email',
    toastBep20: 'Direccion BEP20 copiada. Verifica la red BNB Smart Chain (BEP20) antes de enviar.',
    toastBio: 'Bio corta copiada al portapapeles.',
    toastKit: 'Media kit completo copiado al portapapeles.',
    toastEmail: 'Email copiado: contacto@fnxlabs.net.ar',
    toastFail: 'Portapapeles no disponible en este navegador.',
    starsLabel: 'estrellas',
    releaseFallback: 'Open Source',
  },
};

function t(key) {
  const dict = I18N[state.lang] || I18N.en;
  return dict[key] || I18N.en[key] || key;
}

function buildShortBio() {
  const m = state.metrics;
  if (state.lang === 'es') {
    return (
      'Daniel G. Cosenza es profesional de IT, SysAdmin, SRE, especialista DevSecOps y fundador de FNX Labs. ' +
      'Mantiene un catalogo open source de ' + m.totalImages + ' repositorios de contenedores (' + m.totalHubImages + ' imagenes OCI publicadas) ' +
      'compiladas a diario desde fuente oficial en Debian 13 con OpenSSF Best Practices aprobado, firmas Cosign keyless, SBOMs, procedencia SLSA Nivel 3 y cero CVEs corregibles. ' +
      'Fuera de la terminal publica notas tecnicas sobre retro gaming, emulacion y shaders CRT en danielcosenza.com.'
    );
  }
  return (
    'Daniel G. Cosenza is an IT Professional, SysAdmin, SRE, DevSecOps practitioner, and founder of FNX Labs. ' +
    'He maintains an open-source catalog of ' + m.totalImages + ' container repositories (' + m.totalHubImages + ' published OCI images) ' +
    'built daily from upstream sources on Debian 13 with OpenSSF Best Practices passing, keyless Cosign signatures, SBOMs, SLSA Level 3 provenance, and zero fixable CVEs. ' +
    'Off the terminal, he writes technical notes on retro gaming, emulation, and CRT shaders at danielcosenza.com.'
  );
}

function buildFullMediaKit() {
  const m = state.metrics;
  const lines = [
    'Name: Daniel G. Cosenza',
    'Attribution: Daniel G. Cosenza from FNX Labs',
    'Tagline: IT Professional · SysAdmin · SRE · DevSecOps · Containers · Geek · Retro Gamer',
    'Role: Founder @ FNX Labs | OpenSSF Passing | Zero-CVE Containers',
    'Async Email: ' + CONTACT_EMAIL + ' (100% asynchronous written email only)',
    'Links Hub: https://links.fnxlabs.net.ar/',
    'Container Catalog: https://catalog.fnxlabs.net.ar/ (' + m.totalImages + ' repos / ' + m.totalHubImages + ' OCI images / ' + m.bestPracticesPassing + '/' + m.totalImages + ' OpenSSF Passing)',
    'Website: https://www.fnxlabs.net.ar/',
    'Blog: https://danielcosenza.com/',
    'Retro Vault: https://retro.danielcosenza.com/',
    'GitHub: https://github.com/dgcosenza',
    '',
    'Short Bio:',
    buildShortBio(),
  ];
  return lines.join('\n');
}

function showToast(message) {
  const el = document.getElementById('copy-toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
  }
  state.toastTimer = window.setTimeout(function hideToast() {
    el.hidden = true;
  }, 3200);
}

async function copyWithFeedback(text, successKey, btnEl) {
  try {
    let ok = false;
    const copiedLabel = state.lang === 'es' ? 'Copiado' : 'Copied';
    if (typeof copyText === 'function') {
      const res = await copyText(text, btnEl, copiedLabel);
      ok = res !== false;
    } else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
    showToast(ok ? t(successKey) : t('toastFail'));
  } catch (_err) {
    showToast(t('toastFail'));
  }
}

function formatUtcStamp(isoString) {
  if (!isoString) return 'Daily UTC';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return 'Daily UTC';
  const y = parsed.getUTCFullYear();
  const mo = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  const h = String(parsed.getUTCHours()).padStart(2, '0');
  const mi = String(parsed.getUTCMinutes()).padStart(2, '0');
  return y + '-' + mo + '-' + d + ' ' + h + ':' + mi + ' UTC';
}

function renderMetrics() {
  const m = state.metrics;
  const setText = function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  };

  const fixableRemaining = Math.max(0, m.totalImages - m.zeroFixableCves);

  setText('kpi-repos', m.totalImages);
  setText('kpi-images', m.totalHubImages);
  setText('kpi-openssf', m.bestPracticesPassing + '/' + m.totalImages);
  setText('kpi-cves', fixableRemaining);
  setText('tel-ci', m.passingCi + '/' + m.totalImages);
  setText('tel-multi', m.multiArchImages);
  setText('tel-rootless', m.rootlessImages);
  setText('tel-updated', formatUtcStamp(m.generatedAt));

  const cveNote = document.getElementById('kpi-cves-note');
  if (cveNote) {
    cveNote.textContent = state.lang === 'es'
      ? m.zeroFixableCves + '/' + m.totalImages + ' puertas bloqueantes Trivy + Grype'
      : m.zeroFixableCves + '/' + m.totalImages + ' blocking Trivy + Grype gates';
  }

  const catalogBadge = document.getElementById('badge-catalog');
  if (catalogBadge) {
    catalogBadge.textContent = state.lang === 'es'
      ? m.totalImages + ' repos · ' + m.totalHubImages + ' imagenes'
      : m.totalImages + ' repos · ' + m.totalHubImages + ' images';
  }

  const statusChip = document.getElementById('impact-status');
  if (statusChip) {
    statusChip.textContent = m.isLive ? t('impactLive') : t('impactBaseline');
    statusChip.classList.toggle('is-live', m.isLive);
  }

  const bioEl = document.getElementById('mediakit-bio-text');
  if (bioEl) {
    bioEl.textContent = buildShortBio();
  }
}

function normalizeReleases(payload) {
  const result = {};
  if (!payload || typeof payload !== 'object') return result;

  const extractItem = function extractItem(keyHint, entry) {
    if (!entry || typeof entry !== 'object') return;
    const rawName = String(entry.repo || entry.full_name || entry.name || keyHint || '').toLowerCase();
    const shortName = rawName.indexOf('/') >= 0 ? rawName.split('/').pop() : rawName;
    if (!shortName) return;
    const tag = entry.tag_name || entry.version || entry.tag || entry.latest_version || (entry.release && entry.release.tag_name) || '';
    const starsRaw = entry.stargazers_count !== undefined
      ? entry.stargazers_count
      : (entry.stars !== undefined ? entry.stars : (entry.repo_stars !== undefined ? entry.repo_stars : null));
    const stars = typeof starsRaw === 'number' && Number.isFinite(starsRaw) ? starsRaw : null;
    result[shortName] = { tag: String(tag || ''), stars: stars };
  };

  if (Array.isArray(payload)) {
    payload.forEach(function eachArr(item) { extractItem('', item); });
    return result;
  }

  const nestedList = payload.releases || payload.repos || payload.projects || payload.items;
  if (Array.isArray(nestedList)) {
    nestedList.forEach(function eachNested(item) { extractItem('', item); });
  } else if (nestedList && typeof nestedList === 'object') {
    Object.keys(nestedList).forEach(function eachKey(k) { extractItem(k, nestedList[k]); });
  }

  ['cupo', 'ignis', 'korvus', 'dgcosenza/cupo', 'dgcosenza/ignis', 'dgcosenza/korvus'].forEach(function eachDirect(k) {
    if (payload[k] && typeof payload[k] === 'object') {
      extractItem(k, payload[k]);
    }
  });

  return result;
}

function renderReleases() {
  ['cupo', 'ignis', 'korvus'].forEach(function updateCard(slug) {
    const badge = document.getElementById('rel-' + slug);
    if (!badge) return;
    const info = state.releases[slug];
    if (!info || (!info.tag && info.stars === null)) {
      badge.textContent = t('releaseFallback');
      return;
    }
    const parts = [];
    if (info.tag) parts.push(info.tag);
    if (info.stars !== null) parts.push(info.stars + ' ' + t('starsLabel'));
    badge.textContent = parts.join(' · ');
  });
}

function applyLanguage(lang) {
  state.lang = lang === 'es' ? 'es' : 'en';
  document.documentElement.lang = state.lang;
  document.title = t('pageTitle');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', t('metaDesc'));
  }
  const nodes = document.querySelectorAll('[data-i18n]');
  Array.from(nodes).forEach(function translateNode(el) {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.textContent = t(key);
    }
  });
  renderMetrics();
  renderReleases();
}

async function hydrateLiveMetrics() {
  const catalogPromise = apiJson('/api/catalog').catch(function ignoreCatalog() { return null; });
  const releasesPromise = apiJson('/api/releases').catch(function ignoreReleases() { return null; });

  const results = await Promise.all([catalogPromise, releasesPromise]);
  const catalogData = results[0];
  const releasesData = results[1];

  if (catalogData && catalogData.summary && typeof catalogData.summary === 'object') {
    const s = catalogData.summary;
    const num = function num(val, fallback) {
      return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
    };
    state.metrics = {
      totalImages: num(s.total_images, DEFAULT_METRICS.totalImages),
      totalHubImages: num(s.total_hub_images, DEFAULT_METRICS.totalHubImages),
      passingCi: num(s.passing_ci, DEFAULT_METRICS.passingCi),
      zeroFixableCves: num(s.zero_fixable_cves, DEFAULT_METRICS.zeroFixableCves),
      bestPracticesPassing: num(s.best_practices_passing, DEFAULT_METRICS.bestPracticesPassing),
      rootlessImages: num(s.rootless_images, DEFAULT_METRICS.rootlessImages),
      multiArchImages: num(s.multi_arch_images, DEFAULT_METRICS.multiArchImages),
      generatedAt: typeof catalogData.generated_at_utc === 'string' ? catalogData.generated_at_utc : '',
      isLive: true,
    };
    renderMetrics();
  }

  if (releasesData) {
    state.releases = normalizeReleases(releasesData);
    renderReleases();
  }
}

function bindEvents() {
  const heroKitBtn = document.getElementById('copy-mediakit-hero');
  if (heroKitBtn) {
    heroKitBtn.addEventListener('click', function onHeroCopy() {
      copyWithFeedback(buildFullMediaKit(), 'toastKit', null);
    });
  }

  const bep20Btn = document.getElementById('copy-bep20-btn');
  if (bep20Btn) {
    bep20Btn.addEventListener('click', function onBep20Copy() {
      copyWithFeedback(BEP20_ADDRESS, 'toastBep20', bep20Btn);
    });
  }

  const shortBioBtn = document.getElementById('copy-short-bio');
  if (shortBioBtn) {
    shortBioBtn.addEventListener('click', function onBioCopy() {
      copyWithFeedback(buildShortBio(), 'toastBio', shortBioBtn);
    });
  }

  const fullKitBtn = document.getElementById('copy-full-kit');
  if (fullKitBtn) {
    fullKitBtn.addEventListener('click', function onFullKitCopy() {
      copyWithFeedback(buildFullMediaKit(), 'toastKit', fullKitBtn);
    });
  }

  const emailBtn = document.getElementById('copy-email-btn');
  if (emailBtn) {
    emailBtn.addEventListener('click', function onEmailCopy() {
      copyWithFeedback(CONTACT_EMAIL, 'toastEmail', emailBtn);
    });
  }
}

function boot() {
  if (typeof initShell === 'function') {
    initShell({
      appId: 'links',
      title: 'Links & Media Kit',
      bilingual: true,
    });
  }

  if (typeof getLang === 'function') {
    const initial = getLang();
    if (initial === 'es' || initial === 'en') {
      state.lang = initial;
    }
  }

  if (typeof onLangChange === 'function') {
    onLangChange(function handleLangChange(nextLang) {
      applyLanguage(nextLang);
    });
  }

  applyLanguage(state.lang);
  bindEvents();
  hydrateLiveMetrics();
}

boot();
