import { initShell, escapeHtml, copyText, apiJson, getLang, onLangChange } from '/shared/shell.js?v=20270101b';

const SLOT_COUNT = 48;

const I18N = {
  en: {
    pageTitle: 'Service Status & Out-of-Band Uptime | FNX Labs',
    metaDesc: 'Live out-of-band uptime status, HTTP latency metrics, and 48-probe history for FNX Labs production websites, container registries, and Git services.',
    eyebrow: 'Out-of-Band Edge Status',
    stateLoading: 'Checking Edge Telemetry',
    stateOperational: 'All Systems Operational',
    stateDegraded: 'Degraded Performance',
    stateOutage: 'Partial Outage',
    stateError: 'Status Telemetry Unavailable',
    refreshBtn: 'Refresh Status',
    refreshingBtn: 'Refreshing',
    refreshedLive: 'Updated at {time}',
    oobNote: 'Probes run independently every 15 minutes from Cloudflare\'s global edge, completely out-of-band from home and origin infrastructure so this status page stays reachable during origin outages.',
    lastUpdatedLabel: 'Last updated:',
    probeWindowLabel: 'History window:',
    probeWindowValue: '48 edge probes (12 hours)',
    legendLabel: 'Legend:',
    legendOk: 'Operational',
    legendDown: 'Outage',
    legendEmpty: 'No data',
    metricsHeading: 'Fleet telemetry summary',
    metricOnline: 'Services Online',
    metricOnlineSub: 'Monitored endpoints',
    metricUptime: 'Average Uptime',
    metricUptimeSub: 'Across last 48 probes',
    metricLatency: 'Mean Edge Latency',
    metricLatencySub: 'Current HTTP response',
    metricCadence: 'Probe Cadence',
    metricCadenceVal: 'Every 15 minutes',
    metricCadenceSub: 'Cloudflare Workers Cron',
    groupWebsites: 'Production Websites',
    groupRegistries: 'Container Registries & Git',
    groupOther: 'Additional Services',
    groupOnlineCount: '{up} / {total} operational',
    statusOk: 'Operational',
    statusDown: 'Outage',
    statusPending: 'Pending',
    uptimeLabel: 'Uptime:',
    currentLatencyLabel: 'Current:',
    avgLatencyLabel: 'Average:',
    httpLabel: 'HTTP:',
    axisOldest: '12 hours ago',
    axisNewest: 'Latest probe',
    inspectorHint: 'Hover, focus, or select any of the 48 probe bars to inspect exact timestamp, HTTP status, and latency.',
    slotNoData: 'No probe recorded for this slot yet.',
    slotEmptyTitle: 'Slot {index} of 48: No probe data yet',
    slotTitle: '{status} | {time} | HTTP {code} | {latency}',
    openSiteAria: 'Open {name} in a new tab',
    visitService: 'Visit {name}',
    loadingServices: 'Loading live status telemetry from Cloudflare edge',
    noTargets: 'No monitored targets have reported probe history yet.',
    errorPrefix: 'Could not load status telemetry:',
    retryBtn: 'Retry',
    justNow: 'just now',
    minutesAgo: '{n} min ago',
    hoursAgo: '{n} h ago',
    ctaEyebrow: 'FNX Labs Reliability & Security',
    ctaTitle: 'Want resilient monitoring and hardened edge delivery?',
    ctaDesc: 'Inspect any domain live with our security auditor or request an asynchronous written infrastructure review via email. Asynchronous email delivery only.',
    ctaCheckBtn: 'Open Security Auditor',
    ctaAuditBtn: 'Request Written Audit',
    ctaEmailLink: 'contacto@fnxlabs.net.ar'
  },
  es: {
    pageTitle: 'Estado de Servicios y Uptime Fuera de Banda | FNX Labs',
    metaDesc: 'Estado de disponibilidad en vivo fuera de banda, latencia HTTP e historial de 48 sondas para sitios en producción, registros OCI y servicios Git de FNX Labs.',
    eyebrow: 'Estado Perimetral Fuera de Banda',
    stateLoading: 'Consultando telemetría perimetral',
    stateOperational: 'Todos los sistemas operativos',
    stateDegraded: 'Rendimiento degradado',
    stateOutage: 'Interrupción parcial',
    stateError: 'Telemetría de estado no disponible',
    refreshBtn: 'Actualizar estado',
    refreshingBtn: 'Actualizando',
    refreshedLive: 'Actualizado a las {time}',
    oobNote: 'Las sondas se ejecutan de forma independiente cada 15 minutos desde la red global de Cloudflare, completamente fuera de banda respecto a la infraestructura local, para que esta página siga accesible incluso durante caídas de origen.',
    lastUpdatedLabel: 'Última actualización:',
    probeWindowLabel: 'Ventana histórica:',
    probeWindowValue: '48 sondas perimetrales (12 horas)',
    legendLabel: 'Referencia:',
    legendOk: 'Operativo',
    legendDown: 'Caído',
    legendEmpty: 'Sin datos',
    metricsHeading: 'Resumen de telemetría global',
    metricOnline: 'Servicios Activos',
    metricOnlineSub: 'Endpoints monitoreados',
    metricUptime: 'Uptime Promedio',
    metricUptimeSub: 'Últimas 48 sondas',
    metricLatency: 'Latencia Media',
    metricLatencySub: 'Respuesta HTTP actual',
    metricCadence: 'Frecuencia',
    metricCadenceVal: 'Cada 15 minutos',
    metricCadenceSub: 'Cloudflare Workers Cron',
    groupWebsites: 'Sitios Web en Producción',
    groupRegistries: 'Registros de Contenedores y Git',
    groupOther: 'Servicios Adicionales',
    groupOnlineCount: '{up} / {total} operativos',
    statusOk: 'Operativo',
    statusDown: 'Caído',
    statusPending: 'Pendiente',
    uptimeLabel: 'Uptime:',
    currentLatencyLabel: 'Actual:',
    avgLatencyLabel: 'Promedio:',
    httpLabel: 'HTTP:',
    axisOldest: 'Hace 12 horas',
    axisNewest: 'Última sonda',
    inspectorHint: 'Pasa el cursor, enfoca o selecciona cualquiera de las 48 barras para ver fecha exacta, código HTTP y latencia.',
    slotNoData: 'Todavía no hay sonda registrada en este bloque.',
    slotEmptyTitle: 'Bloque {index} de 48: Sin datos aún',
    slotTitle: '{status} | {time} | HTTP {code} | {latency}',
    openSiteAria: 'Abrir {name} en una pestaña nueva',
    visitService: 'Visitar {name}',
    loadingServices: 'Cargando telemetría en vivo desde la red de Cloudflare',
    noTargets: 'Todavía no se registraron objetivos con historial de sondas.',
    errorPrefix: 'No se pudo cargar la telemetría de estado:',
    retryBtn: 'Reintentar',
    justNow: 'recién',
    minutesAgo: 'hace {n} min',
    hoursAgo: 'hace {n} h',
    ctaEyebrow: 'Confiabilidad y Seguridad FNX Labs',
    ctaTitle: 'Buscas monitoreo resiliente y entrega perimetral endurecida?',
    ctaDesc: 'Audita cualquier dominio en vivo con nuestro auditor de seguridad o solicita una revisión escrita y asincrónica por correo. Entrega asincrónica exclusivamente por correo.',
    ctaCheckBtn: 'Abrir Auditor de Seguridad',
    ctaAuditBtn: 'Solicitar auditoría escrita',
    ctaEmailLink: 'contacto@fnxlabs.net.ar'
  }
};

const state = {
  lang: 'en',
  loading: false,
  payload: null,
  error: '',
  selectedSlots: {}
};

const dom = {
  banner: document.getElementById('status-banner'),
  overallDot: document.getElementById('overall-dot'),
  overallHeading: document.getElementById('overall-heading'),
  btnRefresh: document.getElementById('btn-refresh'),
  refreshLive: document.getElementById('refresh-live'),
  updatedAt: document.getElementById('updated-at'),
  errorBox: document.getElementById('status-error'),
  metricOnlineVal: document.getElementById('metric-online-val'),
  metricUptimeVal: document.getElementById('metric-uptime-val'),
  metricLatencyVal: document.getElementById('metric-latency-val'),
  groupsContainer: document.getElementById('status-groups')
};

function t(key, vars) {
  const dict = I18N[state.lang] || I18N.en;
  let str = dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
  if (vars) {
    const keys = Object.keys(vars);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      str = str.split('{' + k + '}').join(String(vars[k]));
    }
  }
  return str;
}

function normalizeLang(raw) {
  return String(raw || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
}

function toBoolOrNull(val) {
  if (val === true || val === 1 || val === '1' || val === 'true') {
    return true;
  }
  if (val === false || val === 0 || val === '0' || val === 'false') {
    return false;
  }
  return null;
}

function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (_err) {
    return false;
  }
}

const dateTimeFormatters = {};
const timeOnlyFormatters = {};

function getDateTimeFormatter(lang) {
  const key = lang === 'es' ? 'es-AR' : 'en-US';
  if (!dateTimeFormatters[key]) {
    dateTimeFormatters[key] = new Intl.DateTimeFormat(key, {
      dateStyle: 'medium',
      timeStyle: 'medium'
    });
  }
  return dateTimeFormatters[key];
}

function getTimeOnlyFormatter(lang) {
  const key = lang === 'es' ? 'es-AR' : 'en-US';
  if (!timeOnlyFormatters[key]) {
    timeOnlyFormatters[key] = new Intl.DateTimeFormat(key, {
      timeStyle: 'medium'
    });
  }
  return timeOnlyFormatters[key];
}

function formatDateTime(iso) {
  if (!iso) {
    return '-';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return String(iso);
  }
  try {
    return getDateTimeFormatter(state.lang).format(date);
  } catch (_err) {
    return date.toISOString();
  }
}

function formatTimeOnly(dateObj) {
  try {
    return getTimeOnlyFormatter(state.lang).format(dateObj);
  } catch (_err) {
    return dateObj.toISOString();
  }
}

function formatRelativeAge(iso) {
  if (!iso) {
    return '';
  }
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) {
    return '';
  }
  const mins = Math.floor(ms / 60000);
  if (mins < 1) {
    return t('justNow');
  }
  if (mins < 60) {
    return t('minutesAgo', { n: mins });
  }
  const hrs = Math.floor(mins / 60);
  return t('hoursAgo', { n: hrs });
}

function formatMs(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) {
    return '-';
  }
  return String(Math.round(n)) + ' ms';
}

function formatPct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) {
    return '-';
  }
  const clamped = Math.max(0, Math.min(100, n));
  return clamped.toFixed(clamped === 100 ? 1 : 2) + '%';
}

function canonicalCategory(rawCategory, targetName, targetUrl) {
  const combined = (String(rawCategory || '') + ' ' + String(targetName || '') + ' ' + String(targetUrl || '')).toLowerCase();
  const raw = String(rawCategory || '').toLowerCase().trim();

  if (
    raw === 'websites' ||
    raw === 'website' ||
    raw === 'web' ||
    raw === 'sites' ||
    raw === 'production' ||
    raw === 'production_websites' ||
    raw === 'production websites' ||
    raw.indexOf('website') !== -1 ||
    raw.indexOf('sitio') !== -1
  ) {
    return 'websites';
  }

  if (
    raw === 'registries' ||
    raw === 'registry' ||
    raw === 'git' ||
    raw === 'containers' ||
    raw === 'container_registries' ||
    raw === 'container registries & git' ||
    raw.indexOf('registr') !== -1 ||
    raw.indexOf('container') !== -1 ||
    raw.indexOf('git') !== -1 ||
    raw.indexOf('infra') !== -1
  ) {
    return 'registries';
  }

  if (!raw) {
    if (combined.indexOf('registry') !== -1 || combined.indexOf('git') !== -1 || combined.indexOf('ghcr') !== -1 || combined.indexOf('docker') !== -1 || combined.indexOf('forgejo') !== -1 || combined.indexOf('gitea') !== -1) {
      return 'registries';
    }
    return 'websites';
  }

  return 'other:' + String(rawCategory).trim();
}

function normalizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) {
    return [];
  }
  const items = [];
  for (let i = 0; i < rawHistory.length; i += 1) {
    const h = rawHistory[i];
    if (!h || typeof h !== 'object') {
      continue;
    }
    items.push({
      ok: toBoolOrNull(h.ok),
      http_status: h.http_status !== undefined && h.http_status !== null ? h.http_status : '-',
      latency_ms: h.latency_ms !== undefined && h.latency_ms !== null ? Number(h.latency_ms) : null,
      checked_at: h.checked_at || '',
      error: h.error ? String(h.error) : ''
    });
  }

  if (items.length >= 2) {
    const firstTs = new Date(items[0].checked_at).getTime();
    const lastTs = new Date(items[items.length - 1].checked_at).getTime();
    if (Number.isFinite(firstTs) && Number.isFinite(lastTs) && firstTs > lastTs) {
      items.reverse();
    }
  }

  if (items.length > SLOT_COUNT) {
    return items.slice(items.length - SLOT_COUNT);
  }
  return items;
}

function padHistoryToSlots(history) {
  const slots = [];
  const missingCount = Math.max(0, SLOT_COUNT - history.length);
  for (let i = 0; i < missingCount; i += 1) {
    slots.push(null);
  }
  for (let i = 0; i < history.length; i += 1) {
    slots.push(history[i]);
  }
  return slots;
}

function normalizeTarget(raw, idx) {
  const item = raw && typeof raw === 'object' ? raw : {};
  const history = normalizeHistory(item.history);
  const latest = history.length > 0 ? history[history.length - 1] : null;

  let currentOk = toBoolOrNull(item.current_ok);
  if (currentOk === null && latest) {
    currentOk = latest.ok;
  }

  let uptimePct = Number(item.uptime_pct);
  if (!Number.isFinite(uptimePct)) {
    if (history.length > 0) {
      let okTotal = 0;
      for (let i = 0; i < history.length; i += 1) {
        if (history[i].ok === true) {
          okTotal += 1;
        }
      }
      uptimePct = (okTotal / history.length) * 100;
    } else {
      uptimePct = NaN;
    }
  }

  let avgLatency = Number(item.avg_latency_ms);
  if (!Number.isFinite(avgLatency) && history.length > 0) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < history.length; i += 1) {
      if (Number.isFinite(history[i].latency_ms)) {
        sum += history[i].latency_ms;
        count += 1;
      }
    }
    avgLatency = count > 0 ? sum / count : NaN;
  }

  const latencyMs = item.latency_ms !== undefined && item.latency_ms !== null
    ? Number(item.latency_ms)
    : (latest && Number.isFinite(latest.latency_ms) ? latest.latency_ms : NaN);

  const httpStatus = item.http_status !== undefined && item.http_status !== null
    ? item.http_status
    : (latest ? latest.http_status : '-');

  const name = String(item.name || item.id || ('Service ' + String(idx + 1)));
  const url = String(item.url || '');

  return {
    id: String(item.id || ('target-' + String(idx))),
    name: name,
    url: url,
    categoryKey: canonicalCategory(item.category, name, url),
    rawCategory: String(item.category || ''),
    current_ok: currentOk,
    http_status: httpStatus,
    latency_ms: latencyMs,
    uptime_pct: uptimePct,
    avg_latency_ms: avgLatency,
    history: history,
    slots: padHistoryToSlots(history)
  };
}

function deriveOverall(rawOverall, targets) {
  const norm = String(rawOverall || '').toLowerCase().trim();
  if (norm === 'operational' || norm === 'degraded' || norm === 'outage') {
    return norm;
  }
  if (!targets || targets.length === 0) {
    return 'operational';
  }
  let downCount = 0;
  for (let i = 0; i < targets.length; i += 1) {
    if (targets[i].current_ok === false) {
      downCount += 1;
    }
  }
  if (downCount === 0) {
    return 'operational';
  }
  if (downCount >= Math.ceil(targets.length / 2)) {
    return 'outage';
  }
  return 'degraded';
}

function normalizeStatusPayload(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const rawTargets = Array.isArray(data.targets) ? data.targets : [];
  const targets = [];
  for (let i = 0; i < rawTargets.length; i += 1) {
    targets.push(normalizeTarget(rawTargets[i], i));
  }
  return {
    updated_at: data.updated_at || new Date().toISOString(),
    overall: deriveOverall(data.overall, targets),
    targets: targets
  };
}

function renderBannerState(overall, updatedAt) {
  dom.banner.classList.remove('st-state-loading', 'st-state-operational', 'st-state-degraded', 'st-state-outage');
  dom.overallDot.classList.remove('st-dot-loading', 'st-dot-operational', 'st-dot-degraded', 'st-dot-outage');

  if (overall === 'operational') {
    dom.banner.classList.add('st-state-operational');
    dom.overallDot.classList.add('st-dot-operational');
    dom.overallHeading.textContent = t('stateOperational');
  } else if (overall === 'degraded') {
    dom.banner.classList.add('st-state-degraded');
    dom.overallDot.classList.add('st-dot-degraded');
    dom.overallHeading.textContent = t('stateDegraded');
  } else if (overall === 'outage') {
    dom.banner.classList.add('st-state-outage');
    dom.overallDot.classList.add('st-dot-outage');
    dom.overallHeading.textContent = t('stateOutage');
  } else if (overall === 'error') {
    dom.banner.classList.add('st-state-outage');
    dom.overallDot.classList.add('st-dot-outage');
    dom.overallHeading.textContent = t('stateError');
  } else {
    dom.banner.classList.add('st-state-loading');
    dom.overallDot.classList.add('st-dot-loading');
    dom.overallHeading.textContent = t('stateLoading');
  }

  if (updatedAt) {
    const abs = formatDateTime(updatedAt);
    const rel = formatRelativeAge(updatedAt);
    dom.updatedAt.textContent = rel ? abs + ' (' + rel + ')' : abs;
  } else {
    dom.updatedAt.textContent = '-';
  }
}

function renderFleetMetrics(targets) {
  const total = targets.length;
  let up = 0;
  let uptimeSum = 0;
  let uptimeCount = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (let i = 0; i < total; i += 1) {
    const item = targets[i];
    if (item.current_ok === true) {
      up += 1;
    }
    if (Number.isFinite(item.uptime_pct)) {
      uptimeSum += item.uptime_pct;
      uptimeCount += 1;
    }
    if (Number.isFinite(item.latency_ms)) {
      latencySum += item.latency_ms;
      latencyCount += 1;
    }
  }

  dom.metricOnlineVal.textContent = total > 0 ? String(up) + ' / ' + String(total) : '-';
  dom.metricUptimeVal.textContent = uptimeCount > 0 ? formatPct(uptimeSum / uptimeCount) : '-';
  dom.metricLatencyVal.textContent = latencyCount > 0 ? formatMs(latencySum / latencyCount) : '-';
}

function renderInspectorContent(inspectorEl, slotData, slotIndex) {
  inspectorEl.textContent = '';

  if (slotIndex === null || slotIndex === undefined) {
    const hint = document.createElement('span');
    hint.className = 'st-inspector-hint';
    hint.textContent = t('inspectorHint');
    inspectorEl.appendChild(hint);
    return;
  }

  const detail = document.createElement('div');
  detail.className = 'st-inspector-detail';

  const tag = document.createElement('span');
  if (!slotData) {
    tag.className = 'st-inspector-tag st-inspector-tag-empty';
    tag.textContent = t('legendEmpty');
    detail.appendChild(tag);

    const msg = document.createElement('span');
    msg.textContent = t('slotNoData');
    detail.appendChild(msg);
  } else {
    const isOk = slotData.ok === true;
    tag.className = 'st-inspector-tag ' + (isOk ? 'st-inspector-tag-ok' : 'st-inspector-tag-down');
    tag.textContent = isOk ? t('statusOk') : t('statusDown');
    detail.appendChild(tag);

    const timeSpan = document.createElement('span');
    timeSpan.textContent = formatDateTime(slotData.checked_at);
    detail.appendChild(timeSpan);

    const codeSpan = document.createElement('span');
    codeSpan.textContent = Number(slotData.http_status) > 0
      ? 'HTTP ' + String(slotData.http_status)
      : (slotData.error || 'HTTP 0');
    detail.appendChild(codeSpan);

    const latSpan = document.createElement('span');
    latSpan.textContent = formatMs(slotData.latency_ms);
    detail.appendChild(latSpan);

    if (!isOk && slotData.error && Number(slotData.http_status) > 0) {
      const errSpan = document.createElement('span');
      errSpan.textContent = slotData.error;
      detail.appendChild(errSpan);
    }
  }

  inspectorEl.appendChild(detail);
}

function buildServiceCard(target) {
  const card = document.createElement('article');
  card.className = 'st-card';

  const head = document.createElement('div');
  head.className = 'st-card-head';

  const ident = document.createElement('div');
  ident.className = 'st-card-ident';

  const nameHeading = document.createElement('h3');
  nameHeading.className = 'st-card-name';
  nameHeading.textContent = target.name;
  ident.appendChild(nameHeading);

  if (isSafeHttpUrl(target.url)) {
    const link = document.createElement('a');
    link.className = 'st-service-link';
    link.href = target.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', t('openSiteAria', { name: target.name }));
    link.textContent = t('visitService', { name: target.name });
    ident.appendChild(link);
  } else if (target.url) {
    const textUrl = document.createElement('span');
    textUrl.className = 'st-service-link';
    textUrl.textContent = target.name;
    ident.appendChild(textUrl);
  }

  const pill = document.createElement('span');
  if (target.current_ok === true) {
    pill.className = 'st-pill st-pill-ok';
    pill.textContent = t('statusOk');
  } else if (target.current_ok === false) {
    pill.className = 'st-pill st-pill-down';
    pill.textContent = t('statusDown');
  } else {
    pill.className = 'st-pill st-pill-pending';
    pill.textContent = t('statusPending');
  }

  head.appendChild(ident);
  head.appendChild(pill);
  card.appendChild(head);

  const statsRow = document.createElement('dl');
  statsRow.className = 'st-stats-row';

  const statItems = [
    { label: t('uptimeLabel'), value: formatPct(target.uptime_pct) },
    { label: t('currentLatencyLabel'), value: formatMs(target.latency_ms) },
    { label: t('avgLatencyLabel'), value: formatMs(target.avg_latency_ms) },
    { label: t('httpLabel'), value: Number(target.http_status) > 0 ? String(target.http_status) : '-' }
  ];

  for (let i = 0; i < statItems.length; i += 1) {
    const stat = document.createElement('div');
    stat.className = 'st-stat';
    const dt = document.createElement('dt');
    dt.textContent = statItems[i].label;
    const dd = document.createElement('dd');
    dd.textContent = statItems[i].value;
    stat.appendChild(dt);
    stat.appendChild(dd);
    statsRow.appendChild(stat);
  }
  card.appendChild(statsRow);

  const historyWrap = document.createElement('div');
  historyWrap.className = 'st-history-wrap';

  const slotsBar = document.createElement('div');
  slotsBar.className = 'st-slots';
  slotsBar.setAttribute('role', 'slider');
  slotsBar.setAttribute('tabindex', '0');
  slotsBar.setAttribute('aria-valuemin', '1');
  slotsBar.setAttribute('aria-valuemax', String(SLOT_COUNT));
  slotsBar.setAttribute('aria-valuenow', String(SLOT_COUNT));
  slotsBar.setAttribute('aria-label', target.name + ' 48-probe uptime history');

  const inspector = document.createElement('div');
  inspector.className = 'st-inspector';
  inspector.setAttribute('aria-live', 'polite');

  const slotNodes = [];
  const slotLabels = [];
  const savedIdx = state.selectedSlots[target.id];
  let activeIdx = savedIdx !== undefined && savedIdx !== null ? savedIdx : SLOT_COUNT - 1;

  function activateSlot(idx, persist) {
    const clamped = Math.max(0, Math.min(slotNodes.length - 1, idx));
    activeIdx = clamped;
    for (let j = 0; j < slotNodes.length; j += 1) {
      slotNodes[j].classList.toggle('is-active', j === clamped);
    }
    slotsBar.setAttribute('aria-valuenow', String(clamped + 1));
    slotsBar.setAttribute('aria-valuetext', slotLabels[clamped] || '');
    if (persist) {
      state.selectedSlots[target.id] = clamped;
    }
    renderInspectorContent(inspector, target.slots[clamped], clamped);
  }

  const slotFrag = document.createDocumentFragment();
  for (let i = 0; i < target.slots.length; i += 1) {
    const slotData = target.slots[i];
    const bar = document.createElement('span');
    bar.dataset.slot = String(i);
    bar.setAttribute('aria-hidden', 'true');

    let label;
    if (!slotData) {
      bar.className = 'st-slot st-slot-empty';
      label = t('slotEmptyTitle', { index: i + 1 });
    } else {
      const isOk = slotData.ok === true;
      bar.className = 'st-slot ' + (isOk ? 'st-slot-ok' : 'st-slot-down');
      label = t('slotTitle', {
        status: isOk ? t('statusOk') : t('statusDown'),
        time: formatDateTime(slotData.checked_at),
        code: String(slotData.http_status),
        latency: formatMs(slotData.latency_ms)
      });
    }
    bar.title = label;
    slotLabels.push(label);
    slotNodes.push(bar);
    slotFrag.appendChild(bar);
  }
  slotsBar.appendChild(slotFrag);

  slotsBar.setAttribute('aria-valuetext', slotLabels[activeIdx] || '');

  slotsBar.addEventListener('mouseover', function (ev) {
    const el = ev.target && ev.target.closest ? ev.target.closest('[data-slot]') : null;
    if (!el) return;
    const idx = Number.parseInt(el.dataset.slot || '', 10);
    if (Number.isFinite(idx)) {
      activateSlot(idx, false);
    }
  });

  slotsBar.addEventListener('click', function (ev) {
    const el = ev.target && ev.target.closest ? ev.target.closest('[data-slot]') : null;
    if (!el) return;
    const idx = Number.parseInt(el.dataset.slot || '', 10);
    if (Number.isFinite(idx)) {
      activateSlot(idx, true);
    }
  });

  slotsBar.addEventListener('focus', function () {
    activateSlot(activeIdx, false);
  });

  slotsBar.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      activateSlot(activeIdx - 1, true);
    } else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      activateSlot(activeIdx + 1, true);
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      activateSlot(0, true);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      activateSlot(slotNodes.length - 1, true);
    }
  });

  slotsBar.addEventListener('mouseleave', function () {
    const pinned = state.selectedSlots[target.id];
    if (pinned !== undefined && pinned !== null) {
      activateSlot(pinned, false);
    } else {
      for (let j = 0; j < slotNodes.length; j += 1) {
        slotNodes[j].classList.remove('is-active');
      }
      renderInspectorContent(inspector, null, null);
    }
  });

  if (savedIdx !== undefined && savedIdx !== null && savedIdx < slotNodes.length) {
    activateSlot(savedIdx, false);
  } else {
    renderInspectorContent(inspector, null, null);
  }

  const axis = document.createElement('div');
  axis.className = 'st-axis';

  const oldestSpan = document.createElement('span');
  oldestSpan.textContent = target.history.length > 0
    ? formatDateTime(target.history[0].checked_at)
    : t('axisOldest');

  const newestSpan = document.createElement('span');
  newestSpan.textContent = target.history.length > 0
    ? formatDateTime(target.history[target.history.length - 1].checked_at)
    : t('axisNewest');

  axis.appendChild(oldestSpan);
  axis.appendChild(newestSpan);

  historyWrap.appendChild(slotsBar);
  historyWrap.appendChild(axis);
  historyWrap.appendChild(inspector);
  card.appendChild(historyWrap);

  return card;
}

function renderGroups(targets) {
  dom.groupsContainer.textContent = '';

  if (!targets || targets.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'st-placeholder';
    empty.textContent = t('noTargets');
    dom.groupsContainer.appendChild(empty);
    return;
  }

  const buckets = {
    websites: [],
    registries: []
  };
  const extraBuckets = {};
  const extraOrder = [];

  for (let i = 0; i < targets.length; i += 1) {
    const target = targets[i];
    if (target.categoryKey === 'websites') {
      buckets.websites.push(target);
    } else if (target.categoryKey === 'registries') {
      buckets.registries.push(target);
    } else {
      const label = target.rawCategory || t('groupOther');
      if (!extraBuckets[label]) {
        extraBuckets[label] = [];
        extraOrder.push(label);
      }
      extraBuckets[label].push(target);
    }
  }

  const sections = [];
  if (buckets.websites.length > 0) {
    sections.push({ id: 'group-websites', title: t('groupWebsites'), items: buckets.websites });
  }
  if (buckets.registries.length > 0) {
    sections.push({ id: 'group-registries', title: t('groupRegistries'), items: buckets.registries });
  }
  for (let i = 0; i < extraOrder.length; i += 1) {
    const lbl = extraOrder[i];
    sections.push({ id: 'group-extra-' + String(i), title: lbl, items: extraBuckets[lbl] });
  }

  for (let i = 0; i < sections.length; i += 1) {
    const sec = sections[i];
    const sectionEl = document.createElement('section');
    sectionEl.className = 'st-group';
    sectionEl.setAttribute('aria-labelledby', sec.id);

    const head = document.createElement('div');
    head.className = 'st-group-head';

    const h2 = document.createElement('h2');
    h2.id = sec.id;
    h2.className = 'st-group-title';
    h2.textContent = sec.title;

    let upCount = 0;
    for (let j = 0; j < sec.items.length; j += 1) {
      if (sec.items[j].current_ok === true) {
        upCount += 1;
      }
    }

    const summary = document.createElement('p');
    summary.className = 'st-group-summary';
    summary.textContent = t('groupOnlineCount', { up: upCount, total: sec.items.length });

    head.appendChild(h2);
    head.appendChild(summary);
    sectionEl.appendChild(head);

    const list = document.createElement('div');
    list.className = 'st-card-list';
    for (let j = 0; j < sec.items.length; j += 1) {
      list.appendChild(buildServiceCard(sec.items[j]));
    }
    sectionEl.appendChild(list);
    dom.groupsContainer.appendChild(sectionEl);
  }
}

function renderError(message) {
  dom.errorBox.textContent = '';
  if (!message) {
    dom.errorBox.hidden = true;
    return;
  }

  dom.errorBox.hidden = false;
  const span = document.createElement('span');
  span.textContent = message;
  dom.errorBox.appendChild(span);

  const retryBtn = document.createElement('button');
  retryBtn.type = 'button';
  retryBtn.className = 'st-btn st-btn-secondary';
  retryBtn.textContent = t('retryBtn');
  retryBtn.addEventListener('click', function () {
    loadStatus(true);
  });
  dom.errorBox.appendChild(retryBtn);
}

function renderAll() {
  if (state.payload) {
    renderError('');
    renderBannerState(state.payload.overall, state.payload.updated_at);
    renderFleetMetrics(state.payload.targets);
    renderGroups(state.payload.targets);
  } else if (state.error) {
    renderBannerState('error', '');
    renderError(state.error);
  } else {
    renderBannerState('loading', '');
    dom.groupsContainer.textContent = '';
    const loadingCard = document.createElement('div');
    loadingCard.className = 'st-placeholder';
    loadingCard.textContent = t('loadingServices');
    dom.groupsContainer.appendChild(loadingCard);
  }
}

async function loadStatus(isManualRefresh) {
  if (state.loading) {
    return;
  }
  state.loading = true;
  state.error = '';
  dom.btnRefresh.disabled = true;
  dom.btnRefresh.textContent = t('refreshingBtn');

  if (!state.payload) {
    renderAll();
  }

  try {
    const raw = await apiJson('/api/status', isManualRefresh ? { cache: 'no-cache' } : undefined);
    if (!raw || typeof raw !== 'object') {
      throw new Error('Invalid status response.');
    }
    state.payload = normalizeStatusPayload(raw);
    renderAll();
    if (isManualRefresh) {
      dom.refreshLive.textContent = t('refreshedLive', { time: formatTimeOnly(new Date()) });
    }
  } catch (err) {
    const rawMsg = err && err.message ? String(err.message) : 'Network error.';
    const safeCheck = escapeHtml(rawMsg);
    state.error = t('errorPrefix') + ' ' + (safeCheck ? rawMsg : 'Network error.');
    renderError(state.error);
    if (!state.payload) {
      renderBannerState('error', '');
      dom.groupsContainer.textContent = '';
    }
  } finally {
    state.loading = false;
    dom.btnRefresh.disabled = false;
    dom.btnRefresh.textContent = t('refreshBtn');
  }
}

function applyTranslations() {
  document.documentElement.lang = state.lang;
  document.title = t('pageTitle');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', t('metaDesc'));
  }

  const nodes = document.querySelectorAll('[data-i18n]');
  for (let i = 0; i < nodes.length; i += 1) {
    const el = nodes[i];
    const key = el.getAttribute('data-i18n');
    if (key === 'refreshBtn' && state.loading) {
      el.textContent = t('refreshingBtn');
    } else {
      el.textContent = t(key);
    }
  }

  renderAll();
}

function bootstrap() {
  initShell({ appId: 'status', title: 'Status', bilingual: true, defaultLang: 'en' });
  state.lang = normalizeLang(getLang());

  if (typeof onLangChange === 'function') {
    onLangChange(function (nextLang) {
      state.lang = normalizeLang(nextLang || getLang());
      applyTranslations();
    });
  }

  dom.btnRefresh.addEventListener('click', function () {
    loadStatus(true);
  });

  // Expose copyText reference cleanly if ever needed by future status permalink actions
  if (typeof copyText !== 'function') {
    dom.refreshLive.textContent = '';
  }

  applyTranslations();
  loadStatus(false);
}

bootstrap();
