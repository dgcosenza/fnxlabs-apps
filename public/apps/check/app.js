import { initShell, escapeHtml, copyText, apiJson, getLang, onLangChange } from '/shared/shell.js?v=20270101b';

const RING_CIRCUMFERENCE = 364.42;

const I18N = {
  en: {
    pageTitle: 'Security Headers, DNSSEC & Email Auth Auditor | FNX Labs',
    metaDesc: 'Audit live HTTP security headers, HTTPS transport, DNSSEC validation, and SPF, DMARC, DKIM, MX, and CAA records with copyable hardening fixes.',
    eyebrow: 'Edge Security Auditor',
    title: 'Security Headers, DNSSEC & Email Auth Auditor',
    lead: 'Inspect live HTTP security headers, HTTPS transport, DNSSEC validation, and SPF, DMARC, DKIM, MX, and CAA DNS records in seconds.',
    inputLabel: 'Target domain',
    inputPlaceholder: 'fnxlabs.net.ar',
    inputHint: 'Enter a hostname without paths. Share any report using ?domain=hostname.',
    submitBtn: 'Run Audit',
    checkingBtn: 'Checking',
    presetsLabel: 'Quick test:',
    introTitle: 'Four security layers checked live',
    introHeadersTitle: 'HTTP Security Headers',
    introHeadersDesc: 'Verifies Content-Security-Policy, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy with exact remediation snippets.',
    introDnssecTitle: 'DNSSEC Validation',
    introDnssecDesc: 'Confirms cryptographic DNS signing and validated AD responses over DNS-over-HTTPS to prevent cache poisoning and spoofing.',
    introEmailTitle: 'Email Authentication',
    introEmailDesc: 'Audits SPF, DMARC policy enforcement, common DKIM selectors, MX routing, and CAA certificate authority restrictions.',
    introTransportTitle: 'HTTPS Transport',
    introTransportDesc: 'Checks HTTPS reachability, redirect hygiene, final destination URL, and live HTTP response status from Cloudflare edge.',
    reportFor: 'Audit report for',
    copyMd: 'Copy Markdown Report',
    copyLink: 'Copy Shareable Link',
    rerun: 'Re-run Audit',
    copiedMd: 'Markdown report copied to clipboard.',
    copiedLink: 'Shareable audit link copied.',
    copiedSnippet: 'Copied',
    copySnippet: 'Copy fix',
    copyFailed: 'Could not copy automatically. Please copy manually.',
    kpiHeading: 'Summary scores by category',
    kpiHeaders: 'Security Headers',
    kpiDnssec: 'DNSSEC',
    kpiEmail: 'Email Auth',
    kpiTransport: 'Transport',
    filterLabel: 'Filter findings:',
    filterAll: 'All',
    filterFail: 'Fail',
    filterWarn: 'Warn',
    filterPass: 'Pass',
    headersHeading: 'Security Headers',
    dnssecHeading: 'DNSSEC Validation',
    emailHeading: 'Email Authentication & DNS Records',
    transportHeading: 'HTTPS Transport & Delivery',
    colCheck: 'Check',
    colStatus: 'Status',
    colValue: 'Observed Value',
    colDetail: 'Analysis & Remediation',
    remediationLabel: 'Suggested fix',
    notSet: 'Not set',
    noMatches: 'No checks match the selected filter in this section.',
    noChecks: 'No detailed checks were returned for this section.',
    metaFinalUrl: 'Final URL',
    metaHttpStatus: 'HTTP Status',
    metaCheckedAt: 'Checked',
    statusPass: 'Pass',
    statusWarn: 'Warn',
    statusFail: 'Fail',
    statusInfo: 'Info',
    dnssecValidated: 'Validated',
    dnssecUnsigned: 'Unsigned',
    dnssecInvalid: 'Invalid',
    dnssecUnknown: 'Unknown',
    dnssecDefaultPass: 'DNSSEC chain validated successfully by recursive resolver.',
    dnssecDefaultFail: 'DNSSEC is not validated for this domain. Enable DNSSEC at your DNS host and publish the DS record at your registrar.',
    dnssecDefaultFix: 'Enable DNSSEC in your DNS provider (for example Cloudflare DNS > Settings > Enable DNSSEC) and copy the DS record into your domain registrar.',
    emailFound: 'Present',
    emailMissing: 'Missing',
    dkimSelectors: 'DKIM Selectors',
    dkimNone: 'No common DKIM selectors detected',
    transportHttps: 'HTTPS Reachable',
    transportRedirect: 'HTTP to HTTPS Redirect',
    transportRedirects: 'Redirects',
    transportProtocol: 'Protocol',
    transportTls: 'TLS',
    transportServer: 'Server',
    transportLatency: 'Response Time',
    yes: 'Yes',
    no: 'No',
    unreachable: 'Unreachable',
    ptsUnit: 'pts',
    passingLabel: 'passing',
    checksLabel: 'checks',
    loadingMsg: 'Running live security, DNSSEC, and email checks for {domain}',
    invalidDomain: 'Enter a valid domain name such as fnxlabs.net.ar.',
    errorPrefix: 'Audit failed:',
    retryBtn: 'Retry',
    summaryFallback: 'Scored {score}/100 ({grade}) across {total} checks: {pass} passing, {warn} warnings, {fail} failing.',
    gradeAria: 'Security grade {grade}, score {score} out of 100',
    ctaEyebrow: 'FNX Labs Written Hardening',
    ctaTitle: 'Need an asynchronous written audit for your stack?',
    ctaDesc: 'Get a prioritized written remediation report with exact Cloudflare, Nginx, CSP, DNSSEC, and DMARC configurations delivered straight by email. Asynchronous email delivery only.',
    ctaAuditBtn: 'Request Written Audit',
    ctaEmailBtn: 'Email contacto@fnxlabs.net.ar',
    ctaSiteLink: 'Explore FNX Labs',
    mdTitle: 'FNX Labs Security Audit Report',
    mdDomain: 'Domain',
    mdGrade: 'Grade',
    mdScore: 'Score',
    mdChecked: 'Checked At',
    mdFinalUrl: 'Final URL',
    mdHttpStatus: 'HTTP Status',
    mdDnssec: 'DNSSEC',
    mdHeadersSection: 'Security Headers',
    mdEmailSection: 'Email Authentication & DNS Records',
    mdTransportSection: 'HTTPS Transport',
    mdFixPrefix: 'Fix:'
  },
  es: {
    pageTitle: 'Auditor de Cabeceras, DNSSEC y Correo | FNX Labs',
    metaDesc: 'Audita en vivo cabeceras HTTP de seguridad, transporte HTTPS, validación DNSSEC y registros SPF, DMARC, DKIM, MX y CAA con correcciones listas para copiar.',
    eyebrow: 'Auditor de Seguridad Perimetral',
    title: 'Auditor de Cabeceras, DNSSEC y Autenticación de Correo',
    lead: 'Inspecciona en vivo cabeceras de seguridad HTTP, transporte HTTPS, validación DNSSEC y registros SPF, DMARC, DKIM, MX y CAA en segundos.',
    inputLabel: 'Dominio objetivo',
    inputPlaceholder: 'fnxlabs.net.ar',
    inputHint: 'Ingresa un nombre de dominio sin rutas. Comparte cualquier informe con ?domain=dominio.',
    submitBtn: 'Auditar dominio',
    checkingBtn: 'Analizando',
    presetsLabel: 'Prueba rápida:',
    introTitle: 'Cuatro capas de seguridad verificadas en vivo',
    introHeadersTitle: 'Cabeceras de Seguridad HTTP',
    introHeadersDesc: 'Verifica Content-Security-Policy, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy y Permissions-Policy con fragmentos de corrección exactos.',
    introDnssecTitle: 'Validación DNSSEC',
    introDnssecDesc: 'Confirma firma criptográfica DNS y respuestas validadas mediante DNS-over-HTTPS para prevenir envenenamiento de caché y suplantación.',
    introEmailTitle: 'Autenticación de Correo',
    introEmailDesc: 'Audita SPF, política DMARC, selectores DKIM comunes, enrutamiento MX y restricciones de emisores CAA.',
    introTransportTitle: 'Transporte HTTPS',
    introTransportDesc: 'Evalúa disponibilidad HTTPS, higiene de redirecciones, URL final y código HTTP real desde la red de Cloudflare.',
    reportFor: 'Informe de auditoría para',
    copyMd: 'Copiar informe Markdown',
    copyLink: 'Copiar enlace compartible',
    rerun: 'Volver a auditar',
    copiedMd: 'Informe Markdown copiado al portapapeles.',
    copiedLink: 'Enlace compartible copiado.',
    copiedSnippet: 'Copiado',
    copySnippet: 'Copiar fix',
    copyFailed: 'No se pudo copiar automáticamente. Copialo de forma manual.',
    kpiHeading: 'Resumen de puntajes por categoría',
    kpiHeaders: 'Cabeceras HTTP',
    kpiDnssec: 'DNSSEC',
    kpiEmail: 'Correo y DNS',
    kpiTransport: 'Transporte',
    filterLabel: 'Filtrar hallazgos:',
    filterAll: 'Todos',
    filterFail: 'Fallas',
    filterWarn: 'Alertas',
    filterPass: 'Correctos',
    headersHeading: 'Cabeceras de Seguridad',
    dnssecHeading: 'Validación DNSSEC',
    emailHeading: 'Autenticación de Correo y Registros DNS',
    transportHeading: 'Transporte HTTPS y Entrega',
    colCheck: 'Control',
    colStatus: 'Estado',
    colValue: 'Valor observado',
    colDetail: 'Análisis y remediación',
    remediationLabel: 'Corrección sugerida',
    notSet: 'No configurado',
    noMatches: 'Ningún control coincide con el filtro elegido en esta sección.',
    noChecks: 'No se recibieron controles detallados para esta sección.',
    metaFinalUrl: 'URL final',
    metaHttpStatus: 'Código HTTP',
    metaCheckedAt: 'Verificado',
    statusPass: 'OK',
    statusWarn: 'Alerta',
    statusFail: 'Falla',
    statusInfo: 'Info',
    dnssecValidated: 'Validado',
    dnssecUnsigned: 'Sin firmar',
    dnssecInvalid: 'Inválido',
    dnssecUnknown: 'Desconocido',
    dnssecDefaultPass: 'Cadena DNSSEC validada correctamente por el resolver recursivo.',
    dnssecDefaultFail: 'DNSSEC no está validado para este dominio. Activa DNSSEC en tu proveedor DNS y publica el registro DS en tu registrador.',
    dnssecDefaultFix: 'Activa DNSSEC en tu proveedor DNS (por ejemplo Cloudflare DNS > Settings > Enable DNSSEC) y carga el registro DS en tu registrador.',
    emailFound: 'Presente',
    emailMissing: 'Ausente',
    dkimSelectors: 'Selectores DKIM',
    dkimNone: 'No se detectaron selectores DKIM comunes',
    transportHttps: 'HTTPS activo',
    transportRedirect: 'Redirección HTTP a HTTPS',
    transportRedirects: 'Redirecciones',
    transportProtocol: 'Protocolo',
    transportTls: 'TLS',
    transportServer: 'Servidor',
    transportLatency: 'Tiempo de respuesta',
    yes: 'Sí',
    no: 'No',
    unreachable: 'Inalcanzable',
    ptsUnit: 'pts',
    passingLabel: 'correctos',
    checksLabel: 'controles',
    loadingMsg: 'Ejecutando análisis en vivo de seguridad, DNSSEC y correo para {domain}',
    invalidDomain: 'Ingresa un dominio válido como fnxlabs.net.ar.',
    errorPrefix: 'Error en la auditoría:',
    retryBtn: 'Reintentar',
    summaryFallback: 'Puntaje {score}/100 ({grade}) en {total} controles: {pass} correctos, {warn} alertas, {fail} fallas.',
    gradeAria: 'Calificación {grade}, puntaje {score} de 100',
    ctaEyebrow: 'Hardening Escrito FNX Labs',
    ctaTitle: 'Necesitas una auditoría escrita y asincrónica para tu infraestructura?',
    ctaDesc: 'Recibe un informe escrito y priorizado con configuraciones exactas de Cloudflare, Nginx, CSP, DNSSEC y DMARC directo por correo. Entrega asincrónica exclusivamente por correo.',
    ctaAuditBtn: 'Solicitar auditoría escrita',
    ctaEmailBtn: 'Escribir a contacto@fnxlabs.net.ar',
    ctaSiteLink: 'Explorar FNX Labs',
    mdTitle: 'Informe de Auditoría de Seguridad FNX Labs',
    mdDomain: 'Dominio',
    mdGrade: 'Calificación',
    mdScore: 'Puntaje',
    mdChecked: 'Fecha de análisis',
    mdFinalUrl: 'URL final',
    mdHttpStatus: 'Código HTTP',
    mdDnssec: 'DNSSEC',
    mdHeadersSection: 'Cabeceras de Seguridad',
    mdEmailSection: 'Autenticación de Correo y Registros DNS',
    mdTransportSection: 'Transporte HTTPS',
    mdFixPrefix: 'Corrección:'
  }
};

const state = {
  lang: 'en',
  loading: false,
  currentDomain: '',
  report: null,
  filter: 'all',
  error: '',
  feedbackTimer: null
};

const dom = {
  form: document.getElementById('audit-form'),
  input: document.getElementById('domain-input'),
  submit: document.getElementById('audit-submit'),
  status: document.getElementById('audit-status'),
  intro: document.getElementById('audit-intro'),
  results: document.getElementById('audit-results'),
  gradeBox: document.getElementById('grade-box'),
  gradeSvg: document.getElementById('grade-svg'),
  gradeArc: document.getElementById('grade-ring-arc'),
  gradeLetter: document.getElementById('grade-letter'),
  gradeScore: document.getElementById('grade-score'),
  resultDomain: document.getElementById('result-domain'),
  resultSummary: document.getElementById('result-summary'),
  resultMeta: document.getElementById('result-meta'),
  btnCopyMd: document.getElementById('btn-copy-md'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  btnRerun: document.getElementById('btn-rerun'),
  copyFeedback: document.getElementById('copy-feedback'),
  kpiGrid: document.getElementById('kpi-grid'),
  filterGroup: document.getElementById('filter-group'),
  headersBadge: document.getElementById('headers-badge'),
  headersContainer: document.getElementById('headers-container'),
  dnssecBadge: document.getElementById('dnssec-badge'),
  dnssecContainer: document.getElementById('dnssec-container'),
  emailBadge: document.getElementById('email-badge'),
  emailRecordsStrip: document.getElementById('email-records-strip'),
  emailContainer: document.getElementById('email-container'),
  transportBadge: document.getElementById('transport-badge'),
  transportContainer: document.getElementById('transport-container'),
  ctaEmailLink: document.getElementById('cta-email-link')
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

function sanitizeDomain(raw) {
  if (!raw || typeof raw !== 'string') {
    return '';
  }
  let cleaned = raw.trim().toLowerCase();
  cleaned = cleaned.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  cleaned = cleaned.split('/')[0];
  cleaned = cleaned.split('?')[0];
  cleaned = cleaned.split('#')[0];
  cleaned = cleaned.split('@').pop();
  cleaned = cleaned.replace(/:\d+$/, '');
  cleaned = cleaned.replace(/^\.+|\.+$/g, '');
  const hostPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
  if (!hostPattern.test(cleaned) || cleaned.length > 253) {
    return '';
  }
  return cleaned;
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

function normalizeCheckStatus(raw) {
  const val = String(raw || '').toLowerCase().trim();
  if (val === 'pass' || val === 'ok' || val === 'valid' || val === 'validated' || val === 'good' || val === 'strong') {
    return 'pass';
  }
  if (val === 'warn' || val === 'warning' || val === 'partial' || val === 'info' || val === 'unsigned' || val === 'weak') {
    return 'warn';
  }
  if (val === 'fail' || val === 'error' || val === 'missing' || val === 'invalid' || val === 'bogus' || val === 'bad' || val === 'critical') {
    return 'fail';
  }
  return 'warn';
}

function formatDnsValue(val) {
  if (val === null || val === undefined) {
    return '';
  }
  if (typeof val === 'string') {
    return val.trim();
  }
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  if (Array.isArray(val)) {
    const parts = [];
    for (let i = 0; i < val.length; i += 1) {
      const item = formatDnsValue(val[i]);
      if (item) {
        parts.push(item);
      }
    }
    return parts.join(', ');
  }
  if (typeof val === 'object') {
    if (typeof val.raw === 'string') {
      return val.raw.trim();
    }
    if (typeof val.record === 'string') {
      return val.record.trim();
    }
    if (typeof val.value === 'string') {
      return val.value.trim();
    }
    if (typeof val.exchange === 'string') {
      const prio = val.priority !== undefined ? String(val.priority) + ' ' : '';
      return prio + val.exchange;
    }
    if (typeof val.selector === 'string') {
      return val.selector;
    }
    try {
      return JSON.stringify(val);
    } catch (_err) {
      return '';
    }
  }
  return '';
}

function normalizeCheckList(raw) {
  if (!raw) {
    return [];
  }
  if (Array.isArray(raw)) {
    const list = [];
    for (let i = 0; i < raw.length; i += 1) {
      const item = raw[i];
      if (!item || typeof item !== 'object') {
        continue;
      }
      list.push({
        name: String(item.name || item.header || item.id || 'Check'),
        status: normalizeCheckStatus(item.status),
        value: formatDnsValue(item.value),
        detail: String(item.detail || item.message || item.description || ''),
        fix: String(item.fix || item.remediation || '')
      });
    }
    return list;
  }
  if (typeof raw === 'object') {
    const keys = Object.keys(raw);
    const list = [];
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      const item = raw[key];
      if (item && typeof item === 'object') {
        list.push({
          name: String(item.name || key),
          status: normalizeCheckStatus(item.status),
          value: formatDnsValue(item.value),
          detail: String(item.detail || item.message || ''),
          fix: String(item.fix || item.remediation || '')
        });
      } else {
        list.push({
          name: key,
          status: item ? 'pass' : 'fail',
          value: formatDnsValue(item),
          detail: '',
          fix: ''
        });
      }
    }
    return list;
  }
  return [];
}

function deriveGrade(score) {
  if (score >= 95) {
    return 'A+';
  }
  if (score >= 88) {
    return 'A';
  }
  if (score >= 80) {
    return 'A-';
  }
  if (score >= 73) {
    return 'B+';
  }
  if (score >= 65) {
    return 'B';
  }
  if (score >= 55) {
    return 'C';
  }
  if (score >= 40) {
    return 'D';
  }
  return 'F';
}

function gradeClass(grade) {
  const g = String(grade || 'F').toUpperCase();
  if (g.startsWith('A')) {
    return 'grade-a';
  }
  if (g.startsWith('B')) {
    return 'grade-b';
  }
  if (g.startsWith('C')) {
    return 'grade-c';
  }
  if (g.startsWith('D')) {
    return 'grade-d';
  }
  return 'grade-f';
}

function normalizeEmailChecks(emailObj) {
  const existing = normalizeCheckList(emailObj && emailObj.checks);
  if (existing.length > 0) {
    return existing;
  }
  if (!emailObj || typeof emailObj !== 'object') {
    return [];
  }
  const synthesized = [];
  const spfVal = formatDnsValue(emailObj.spf);
  synthesized.push({
    name: 'SPF',
    status: spfVal ? 'pass' : 'fail',
    value: spfVal,
    detail: spfVal ? 'SPF TXT record published.' : 'No SPF record found.',
    fix: spfVal ? '' : 'v=spf1 include:_spf.example.com -all'
  });
  const dmarcVal = formatDnsValue(emailObj.dmarc);
  const dmarcStrong = /p=(reject|quarantine)/i.test(dmarcVal);
  synthesized.push({
    name: 'DMARC',
    status: dmarcVal ? (dmarcStrong ? 'pass' : 'warn') : 'fail',
    value: dmarcVal,
    detail: dmarcVal ? (dmarcStrong ? 'DMARC enforcement policy active.' : 'DMARC record present but policy is monitoring only (p=none).') : 'No DMARC TXT record at _dmarc.',
    fix: dmarcVal && dmarcStrong ? '' : 'v=DMARC1; p=quarantine; rua=mailto:dmarc@example.com; adkim=s; aspf=s'
  });
  const dkimList = Array.isArray(emailObj.dkim_found) ? emailObj.dkim_found : [];
  synthesized.push({
    name: 'DKIM',
    status: dkimList.length > 0 ? 'pass' : 'warn',
    value: dkimList.join(', '),
    detail: dkimList.length > 0 ? 'DKIM selector keys discovered.' : 'No common DKIM selector detected automatically.',
    fix: ''
  });
  const mxVal = formatDnsValue(emailObj.mx);
  synthesized.push({
    name: 'MX',
    status: mxVal ? 'pass' : 'warn',
    value: mxVal,
    detail: mxVal ? 'MX mail exchangers published.' : 'No MX records found.',
    fix: ''
  });
  const caaVal = formatDnsValue(emailObj.caa);
  synthesized.push({
    name: 'CAA',
    status: caaVal ? 'pass' : 'warn',
    value: caaVal,
    detail: caaVal ? 'CAA restricts certificate issuance.' : 'No CAA record restricts certificate authorities.',
    fix: caaVal ? '' : '0 issue "letsencrypt.org"'
  });
  return synthesized;
}

function normalizeReport(raw, requestedDomain) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const domain = String(data.domain || requestedDomain || '');
  const headers = normalizeCheckList(data.headers);
  const emailObj = data.email && typeof data.email === 'object' ? data.email : {};
  const emailChecks = normalizeEmailChecks(emailObj);
  const dnssecObj = data.dnssec && typeof data.dnssec === 'object' ? data.dnssec : {};
  const transportObj = data.transport && typeof data.transport === 'object' ? data.transport : {};
  const transportChecks = normalizeCheckList(transportObj.checks);

  const allChecks = headers.concat(emailChecks).concat(transportChecks);
  let passCount = 0;
  let warnCount = 0;
  let failCount = 0;
  for (let i = 0; i < allChecks.length; i += 1) {
    if (allChecks[i].status === 'pass') {
      passCount += 1;
    } else if (allChecks[i].status === 'fail') {
      failCount += 1;
    } else {
      warnCount += 1;
    }
  }

  let score = Number(data.score);
  if (!Number.isFinite(score)) {
    const total = allChecks.length + 1;
    const dnsPass = dnssecObj.validated === true ? 1 : 0;
    score = Math.round(((passCount + dnsPass) / Math.max(total, 1)) * 100);
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const grade = String(data.grade || deriveGrade(score));

  const dkimFound = Array.isArray(emailObj.dkim_found)
    ? emailObj.dkim_found.map(function (item) {
      return formatDnsValue(item);
    }).filter(Boolean)
    : [];

  return {
    domain: domain,
    checked_at: data.checked_at || new Date().toISOString(),
    final_url: String(data.final_url || transportObj.final_url || ''),
    http_status: data.http_status !== undefined ? data.http_status : transportObj.http_status,
    score: score,
    grade: grade,
    summary: typeof data.summary === 'string' ? data.summary.trim() : '',
    categories: data.categories && typeof data.categories === 'object' ? data.categories : null,
    transport: transportObj,
    transportChecks: transportChecks,
    headers: headers,
    dnssec: {
      validated: dnssecObj.validated === true,
      status: String(dnssecObj.status || (dnssecObj.validated === true ? 'validated' : 'unsigned')),
      detail: String(dnssecObj.detail || ''),
      fix: String(dnssecObj.fix || '')
    },
    email: {
      spf: formatDnsValue(emailObj.spf),
      dmarc: formatDnsValue(emailObj.dmarc),
      mx: formatDnsValue(emailObj.mx),
      caa: formatDnsValue(emailObj.caa),
      dkim_found: dkimFound,
      checks: emailChecks
    },
    counts: {
      total: allChecks.length,
      pass: passCount,
      warn: warnCount,
      fail: failCount
    }
  };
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
    return new Intl.DateTimeFormat(state.lang === 'es' ? 'es-AR' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'medium'
    }).format(date);
  } catch (_err) {
    return date.toISOString();
  }
}

function countByStatus(checks) {
  let pass = 0;
  let warn = 0;
  let fail = 0;
  for (let i = 0; i < checks.length; i += 1) {
    if (checks[i].status === 'pass') {
      pass += 1;
    } else if (checks[i].status === 'fail') {
      fail += 1;
    } else {
      warn += 1;
    }
  }
  return { pass: pass, warn: warn, fail: fail, total: checks.length };
}

function createBadge(status, labelOverride) {
  const span = document.createElement('span');
  const norm = status === 'neutral' ? 'neutral' : normalizeCheckStatus(status);
  span.className = 'chk-badge chk-badge-' + norm;
  if (labelOverride) {
    span.textContent = labelOverride;
  } else if (norm === 'pass') {
    span.textContent = t('statusPass');
  } else if (norm === 'fail') {
    span.textContent = t('statusFail');
  } else if (norm === 'warn') {
    span.textContent = t('statusWarn');
  } else {
    span.textContent = t('statusInfo');
  }
  return span;
}

function setStatusBanner(mode, message, allowRetry) {
  dom.status.textContent = '';
  if (!mode) {
    dom.status.hidden = true;
    dom.status.className = 'chk-status';
    return;
  }
  dom.status.hidden = false;
  dom.status.className = 'chk-status chk-status-' + mode;

  const inner = document.createElement('div');
  inner.className = 'chk-status-inner';

  if (mode === 'loading') {
    const spinner = document.createElement('span');
    spinner.className = 'chk-spinner';
    spinner.setAttribute('aria-hidden', 'true');
    inner.appendChild(spinner);
  }

  const text = document.createElement('span');
  text.textContent = message;
  inner.appendChild(text);
  dom.status.appendChild(inner);

  if (allowRetry && state.currentDomain) {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'chk-btn chk-btn-secondary';
    retryBtn.textContent = t('retryBtn');
    retryBtn.addEventListener('click', function () {
      runAudit(state.currentDomain, false);
    });
    dom.status.appendChild(retryBtn);
  }
}

function showCopyFeedback(message) {
  dom.copyFeedback.textContent = message;
  if (state.feedbackTimer) {
    window.clearTimeout(state.feedbackTimer);
  }
  state.feedbackTimer = window.setTimeout(function () {
    dom.copyFeedback.textContent = '';
  }, 2800);
}

async function safeCopy(text) {
  try {
    const res = await copyText(text);
    return res !== false;
  } catch (_err) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_innerErr) {
        return false;
      }
    }
    return false;
  }
}

function buildChecksTable(checks, filter) {
  const filtered = [];
  for (let i = 0; i < checks.length; i += 1) {
    if (filter === 'all' || checks[i].status === filter) {
      filtered.push(checks[i]);
    }
  }

  if (checks.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'chk-empty-filter';
    empty.textContent = t('noChecks');
    return empty;
  }

  if (filtered.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'chk-empty-filter';
    empty.textContent = t('noMatches');
    return empty;
  }

  const wrap = document.createElement('div');
  wrap.className = 'chk-table-wrap';

  const table = document.createElement('table');
  table.className = 'chk-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const colKeys = ['colCheck', 'colStatus', 'colValue', 'colDetail'];
  for (let i = 0; i < colKeys.length; i += 1) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = t(colKeys[i]);
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (let i = 0; i < filtered.length; i += 1) {
    const item = filtered[i];
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.setAttribute('data-label', t('colCheck'));
    const nameSpan = document.createElement('span');
    nameSpan.className = 'chk-check-name';
    nameSpan.textContent = item.name;
    tdName.appendChild(nameSpan);
    tr.appendChild(tdName);

    const tdStatus = document.createElement('td');
    tdStatus.setAttribute('data-label', t('colStatus'));
    tdStatus.appendChild(createBadge(item.status));
    tr.appendChild(tdStatus);

    const tdValue = document.createElement('td');
    tdValue.setAttribute('data-label', t('colValue'));
    if (item.value) {
      const code = document.createElement('code');
      code.className = 'chk-value-code';
      code.textContent = item.value;
      tdValue.appendChild(code);
    } else {
      const missing = document.createElement('span');
      missing.className = 'chk-value-empty';
      missing.textContent = t('notSet');
      tdValue.appendChild(missing);
    }
    tr.appendChild(tdValue);

    const tdDetail = document.createElement('td');
    tdDetail.setAttribute('data-label', t('colDetail'));
    if (item.detail) {
      const p = document.createElement('p');
      p.className = 'chk-detail-text';
      p.textContent = item.detail;
      tdDetail.appendChild(p);
    }

    if (item.fix) {
      tdDetail.appendChild(buildFixBox(item.fix));
    }

    tr.appendChild(tdDetail);
    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function buildFixBox(fixText) {
  const box = document.createElement('div');
  box.className = 'chk-fix-box';

  const head = document.createElement('div');
  head.className = 'chk-fix-head';

  const label = document.createElement('span');
  label.className = 'chk-fix-label';
  label.textContent = t('remediationLabel');
  head.appendChild(label);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chk-copy-snippet';
  btn.textContent = t('copySnippet');
  btn.addEventListener('click', async function () {
    const ok = await safeCopy(fixText);
    if (ok) {
      btn.textContent = t('copiedSnippet');
      window.setTimeout(function () {
        btn.textContent = t('copySnippet');
      }, 2000);
    }
  });
  head.appendChild(btn);

  const pre = document.createElement('pre');
  pre.className = 'chk-fix-pre';
  const code = document.createElement('code');
  code.textContent = fixText;
  pre.appendChild(code);

  box.appendChild(head);
  box.appendChild(pre);
  return box;
}

function renderKpiCards(report) {
  dom.kpiGrid.textContent = '';

  const cats = report.categories;
  const headerStats = countByStatus(report.headers);
  const headerBadgeStatus = headerStats.fail > 0 ? 'fail' : (headerStats.warn > 0 ? 'warn' : 'pass');
  const headerPts = cats && cats.headers ? String(cats.headers.score) + ' / ' + String(cats.headers.max) + ' ' + t('ptsUnit') : '';

  const dnssecValidated = report.dnssec.validated === true;
  const dnssecStatusNorm = dnssecValidated ? 'pass' : normalizeCheckStatus(report.dnssec.status);
  const dnssecLabel = dnssecValidated
    ? t('dnssecValidated')
    : (dnssecStatusNorm === 'fail' ? t('dnssecInvalid') : t('dnssecUnsigned'));
  const dnssecPts = cats && cats.dnssec ? String(cats.dnssec.score) + ' / ' + String(cats.dnssec.max) + ' ' + t('ptsUnit') : '';

  const emailStats = countByStatus(report.email.checks);
  const emailBadgeStatus = emailStats.fail > 0 ? 'fail' : (emailStats.warn > 0 ? 'warn' : 'pass');
  const emailPts = cats && cats.email ? String(cats.email.score) + ' / ' + String(cats.email.max) + ' ' + t('ptsUnit') : '';

  const httpNum = Number(report.http_status);
  const tr = report.transport || {};
  const isHttps = tr.https_ok !== undefined
    ? Boolean(tr.https_ok)
    : (typeof report.final_url === 'string' && report.final_url.toLowerCase().startsWith('https://'));
  const transportOk = isHttps && httpNum >= 200 && httpNum < 400;
  const transportStatus = transportOk ? 'pass' : (httpNum >= 400 || httpNum === 0 || tr.https_ok === false ? 'fail' : 'warn');
  const transportValue = httpNum > 0 ? 'HTTP ' + String(httpNum) : t('unreachable');
  const transportPts = cats && cats.transport ? String(cats.transport.score) + ' / ' + String(cats.transport.max) + ' ' + t('ptsUnit') : '';
  const transportSub = transportPts
    ? transportPts + (tr.latency_ms ? ' | ' + String(tr.latency_ms) + ' ms' : '')
    : (isHttps ? 'HTTPS' : (report.final_url || t('notSet')));

  const cards = [
    {
      title: t('kpiHeaders'),
      value: headerPts || (String(headerStats.pass) + ' / ' + String(headerStats.total)),
      sub: String(headerStats.pass) + ' ' + t('passingLabel') + ', ' + String(headerStats.warn) + ' ' + t('filterWarn').toLowerCase() + ', ' + String(headerStats.fail) + ' ' + t('filterFail').toLowerCase(),
      badge: headerBadgeStatus
    },
    {
      title: t('kpiDnssec'),
      value: dnssecLabel,
      sub: dnssecPts || (report.dnssec.status ? report.dnssec.status.toUpperCase() : t('dnssecUnknown')),
      badge: dnssecStatusNorm
    },
    {
      title: t('kpiEmail'),
      value: emailPts || (String(emailStats.pass) + ' / ' + String(emailStats.total)),
      sub: report.email.dkim_found.length > 0
        ? t('dkimSelectors') + ': ' + String(report.email.dkim_found.length) + ' | ' + String(emailStats.pass) + '/' + String(emailStats.total)
        : String(emailStats.pass) + ' / ' + String(emailStats.total) + ' ' + t('passingLabel'),
      badge: emailBadgeStatus
    },
    {
      title: t('kpiTransport'),
      value: transportValue,
      sub: transportSub,
      badge: transportStatus
    }
  ];

  for (let i = 0; i < cards.length; i += 1) {
    const item = cards[i];
    const card = document.createElement('article');
    card.className = 'chk-kpi-card';

    const head = document.createElement('div');
    head.className = 'chk-kpi-head';

    const title = document.createElement('h3');
    title.className = 'chk-kpi-title';
    title.textContent = item.title;
    head.appendChild(title);
    head.appendChild(createBadge(item.badge));

    const val = document.createElement('p');
    val.className = 'chk-kpi-value';
    val.textContent = item.value;

    const sub = document.createElement('p');
    sub.className = 'chk-kpi-sub';
    sub.textContent = item.sub;

    card.appendChild(head);
    card.appendChild(val);
    card.appendChild(sub);
    dom.kpiGrid.appendChild(card);
  }
}

function renderFilterCounts(report) {
  const counts = report.counts;
  const labels = {
    all: t('filterAll') + ' (' + String(counts.total) + ')',
    fail: t('filterFail') + ' (' + String(counts.fail) + ')',
    warn: t('filterWarn') + ' (' + String(counts.warn) + ')',
    pass: t('filterPass') + ' (' + String(counts.pass) + ')'
  };
  const buttons = dom.filterGroup.querySelectorAll('.chk-filter-btn');
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    const key = btn.getAttribute('data-filter');
    btn.textContent = labels[key] || key;
    const active = key === state.filter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function renderDnssecSection(report) {
  dom.dnssecContainer.textContent = '';
  const dnssec = report.dnssec;
  const statusNorm = dnssec.validated ? 'pass' : normalizeCheckStatus(dnssec.status);
  const badgeText = dnssec.validated
    ? t('dnssecValidated')
    : (statusNorm === 'fail' ? t('dnssecInvalid') : t('dnssecUnsigned'));

  dom.dnssecBadge.textContent = badgeText;

  const panel = document.createElement('div');
  panel.className = 'chk-panel';

  const row = document.createElement('div');
  row.className = 'chk-panel-row';
  row.appendChild(createBadge(statusNorm, badgeText));

  const code = document.createElement('code');
  code.className = 'chk-value-code';
  code.textContent = dnssec.status || badgeText;
  row.appendChild(code);

  const detail = document.createElement('p');
  detail.className = 'chk-detail-text';
  detail.textContent = dnssec.detail || (dnssec.validated ? t('dnssecDefaultPass') : t('dnssecDefaultFail'));

  panel.appendChild(row);
  panel.appendChild(detail);

  if (!dnssec.validated) {
    panel.appendChild(buildFixBox(dnssec.fix || t('dnssecDefaultFix')));
  }

  dom.dnssecContainer.appendChild(panel);
}

function renderEmailSection(report) {
  dom.emailRecordsStrip.textContent = '';
  dom.emailContainer.textContent = '';

  const email = report.email;
  const emailStats = countByStatus(email.checks);
  dom.emailBadge.textContent = String(emailStats.pass) + ' / ' + String(emailStats.total) + ' ' + t('passingLabel');

  const records = [
    { key: 'SPF', value: email.spf },
    { key: 'DMARC', value: email.dmarc },
    { key: t('dkimSelectors'), value: email.dkim_found.length > 0 ? email.dkim_found.join(', ') : '', fallbackText: t('dkimNone') },
    { key: 'MX', value: email.mx },
    { key: 'CAA', value: email.caa }
  ];

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    const card = document.createElement('article');
    card.className = 'chk-record-card';

    const head = document.createElement('div');
    head.className = 'chk-record-head';

    const title = document.createElement('h3');
    title.className = 'chk-record-title';
    title.textContent = rec.key;
    head.appendChild(title);

    const present = Boolean(rec.value);
    head.appendChild(createBadge(present ? 'pass' : 'warn', present ? t('emailFound') : t('emailMissing')));
    card.appendChild(head);

    if (present) {
      const code = document.createElement('code');
      code.className = 'chk-value-code';
      code.textContent = rec.value;
      card.appendChild(code);
    } else {
      const empty = document.createElement('span');
      empty.className = 'chk-value-empty';
      empty.textContent = rec.fallbackText || t('notSet');
      card.appendChild(empty);
    }

    dom.emailRecordsStrip.appendChild(card);
  }

  dom.emailContainer.appendChild(buildChecksTable(email.checks, state.filter));
}

function renderTransportSection(report) {
  dom.transportContainer.textContent = '';
  const tr = report.transport || {};

  const httpNum = Number(report.http_status);
  const isHttps = tr.https_ok !== undefined
    ? Boolean(tr.https_ok)
    : (typeof report.final_url === 'string' && report.final_url.toLowerCase().startsWith('https://'));
  dom.transportBadge.textContent = httpNum > 0 ? 'HTTP ' + String(httpNum) : t('unreachable');

  const dl = document.createElement('dl');
  dl.className = 'chk-facts-grid';

  const facts = [];
  facts.push({
    label: t('metaFinalUrl'),
    value: report.final_url || t('notSet')
  });
  facts.push({
    label: t('metaHttpStatus'),
    value: httpNum > 0 ? String(httpNum) : t('unreachable')
  });
  facts.push({
    label: t('transportHttps'),
    value: tr.https_ok !== undefined
      ? (tr.https_ok ? t('yes') : t('no'))
      : (tr.https !== undefined ? (tr.https ? t('yes') : t('no')) : (isHttps ? t('yes') : t('no')))
  });

  if (tr.http_to_https !== undefined || tr.redirects_to_https !== undefined || tr.http_redirect !== undefined) {
    const flag = tr.http_to_https !== undefined
      ? tr.http_to_https
      : (tr.redirects_to_https !== undefined ? tr.redirects_to_https : tr.http_redirect);
    facts.push({
      label: t('transportRedirect'),
      value: typeof flag === 'boolean' ? (flag ? t('yes') : t('no')) : formatDnsValue(flag)
    });
  }

  if (tr.redirects !== undefined || tr.redirect_count !== undefined) {
    const r = tr.redirect_count !== undefined ? tr.redirect_count : tr.redirects;
    facts.push({
      label: t('transportRedirects'),
      value: Array.isArray(r) ? String(r.length) : formatDnsValue(r)
    });
  }

  if (tr.protocol) {
    facts.push({ label: t('transportProtocol'), value: formatDnsValue(tr.protocol) });
  }
  if (tr.tls || tr.tls_version) {
    facts.push({ label: t('transportTls'), value: formatDnsValue(tr.tls || tr.tls_version) });
  }
  if (tr.server) {
    facts.push({ label: t('transportServer'), value: formatDnsValue(tr.server) });
  }
  if (tr.latency_ms !== undefined || tr.duration_ms !== undefined) {
    const ms = tr.latency_ms !== undefined ? tr.latency_ms : tr.duration_ms;
    facts.push({ label: t('transportLatency'), value: String(ms) + ' ms' });
  }

  for (let i = 0; i < facts.length; i += 1) {
    const box = document.createElement('div');
    box.className = 'chk-fact';
    const dt = document.createElement('dt');
    dt.textContent = facts[i].label;
    const dd = document.createElement('dd');
    dd.textContent = facts[i].value;
    box.appendChild(dt);
    box.appendChild(dd);
    dl.appendChild(box);
  }

  dom.transportContainer.appendChild(dl);

  if (report.transportChecks.length > 0) {
    dom.transportContainer.appendChild(buildChecksTable(report.transportChecks, state.filter));
  }
}

function renderReport(report) {
  dom.intro.hidden = true;
  dom.results.hidden = false;

  const gClass = gradeClass(report.grade);
  dom.gradeBox.className = 'chk-grade-box ' + gClass;
  dom.gradeLetter.textContent = report.grade;
  dom.gradeScore.textContent = String(report.score) + ' / 100';
  dom.gradeSvg.setAttribute('aria-label', t('gradeAria', { grade: report.grade, score: report.score }));

  const offset = RING_CIRCUMFERENCE - (RING_CIRCUMFERENCE * report.score) / 100;
  dom.gradeArc.setAttribute('stroke-dashoffset', offset.toFixed(2));

  dom.resultDomain.textContent = report.domain;
  dom.resultSummary.textContent = report.summary || t('summaryFallback', {
    score: report.score,
    grade: report.grade,
    total: report.counts.total,
    pass: report.counts.pass,
    warn: report.counts.warn,
    fail: report.counts.fail
  });

  dom.resultMeta.textContent = '';

  const metaEntries = [
    { label: t('metaFinalUrl'), value: report.final_url, isUrl: true },
    { label: t('metaHttpStatus'), value: Number(report.http_status) > 0 ? 'HTTP ' + String(report.http_status) : t('unreachable') },
    { label: t('metaCheckedAt'), value: formatDateTime(report.checked_at) }
  ];

  for (let i = 0; i < metaEntries.length; i += 1) {
    const entry = metaEntries[i];
    const item = document.createElement('div');
    item.className = 'chk-meta-item';

    const dt = document.createElement('dt');
    dt.textContent = entry.label + ':';
    const dd = document.createElement('dd');

    if (entry.isUrl && isSafeHttpUrl(entry.value)) {
      const a = document.createElement('a');
      a.className = 'chk-inline-link';
      a.href = entry.value;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = entry.value;
      dd.appendChild(a);
    } else {
      dd.textContent = entry.value || '-';
    }

    item.appendChild(dt);
    item.appendChild(dd);
    dom.resultMeta.appendChild(item);
  }

  renderKpiCards(report);
  renderFilterCounts(report);

  const headerStats = countByStatus(report.headers);
  dom.headersBadge.textContent = String(headerStats.pass) + ' / ' + String(headerStats.total) + ' ' + t('passingLabel');
  dom.headersContainer.textContent = '';
  dom.headersContainer.appendChild(buildChecksTable(report.headers, state.filter));

  renderDnssecSection(report);
  renderEmailSection(report);
  renderTransportSection(report);

  if (dom.ctaEmailLink && report.domain) {
    const subject = encodeURIComponent('Security Audit Request - ' + report.domain);
    dom.ctaEmailLink.href = 'mailto:contacto@fnxlabs.net.ar?subject=' + subject;
  }
}

function buildMarkdownReport(report) {
  const lines = [];
  lines.push('# ' + t('mdTitle') + ': ' + report.domain);
  lines.push('');
  lines.push('- **' + t('mdDomain') + ':** `' + report.domain + '`');
  lines.push('- **' + t('mdGrade') + ':** ' + report.grade + ' (' + String(report.score) + '/100)');
  lines.push('- **' + t('mdChecked') + ':** ' + String(report.checked_at));
  if (report.final_url) {
    lines.push('- **' + t('mdFinalUrl') + ':** ' + report.final_url);
  }
  if (report.http_status !== undefined && report.http_status !== null) {
    lines.push('- **' + t('mdHttpStatus') + ':** ' + String(report.http_status));
  }
  lines.push('- **' + t('mdDnssec') + ':** ' + (report.dnssec.validated ? t('dnssecValidated') : report.dnssec.status));
  lines.push('');

  function appendTable(heading, checks) {
    lines.push('## ' + heading);
    lines.push('');
    lines.push('| ' + t('colCheck') + ' | ' + t('colStatus') + ' | ' + t('colValue') + ' | ' + t('colDetail') + ' |');
    lines.push('| --- | --- | --- | --- |');
    for (let i = 0; i < checks.length; i += 1) {
      const c = checks[i];
      const val = (c.value || t('notSet')).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      const detParts = [];
      if (c.detail) {
        detParts.push(c.detail);
      }
      if (c.fix) {
        detParts.push(t('mdFixPrefix') + ' `' + c.fix + '`');
      }
      const det = detParts.join(' ').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, ' ');
      lines.push('| ' + c.name + ' | ' + c.status.toUpperCase() + ' | `' + val + '` | ' + det + ' |');
    }
    lines.push('');
  }

  appendTable(t('mdHeadersSection'), report.headers);
  appendTable(t('mdEmailSection'), report.email.checks);

  if (report.transportChecks.length > 0) {
    appendTable(t('mdTransportSection'), report.transportChecks);
  }

  lines.push('Report generated via https://check.fnxlabs.net.ar/?domain=' + encodeURIComponent(report.domain));
  return lines.join('\n');
}

function buildShareableUrl(domain) {
  const base = window.location.origin && window.location.origin.startsWith('http')
    ? window.location.origin + window.location.pathname
    : 'https://check.fnxlabs.net.ar/';
  const url = new URL(base);
  url.searchParams.set('domain', domain);
  return url.toString();
}

function updateBrowserUrl(domain) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('domain', domain);
    window.history.replaceState(null, '', url.toString());
  } catch (_err) {
    // Ignore history API restrictions
  }
}

async function runAudit(rawDomain, shouldUpdateUrl) {
  const domain = sanitizeDomain(rawDomain);
  if (!domain) {
    state.error = t('invalidDomain');
    setStatusBanner('error', state.error, false);
    dom.input.focus();
    return;
  }

  state.currentDomain = domain;
  state.loading = true;
  state.error = '';
  dom.input.value = domain;
  dom.submit.disabled = true;
  dom.submit.textContent = t('checkingBtn');

  if (shouldUpdateUrl !== false) {
    updateBrowserUrl(domain);
  }

  setStatusBanner('loading', t('loadingMsg', { domain: domain }), false);

  try {
    const endpoint = '/api/check?domain=' + encodeURIComponent(domain);
    const data = await apiJson(endpoint);
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid response from audit service.');
    }
    if (data.error && !data.headers && !data.grade && data.score === undefined) {
      throw new Error(String(data.error));
    }
    state.report = normalizeReport(data, domain);
    state.filter = 'all';
    setStatusBanner('', '', false);
    renderReport(state.report);
  } catch (err) {
    const rawMsg = err && err.message ? String(err.message) : 'Request failed.';
    const safeMsg = escapeHtml(rawMsg);
    state.error = t('errorPrefix') + ' ' + rawMsg;
    setStatusBanner('error', state.error, Boolean(safeMsg));
  } finally {
    state.loading = false;
    dom.submit.disabled = false;
    dom.submit.textContent = t('submitBtn');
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
    if (key === 'submitBtn' && state.loading) {
      el.textContent = t('checkingBtn');
    } else {
      el.textContent = t(key);
    }
  }

  dom.input.placeholder = t('inputPlaceholder');

  if (state.report) {
    renderReport(state.report);
  }
  if (state.loading && state.currentDomain) {
    setStatusBanner('loading', t('loadingMsg', { domain: state.currentDomain }), false);
  }
}

function bindEvents() {
  dom.form.addEventListener('submit', function (event) {
    event.preventDefault();
    runAudit(dom.input.value, true);
  });

  const presetButtons = document.querySelectorAll('[data-preset]');
  for (let i = 0; i < presetButtons.length; i += 1) {
    presetButtons[i].addEventListener('click', function (event) {
      const preset = event.currentTarget.getAttribute('data-preset');
      if (preset) {
        runAudit(preset, true);
      }
    });
  }

  const filterButtons = dom.filterGroup.querySelectorAll('.chk-filter-btn');
  for (let i = 0; i < filterButtons.length; i += 1) {
    filterButtons[i].addEventListener('click', function (event) {
      const next = event.currentTarget.getAttribute('data-filter');
      if (!next || !state.report) {
        return;
      }
      state.filter = next;
      renderFilterCounts(state.report);
      dom.headersContainer.textContent = '';
      dom.headersContainer.appendChild(buildChecksTable(state.report.headers, state.filter));
      dom.emailContainer.textContent = '';
      dom.emailContainer.appendChild(buildChecksTable(state.report.email.checks, state.filter));
      renderTransportSection(state.report);
    });
  }

  dom.btnCopyMd.addEventListener('click', async function () {
    if (!state.report) {
      return;
    }
    const md = buildMarkdownReport(state.report);
    const ok = await safeCopy(md);
    showCopyFeedback(ok ? t('copiedMd') : t('copyFailed'));
  });

  dom.btnCopyLink.addEventListener('click', async function () {
    if (!state.report) {
      return;
    }
    const shareUrl = buildShareableUrl(state.report.domain);
    const ok = await safeCopy(shareUrl);
    showCopyFeedback(ok ? t('copiedLink') : t('copyFailed'));
  });

  dom.btnRerun.addEventListener('click', function () {
    if (state.currentDomain && !state.loading) {
      runAudit(state.currentDomain, false);
    }
  });
}

function bootstrap() {
  initShell({ appId: 'check', title: 'Check', bilingual: true, defaultLang: 'en' });
  state.lang = normalizeLang(getLang());

  if (typeof onLangChange === 'function') {
    onLangChange(function (nextLang) {
      state.lang = normalizeLang(nextLang || getLang());
      applyTranslations();
    });
  }

  bindEvents();
  applyTranslations();

  const params = new URLSearchParams(window.location.search);
  const initialDomain = params.get('domain');
  if (initialDomain) {
    const cleaned = sanitizeDomain(initialDomain);
    if (cleaned) {
      dom.input.value = cleaned;
      runAudit(cleaned, false);
    } else {
      dom.input.value = initialDomain.trim();
      setStatusBanner('error', t('invalidDomain'), false);
    }
  }
}

bootstrap();
