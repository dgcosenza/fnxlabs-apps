import {
  initShell,
  escapeHtml,
  copyText,
  apiJson,
  getLang,
  onLangChange
} from '/shared/shell.js?v=20270101b';

const MAX_PRECHECK_CHARS = 48000;
const CONTACT_EMAIL = 'contacto@fnxlabs.net.ar';

const SAMPLE_VULNERABLE_COMPOSE = [
  'services:',
  '  webapp:',
  '    image: node:latest',
  '    privileged: true',
  '    ports:',
  '      - "0.0.0.0:3000:3000"',
  '    environment:',
  '      - API_KEY=demo_plaintext_token_987654',
  '      - PASSWORD=InsecureDemoPass2026!',
  '    volumes:',
  '      - /var/run/docker.sock:/var/run/docker.sock',
  '      - ./app:/app',
  '  db:',
  '    image: postgres:latest',
  '    ports:',
  '      - "5432:5432"',
  '    environment:',
  '      - POSTGRES_PASSWORD=ProdDbPass2026!'
].join('\n');

const SAMPLE_HARDENED_COMPOSE = [
  'services:',
  '  ignis:',
  '    image: ghcr.io/dgcosenza/ignis@sha256:8f4e2a9c5b71e4c9f8b3c2d1a0e9f7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0',
  '    container_name: ignis',
  '    restart: unless-stopped',
  '    user: "1000:1000"',
  '    read_only: true',
  '    cap_drop:',
  '      - ALL',
  '    security_opt:',
  '      - no-new-privileges:true',
  '    tmpfs:',
  '      - /tmp:noexec,nosuid,size=64m',
  '    pids_limit: 128',
  '    mem_limit: 256m',
  '    environment:',
  '      - PASSWORD_FILE=/run/secrets/password',
  '    secrets:',
  '      - password',
  '    volumes:',
  '      - ./data:/app/data',
  '    ports:',
  '      - "127.0.0.1:5005:5005"',
  '    healthcheck:',
  '      test: ["CMD", "node", "/app/healthcheck.js"]',
  '      interval: 30s',
  '      timeout: 5s',
  '      retries: 3',
  '',
  'secrets:',
  '  password:',
  '    file: ./secrets/password'
].join('\n');

const I18N = {
  en: {
    pageTitle: 'FNX Labs Async Mini-Audit Portal - 100% Written Report by Email',
    metaDesc: 'FNX Labs 100% asynchronous email-only infrastructure and container security mini-audit portal. Instant free Dockerfile and Compose pre-check plus written engineering review within 48 business hours.',
    placeholderPrecheck: 'Paste a Dockerfile or docker-compose.yml here, or click a sample template above',
    placeholderStack: 'Describe your stack (Debian/Docker/Cloudflare/GitHub Actions), primary trigger (CVE cleanup, SOC 2 prep, PQC TLS, zero-drift IaC), and desired timeline',
    lines: 'lines',
    bytes: 'bytes',
    detectedHint: 'Detected',
    errEmptyContent: 'Paste a Dockerfile or docker-compose.yml before running the pre-check.',
    errTooShort: 'Content looks too short. Paste at least 8 characters of a Dockerfile or Compose manifest.',
    errTooLarge: 'Input exceeds the 48,000-character pre-check limit. Trim unrelated comments or split the file.',
    runningPrecheck: 'Analyzing manifest',
    runPrecheck: 'Run Instant Pre-Check',
    scoreCaption: 'findings evaluated across container privileges, supply chain, and runtime posture.',
    passAllTitle: 'All static container hardening checks passed',
    passAllDetail: 'No floating tags, privileged flags, Docker socket mounts, root runtime directives, missing capability drops, or plaintext credentials were detected.',
    passAllFix: 'Verify image signatures with Cosign OIDC and maintain daily Trivy + Grype SBOM scans in CI.',
    linePrefix: 'Line',
    filterAll: 'All',
    sevCritical: 'CRITICAL',
    sevHigh: 'HIGH',
    sevMedium: 'MEDIUM',
    sevLow: 'LOW',
    sevPass: 'PASS',
    fixLabel: 'Fix:',
    noMatchingFindings: 'No findings match the selected severity filter.',
    copiedReport: 'Report Copied',
    attachedBadge: 'Pre-Check Attached',
    attachedBannerTitle: 'Pre-Check attached to this audit request',
    attachedBannerDetail: 'Grade {grade} ({score}/100) on {kind} - {critical} critical, {high} high, {medium} medium, {low} low.',
    errNameRequired: 'Enter your name (at least 2 characters).',
    errEmailInvalid: 'Enter a valid email address so we can deliver your written report.',
    errStackRequired: 'Describe your stack and goals (at least 10 characters).',
    submittingRequest: 'Generating async brief',
    submitRequest: 'Submit Async Audit Request',
    copiedBrief: 'Brief Copied',
    copiedId: 'ID Copied',
    scopeLabels: {
      'Container Hardening': 'Container Hardening',
      'Cloudflare & PQC TLS': 'Cloudflare & PQC TLS',
      'Homelab & Linux Hardening': 'Homelab & Linux Hardening',
      'CI/CD & OpenSSF': 'CI/CD & OpenSSF'
    }
  },
  es: {
    pageTitle: 'Portal de Mini-Auditoría Asíncrona FNX Labs - Informe Escrito 100% por Email',
    metaDesc: 'Portal de mini-auditoría de infraestructura y contenedores 100% asíncrona por email de FNX Labs. Pre-chequeo instantáneo gratuito de Dockerfile y Compose más revisión técnica escrita en 48 horas hábiles.',
    placeholderPrecheck: 'Pega aqui un Dockerfile o docker-compose.yml, o usa una plantilla de ejemplo arriba',
    placeholderStack: 'Describe tu stack (Debian/Docker/Cloudflare/GitHub Actions), objetivo principal (limpieza CVE, SOC 2, TLS PQC, IaC sin drift) y plazo deseado',
    lines: 'lineas',
    bytes: 'bytes',
    detectedHint: 'Detectado',
    errEmptyContent: 'Pega un Dockerfile o docker-compose.yml antes de ejecutar el pre-chequeo.',
    errTooShort: 'El contenido es muy corto. Pega al menos 8 caracteres de un Dockerfile o manifiesto Compose.',
    errTooLarge: 'El contenido supera el limite de 48.000 caracteres. Quita comentarios o divide el archivo.',
    runningPrecheck: 'Analizando manifiesto',
    runPrecheck: 'Ejecutar Pre-Chequeo Instantaneo',
    scoreCaption: 'hallazgos evaluados en privilegios de contenedor, cadena de suministro y runtime.',
    passAllTitle: 'Todos los chequeos estaticos de endurecimiento pasaron',
    passAllDetail: 'No se detectaron tags mutables, modo privileged, socket Docker montado, ejecucion como root, falta de cap_drop ni secretos en texto plano.',
    passAllFix: 'Verifica las firmas OCI con Cosign OIDC y mantiene escaneos diarios de Trivy + Grype sobre SBOM en CI.',
    linePrefix: 'Linea',
    filterAll: 'Todos',
    sevCritical: 'CRITICA',
    sevHigh: 'ALTA',
    sevMedium: 'MEDIA',
    sevLow: 'BAJA',
    sevPass: 'OK',
    fixLabel: 'Correccion:',
    noMatchingFindings: 'No hay hallazgos para el filtro de severidad seleccionado.',
    copiedReport: 'Reporte Copiado',
    attachedBadge: 'Pre-Chequeo Adjunto',
    attachedBannerTitle: 'Pre-Chequeo adjuntado a esta solicitud',
    attachedBannerDetail: 'Nota {grade} ({score}/100) en {kind} - {critical} critica, {high} alta, {medium} media, {low} baja.',
    errNameRequired: 'Ingresa tu nombre (al menos 2 caracteres).',
    errEmailInvalid: 'Ingresa un email valido para recibir tu informe escrito.',
    errStackRequired: 'Describe tu stack y objetivos (al menos 10 caracteres).',
    submittingRequest: 'Generando brief asincrono',
    submitRequest: 'Enviar Solicitud de Auditoria Asincrona',
    copiedBrief: 'Brief Copiado',
    copiedId: 'ID Copiado',
    scopeLabels: {
      'Container Hardening': 'Endurecimiento de Contenedores (Container Hardening)',
      'Cloudflare & PQC TLS': 'Cloudflare y TLS Post-Cuantico (PQC)',
      'Homelab & Linux Hardening': 'Endurecimiento Homelab y Linux',
      'CI/CD & OpenSSF': 'CI/CD y OpenSSF Best Practices'
    }
  }
};

const state = {
  lang: 'en',
  activeTab: 'precheck',
  precheckResult: null,
  precheckContent: '',
  precheckAttached: false,
  severityFilter: 'all',
  lastSubmission: null
};

function t(key) {
  const dict = I18N[state.lang] || I18N.en;
  return dict[key] || I18N.en[key] || key;
}

function detectManifestKind(content) {
  const trimmed = content.trim();
  if (!trimmed) {
    return '';
  }
  if (/^\s*FROM\s+\S+/im.test(trimmed)) {
    return 'Dockerfile';
  }
  if (/^\s*services\s*:/im.test(trimmed) || /^\s*image\s*:/im.test(trimmed)) {
    return 'docker-compose.yml';
  }
  return 'manifest';
}

function updateEditorStats() {
  const textarea = document.getElementById('precheck-content');
  const statsEl = document.getElementById('editor-stats');
  if (!textarea || !statsEl) {
    return;
  }
  const value = textarea.value;
  const lineCount = value.length === 0 ? 0 : value.split(/\r?\n/).length;
  const byteCount = new TextEncoder().encode(value).length;
  const kind = detectManifestKind(value);
  let text = lineCount + ' ' + t('lines') + ' / ' + byteCount + ' ' + t('bytes');
  if (kind) {
    text += ' / ' + t('detectedHint') + ': ' + kind;
  }
  statsEl.textContent = text;
}

function showAlert(el, msg) {
  if (!el) {
    return;
  }
  if (!msg) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.textContent = msg;
  el.hidden = false;
}

function setActiveTab(tabName) {
  const target = tabName === 'request' ? 'request' : 'precheck';
  state.activeTab = target;

  const tabs = document.querySelectorAll('[role="tab"][data-tab]');
  for (let i = 0; i < tabs.length; i += 1) {
    const tab = tabs[i];
    const isSelected = tab.getAttribute('data-tab') === target;
    tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    tab.classList.toggle('active', isSelected);
    tab.tabIndex = isSelected ? 0 : -1;
  }

  const panelPrecheck = document.getElementById('panel-precheck');
  const panelRequest = document.getElementById('panel-request');
  if (panelPrecheck) {
    panelPrecheck.hidden = target !== 'precheck';
  }
  if (panelRequest) {
    panelRequest.hidden = target !== 'request';
  }

  try {
    window.history.replaceState(null, '', '#' + target);
  } catch (_err) {
    // Ignore history API limits
  }
}

function normalizePrecheckResponse(raw, fallbackKind) {
  const findingsRaw = Array.isArray(raw && raw.findings) ? raw.findings : [];
  const findings = findingsRaw.map((f, idx) => {
    const sev = String((f && f.severity) || 'low').toLowerCase();
    const validSev =
      sev === 'critical' || sev === 'high' || sev === 'medium' || sev === 'low' || sev === 'pass'
        ? sev
        : 'low';
    const lineNum = typeof (f && f.line) === 'number' && f.line > 0 ? f.line : null;
    return {
      severity: validSev,
      rule: String((f && (f.rule || f.id)) || ('RULE-' + (idx + 1))),
      title: String((f && f.title) || 'Configuration check'),
      detail: String((f && f.detail) || ''),
      fix: String((f && f.fix) || ''),
      line: lineNum
    };
  });
  const scoreNum = typeof (raw && raw.score) === 'number' ? Math.max(0, Math.min(100, Math.round(raw.score))) : 0;
  const grade = String((raw && raw.grade) || scoreToGrade(scoreNum));
  const kind = String((raw && raw.kind) || fallbackKind || 'manifest');
  const summary = typeof (raw && raw.summary) === 'string' ? raw.summary : '';
  return { score: scoreNum, grade, kind, summary, findings };
}

function scoreToGrade(score) {
  if (score >= 95) {
    return 'A+';
  }
  if (score >= 85) {
    return 'A';
  }
  if (score >= 75) {
    return 'B';
  }
  if (score >= 60) {
    return 'C';
  }
  if (score >= 45) {
    return 'D';
  }
  return 'F';
}

function countBySeverity(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, pass: 0 };
  for (let i = 0; i < findings.length; i += 1) {
    const s = findings[i].severity;
    if (typeof counts[s] === 'number') {
      counts[s] += 1;
    }
  }
  return counts;
}

function gradeClassName(grade) {
  const g = String(grade || '').toUpperCase();
  if (g.startsWith('A')) {
    return 'grade-a';
  }
  if (g.startsWith('B')) {
    return 'grade-b';
  }
  if (g.startsWith('C')) {
    return 'grade-c';
  }
  return 'grade-df';
}

function severityBadgeClass(sev) {
  if (sev === 'critical' || sev === 'high') {
    return 'fnx-badge fnx-badge-fail';
  }
  if (sev === 'medium') {
    return 'fnx-badge fnx-badge-warn';
  }
  if (sev === 'pass') {
    return 'fnx-badge fnx-badge-ok';
  }
  return 'fnx-badge fnx-badge-info';
}

function severityLabel(sev) {
  if (sev === 'critical') {
    return t('sevCritical');
  }
  if (sev === 'high') {
    return t('sevHigh');
  }
  if (sev === 'medium') {
    return t('sevMedium');
  }
  if (sev === 'pass') {
    return t('sevPass');
  }
  return t('sevLow');
}

function renderPrecheckResults() {
  const section = document.getElementById('precheck-results');
  if (!section) {
    return;
  }
  const result = state.precheckResult;
  if (!result) {
    section.hidden = true;
    return;
  }

  section.hidden = false;

  const gradeEl = document.getElementById('result-grade');
  const scoreEl = document.getElementById('result-score');
  const kindEl = document.getElementById('result-kind');
  const captionEl = document.getElementById('result-caption');

  if (gradeEl) {
    gradeEl.textContent = result.grade;
    gradeEl.className = 'grade-badge ' + gradeClassName(result.grade);
  }
  if (scoreEl) {
    scoreEl.textContent = String(result.score);
  }
  if (kindEl) {
    kindEl.textContent = result.kind;
  }
  if (captionEl) {
    captionEl.textContent = result.summary
      ? result.summary
      : result.findings.length + ' ' + t('scoreCaption');
  }

  const displayFindings = result.findings.length > 0
    ? result.findings
    : [{
      severity: 'pass',
      rule: 'fnx-hardening-baseline',
      title: t('passAllTitle'),
      detail: t('passAllDetail'),
      fix: t('passAllFix'),
      line: null
    }];

  const counts = countBySeverity(displayFindings);
  const filterRow = document.getElementById('severity-filter-row');
  if (filterRow) {
    const filters = [
      { id: 'all', label: t('filterAll') + ' (' + displayFindings.length + ')' }
    ];
    if (counts.critical > 0) {
      filters.push({ id: 'critical', label: t('sevCritical') + ' (' + counts.critical + ')' });
    }
    filters.push({ id: 'high', label: t('sevHigh') + ' (' + counts.high + ')' });
    filters.push({ id: 'medium', label: t('sevMedium') + ' (' + counts.medium + ')' });
    filters.push({ id: 'low', label: t('sevLow') + ' (' + counts.low + ')' });
    filters.push({ id: 'pass', label: t('sevPass') + ' (' + counts.pass + ')' });

    filterRow.innerHTML = filters
      .map((f) => {
        const active = state.severityFilter === f.id;
        return (
          '<button type="button" class="fnx-pill' + (active ? ' active' : '') + '" data-sev-filter="' + escapeHtml(f.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          escapeHtml(f.label) +
          '</button>'
        );
      })
      .join('');
  }

  const listEl = document.getElementById('findings-list');
  if (listEl) {
    const visible = state.severityFilter === 'all'
      ? displayFindings
      : displayFindings.filter((f) => f.severity === state.severityFilter);

    if (visible.length === 0) {
      listEl.innerHTML = '<div class="fnx-alert">' + escapeHtml(t('noMatchingFindings')) + '</div>';
    } else {
      listEl.innerHTML = visible
        .map((f) => {
          const lineHtml = f.line
            ? '<span class="finding-line-badge">' + escapeHtml(t('linePrefix') + ' ' + f.line) + '</span>'
            : '';
          const fixHtml = f.fix
            ? '<div class="finding-fix"><span class="finding-fix-label">' + escapeHtml(t('fixLabel')) + '</span><span>' + escapeHtml(f.fix) + '</span></div>'
            : '';
          return (
            '<article class="finding-card sev-' + escapeHtml(f.severity) + '">' +
            '<div class="finding-head">' +
            '<span class="' + severityBadgeClass(f.severity) + '">' + escapeHtml(severityLabel(f.severity)) + '</span>' +
            '<span class="finding-rule">' + escapeHtml(f.rule) + '</span>' +
            lineHtml +
            '<h3 class="finding-title">' + escapeHtml(f.title) + '</h3>' +
            '</div>' +
            '<p class="finding-detail">' + escapeHtml(f.detail) + '</p>' +
            fixHtml +
            '</article>'
          );
        })
        .join('');
    }
  }
}

function updateAttachedBanner() {
  const banner = document.getElementById('attached-precheck-banner');
  const titleEl = document.getElementById('attached-banner-title');
  const detailEl = document.getElementById('attached-banner-detail');
  const tabBadge = document.getElementById('tab-attached-badge');

  const show = Boolean(state.precheckAttached && state.precheckResult);
  if (banner) {
    banner.hidden = !show;
  }
  if (tabBadge) {
    tabBadge.hidden = !show;
    tabBadge.textContent = t('attachedBadge');
  }
  if (!show) {
    return;
  }
  const res = state.precheckResult;
  const c = countBySeverity(res.findings);
  if (titleEl) {
    titleEl.textContent = t('attachedBannerTitle');
  }
  if (detailEl) {
    detailEl.textContent = t('attachedBannerDetail')
      .replace('{grade}', res.grade)
      .replace('{score}', String(res.score))
      .replace('{kind}', res.kind)
      .replace('{critical}', String(c.critical))
      .replace('{high}', String(c.high))
      .replace('{medium}', String(c.medium))
      .replace('{low}', String(c.low));
  }
}

function formatPrecheckTextReport(result) {
  const c = countBySeverity(result.findings);
  const lines = [
    'FNX Labs Instant Security Pre-Check Report',
    'Manifest Type: ' + result.kind,
    'Score: ' + result.score + '/100 (Grade ' + result.grade + ')',
    'Summary: ' + c.critical + ' CRITICAL, ' + c.high + ' HIGH, ' + c.medium + ' MEDIUM, ' + c.low + ' LOW',
    ''
  ];
  if (result.findings.length === 0) {
    lines.push('[PASS] No static hardening issues detected.');
  }
  for (let i = 0; i < result.findings.length; i += 1) {
    const f = result.findings[i];
    const loc = f.line ? ' (Line ' + f.line + ')' : '';
    lines.push('[' + f.severity.toUpperCase() + '] ' + f.rule + loc + ' - ' + f.title);
    if (f.detail) {
      lines.push('  Detail: ' + f.detail);
    }
    if (f.fix) {
      lines.push('  Fix: ' + f.fix);
    }
  }
  return lines.join('\n');
}

function buildAuditBriefText(sub) {
  const lines = [
    'FNX Labs Asynchronous Mini-Audit Brief (Email Only)',
    'Reference ID: ' + sub.id,
    'Name: ' + sub.name,
    'Email: ' + sub.email,
    'Company / Team: ' + (sub.company || 'N/A'),
    'Audit Scope: ' + sub.scope,
    'Target Domain / Repo: ' + (sub.target_domain || 'N/A'),
    'Delivery SLA: Written report by email within 48 business hours (100% async email)',
    ''
  ];
  if (sub.precheck && typeof sub.precheck.score === 'number') {
    lines.push(
      'Attached Pre-Check: Grade ' + (sub.precheck.grade || scoreToGrade(sub.precheck.score)) +
      ' (' + sub.precheck.score + '/100) [' + (sub.precheck.kind || 'manifest') + ']'
    );
    lines.push('');
  }
  lines.push('Stack Summary & Goals:');
  lines.push(sub.stack_summary);
  return lines.join('\n');
}

function buildSafeMailtoUrl(apiMailto, sub, briefText) {
  if (typeof apiMailto === 'string' && apiMailto.toLowerCase().startsWith('mailto:')) {
    return apiMailto;
  }
  const subject = '[FNX Async Audit ' + sub.id + '] ' + sub.scope;
  return 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(briefText);
}

async function handlePrecheckSubmit(event) {
  event.preventDefault();
  const textarea = document.getElementById('precheck-content');
  const errorEl = document.getElementById('precheck-error');
  const submitBtn = document.getElementById('btn-run-precheck');
  const content = textarea ? textarea.value.trim() : '';

  showAlert(errorEl, '');

  if (!content) {
    showAlert(errorEl, t('errEmptyContent'));
    if (textarea) {
      textarea.focus();
    }
    return;
  }
  if (content.length < 8) {
    showAlert(errorEl, t('errTooShort'));
    if (textarea) {
      textarea.focus();
    }
    return;
  }
  if (content.length > MAX_PRECHECK_CHARS) {
    showAlert(errorEl, t('errTooLarge'));
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = t('runningPrecheck');
  }

  try {
    const response = await apiJson('/api/audit/precheck', {
      method: 'POST',
      body: { content }
    });
    state.precheckResult = normalizePrecheckResponse(response, detectManifestKind(content));
    state.precheckContent = content;
    state.precheckAttached = true;
    state.severityFilter = 'all';
    renderPrecheckResults();
    updateAttachedBanner();
  } catch (err) {
    showAlert(errorEl, err && err.message ? err.message : 'Unable to reach /api/audit/precheck.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = t('runPrecheck');
    }
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

async function handleAuditRequestSubmit(event) {
  event.preventDefault();
  const errorEl = document.getElementById('request-error');
  const submitBtn = document.getElementById('btn-submit-audit');

  const nameEl = document.getElementById('audit-name');
  const emailEl = document.getElementById('audit-email');
  const companyEl = document.getElementById('audit-company');
  const scopeEl = document.getElementById('audit-scope');
  const domainEl = document.getElementById('audit-domain');
  const stackEl = document.getElementById('audit-stack');
  const honeypotEl = document.getElementById('audit-website');

  const name = nameEl ? nameEl.value.trim() : '';
  const email = emailEl ? emailEl.value.trim() : '';
  const company = companyEl ? companyEl.value.trim() : '';
  const scope = scopeEl ? scopeEl.value : 'Container Hardening';
  const targetDomain = domainEl ? domainEl.value.trim() : '';
  const rawStack = stackEl ? stackEl.value.trim() : '';
  const website = honeypotEl ? honeypotEl.value : '';

  showAlert(errorEl, '');

  if (name.length < 2) {
    showAlert(errorEl, t('errNameRequired'));
    if (nameEl) {
      nameEl.focus();
    }
    return;
  }
  if (!isValidEmail(email)) {
    showAlert(errorEl, t('errEmailInvalid'));
    if (emailEl) {
      emailEl.focus();
    }
    return;
  }
  if (rawStack.length < 10) {
    showAlert(errorEl, t('errStackRequired'));
    if (stackEl) {
      stackEl.focus();
    }
    return;
  }

  let finalStackSummary = rawStack;
  if (state.precheckAttached && state.precheckResult) {
    const res = state.precheckResult;
    const c = countBySeverity(res.findings);
    const marker = '[Pre-Check Attached: Grade ' + res.grade + ' (' + res.score + '/100) on ' + res.kind + ' | CRIT:' + c.critical + ' HIGH:' + c.high + ' MED:' + c.medium + ' LOW:' + c.low + ']';
    if (finalStackSummary.indexOf('[Pre-Check Attached:') === -1) {
      finalStackSummary = marker + '\n\n' + finalStackSummary;
    }
  }

  const payload = {
    name,
    email,
    company,
    scope,
    target_domain: targetDomain,
    stack_summary: finalStackSummary,
    website
  };
  if (state.precheckAttached && state.precheckContent) {
    payload.manifest = state.precheckContent;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = t('submittingRequest');
  }

  try {
    const response = await apiJson('/api/audit/submit', {
      method: 'POST',
      body: payload
    });
    const refId = String((response && response.id) || ('FNX-AUD-' + Date.now().toString(36).toUpperCase()));
    const precheckInfo = (response && response.precheck) || (state.precheckAttached ? state.precheckResult : null);
    const submission = {
      id: refId,
      name,
      email,
      company,
      scope,
      target_domain: targetDomain,
      stack_summary: finalStackSummary,
      precheck: precheckInfo,
      mailto_url: response && response.mailto_url ? response.mailto_url : ''
    };
    submission.briefText = buildAuditBriefText(submission);
    submission.safeMailto = buildSafeMailtoUrl(submission.mailto_url, submission, submission.briefText);

    state.lastSubmission = submission;
    renderConfirmation(submission);
  } catch (err) {
    showAlert(errorEl, err && err.message ? err.message : 'Unable to submit audit request right now.');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = t('submitRequest');
    }
  }
}

function renderConfirmation(sub) {
  const form = document.getElementById('audit-request-form');
  const attachedBanner = document.getElementById('attached-precheck-banner');
  const confirmEl = document.getElementById('audit-confirmation');
  const refEl = document.getElementById('confirm-ref-id');
  const scopeEl = document.getElementById('confirm-scope');
  const mailtoBtn = document.getElementById('btn-open-mailto');
  const briefPreview = document.getElementById('confirm-brief-preview');

  if (form) {
    form.hidden = true;
  }
  if (attachedBanner) {
    attachedBanner.hidden = true;
  }
  if (confirmEl) {
    confirmEl.hidden = false;
  }
  if (refEl) {
    refEl.textContent = sub.id;
  }
  if (scopeEl) {
    const scopeMap = (I18N[state.lang] && I18N[state.lang].scopeLabels) || I18N.en.scopeLabels;
    scopeEl.textContent = scopeMap[sub.scope] || sub.scope;
  }
  if (mailtoBtn) {
    mailtoBtn.setAttribute('href', sub.safeMailto);
  }
  if (briefPreview) {
    briefPreview.textContent = sub.briefText;
  }
}

function resetRequestForm() {
  const form = document.getElementById('audit-request-form');
  const confirmEl = document.getElementById('audit-confirmation');
  const errorEl = document.getElementById('request-error');
  if (form) {
    form.reset();
    form.hidden = false;
  }
  if (confirmEl) {
    confirmEl.hidden = true;
  }
  showAlert(errorEl, '');
  state.lastSubmission = null;
  updateAttachedBanner();
}

function syncDynamicLanguage(lang) {
  state.lang = lang === 'es' ? 'es' : 'en';
  document.title = t('pageTitle');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute('content', t('metaDesc'));
  }

  const precheckTextarea = document.getElementById('precheck-content');
  if (precheckTextarea) {
    precheckTextarea.setAttribute('placeholder', t('placeholderPrecheck'));
  }

  const stackTextarea = document.getElementById('audit-stack');
  if (stackTextarea) {
    stackTextarea.setAttribute('placeholder', t('placeholderStack'));
  }

  const scopeSelect = document.getElementById('audit-scope');
  if (scopeSelect) {
    const scopeMap = (I18N[state.lang] && I18N[state.lang].scopeLabels) || I18N.en.scopeLabels;
    const options = scopeSelect.options;
    for (let i = 0; i < options.length; i += 1) {
      const val = options[i].value;
      if (scopeMap[val]) {
        options[i].textContent = scopeMap[val];
      }
    }
  }

  updateEditorStats();
  if (state.precheckResult) {
    renderPrecheckResults();
  }
  updateAttachedBanner();
  if (state.lastSubmission) {
    renderConfirmation(state.lastSubmission);
  }
}

function bindEvents() {
  const tabList = document.querySelector('[role="tablist"]');
  if (tabList) {
    tabList.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const btn = target.closest('[role="tab"][data-tab]');
      if (btn) {
        setActiveTab(btn.getAttribute('data-tab'));
      }
    });

    tabList.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const next = state.activeTab === 'precheck' ? 'request' : 'precheck';
        setActiveTab(next);
        const nextTab = document.getElementById('tab-' + next);
        if (nextTab) {
          nextTab.focus();
        }
      }
    });
  }

  const textarea = document.getElementById('precheck-content');
  if (textarea) {
    textarea.addEventListener('input', updateEditorStats);
  }

  const btnVuln = document.getElementById('btn-sample-vulnerable');
  if (btnVuln && textarea) {
    btnVuln.addEventListener('click', () => {
      textarea.value = SAMPLE_VULNERABLE_COMPOSE;
      updateEditorStats();
      showAlert(document.getElementById('precheck-error'), '');
    });
  }

  const btnHardened = document.getElementById('btn-sample-hardened');
  if (btnHardened && textarea) {
    btnHardened.addEventListener('click', () => {
      textarea.value = SAMPLE_HARDENED_COMPOSE;
      updateEditorStats();
      showAlert(document.getElementById('precheck-error'), '');
    });
  }

  const btnClear = document.getElementById('btn-clear-precheck');
  if (btnClear && textarea) {
    btnClear.addEventListener('click', () => {
      textarea.value = '';
      state.precheckResult = null;
      state.precheckContent = '';
      state.precheckAttached = false;
      updateEditorStats();
      renderPrecheckResults();
      updateAttachedBanner();
      showAlert(document.getElementById('precheck-error'), '');
      textarea.focus();
    });
  }

  const precheckForm = document.getElementById('precheck-form');
  if (precheckForm) {
    precheckForm.addEventListener('submit', handlePrecheckSubmit);
  }

  const filterRow = document.getElementById('severity-filter-row');
  if (filterRow) {
    filterRow.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      const btn = target.closest('[data-sev-filter]');
      if (btn) {
        state.severityFilter = btn.getAttribute('data-sev-filter') || 'all';
        renderPrecheckResults();
      }
    });
  }

  const btnCopyPrecheck = document.getElementById('btn-copy-precheck');
  if (btnCopyPrecheck) {
    btnCopyPrecheck.addEventListener('click', () => {
      if (!state.precheckResult) {
        return;
      }
      copyText(formatPrecheckTextReport(state.precheckResult), btnCopyPrecheck, t('copiedReport'));
    });
  }

  const btnAttach = document.getElementById('btn-attach-to-audit');
  if (btnAttach) {
    btnAttach.addEventListener('click', () => {
      if (state.precheckResult) {
        state.precheckAttached = true;
        updateAttachedBanner();
      }
      setActiveTab('request');
      const nameInput = document.getElementById('audit-name');
      if (nameInput) {
        nameInput.focus();
      }
    });
  }

  const btnDetach = document.getElementById('btn-detach-precheck');
  if (btnDetach) {
    btnDetach.addEventListener('click', () => {
      state.precheckAttached = false;
      updateAttachedBanner();
    });
  }

  const requestForm = document.getElementById('audit-request-form');
  if (requestForm) {
    requestForm.addEventListener('submit', handleAuditRequestSubmit);
  }

  const btnCopyRef = document.getElementById('btn-copy-ref');
  if (btnCopyRef) {
    btnCopyRef.addEventListener('click', () => {
      if (state.lastSubmission) {
        copyText(state.lastSubmission.id, btnCopyRef, t('copiedId'));
      }
    });
  }

  const btnCopyBrief = document.getElementById('btn-copy-brief');
  if (btnCopyBrief) {
    btnCopyBrief.addEventListener('click', () => {
      if (state.lastSubmission) {
        copyText(state.lastSubmission.briefText, btnCopyBrief, t('copiedBrief'));
      }
    });
  }

  const btnNewRequest = document.getElementById('btn-new-request');
  if (btnNewRequest) {
    btnNewRequest.addEventListener('click', resetRequestForm);
  }
}

async function hydrateProofPills() {
  try {
    const catalog = await apiJson('/api/catalog');
    const summary = catalog && catalog.summary ? catalog.summary : null;
    if (!summary) return;
    const repos = Number(summary.total_images);
    const images = Number(summary.total_hub_images);
    const openssf = Number(summary.best_practices_passing);
    const openssfEl = document.getElementById('proof-openssf');
    const imagesEl = document.getElementById('proof-images');
    if (openssfEl && Number.isFinite(openssf) && Number.isFinite(repos) && repos > 0) {
      openssfEl.textContent = String(openssf) + '/' + String(repos) + ' OpenSSF Passing';
    }
    if (imagesEl && Number.isFinite(images) && images > 0) {
      imagesEl.textContent = String(images) + ' Hardened Images';
    }
  } catch {
    // Keep neutral baseline labels
  }
}

function boot() {
  initShell({
    appId: 'audit',
    title: 'Async Mini-Audit',
    bilingual: true,
    defaultLang: 'en'
  });

  state.lang = getLang();
  onLangChange(syncDynamicLanguage);
  syncDynamicLanguage(state.lang);

  if (window.location.hash === '#request') {
    setActiveTab('request');
  } else {
    setActiveTab('precheck');
  }

  bindEvents();
  hydrateProofPills();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
