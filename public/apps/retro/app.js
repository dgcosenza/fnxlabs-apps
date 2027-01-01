import { initShell, escapeHtml, copyText, getLang, onLangChange } from '/shared/shell.js?v=20270101b';
import {
  SYSTEM_ERAS,
  BACKEND_FILTERS,
  SYSTEM_MATRIX,
  SHADER_PRESETS,
  DISPLAY_CALIBRATION,
  STACK_LAYERS,
  SYNC_BLUEPRINT,
} from './vault-data.js?v=20270101b';

const I18N = {
  en: {
    pageTitle: 'Retro Gaming, Emulation & Shaders Vault | Daniel Cosenza',
    metaDesc: 'Technical reference vault for retro gaming, cycle-accurate emulation, low-latency tuning, CRT and LCD shader mask pairing, ES-DE, Batocera Linux, and CachyOS stacks by Daniel Cosenza.',
    matrixCount: 'Showing {shown} of {total} systems',
    nativePrefix: 'Native: ',
    emuAria: 'Recommended emulators and graphics backends',
    specLatency: 'Latency & Sync Pipeline',
    specScaling: 'Resolution & Scaling Notes',
    specNote: 'Engineering Note',
    refreshPrefix: 'Refresh: ',
    copyTuning: 'Copy Tuning Note',
    shaderCount: 'Showing {shown} of {total} shader presets',
    shaderEmpty: 'No shader presets match the selected display and GPU cost filters.',
    copyShaderPath: 'Copy Preset Path',
    allStackLayers: 'All Stack Layers ({count})',
    copied: 'Copied',
    toastTuning: 'Tuning note copied for {system}.',
    toastShader: 'Shader preset path copied: {preset}',
    toastBlueprint: 'RetroArch + Syncthing blueprint copied to clipboard.'
  },
  es: {
    pageTitle: 'Bóveda de Retro Gaming, Emulación y Shaders | Daniel Cosenza',
    metaDesc: 'Referencia técnica de retro gaming, emulación precisa por ciclo, ajuste de baja latencia, máscaras CRT y LCD, ES-DE, Batocera Linux y stacks CachyOS por Daniel Cosenza.',
    matrixCount: 'Mostrando {shown} de {total} sistemas',
    nativePrefix: 'Nativa: ',
    emuAria: 'Emuladores y backends gráficos recomendados',
    specLatency: 'Latencia y Sincronización',
    specScaling: 'Resolución y Escalado',
    specNote: 'Nota de Ingeniería',
    refreshPrefix: 'Refresco: ',
    copyTuning: 'Copiar Nota de Ajuste',
    shaderCount: 'Mostrando {shown} de {total} presets de shaders',
    shaderEmpty: 'Ningún preset de shader coincide con los filtros de pantalla y GPU seleccionados.',
    copyShaderPath: 'Copiar Ruta del Preset',
    allStackLayers: 'Todas las Capas ({count})',
    copied: 'Copiado',
    toastTuning: 'Nota de ajuste copiada para {system}.',
    toastShader: 'Ruta del preset de shader copiada: {preset}',
    toastBlueprint: 'Plantilla de RetroArch + Syncthing copiada al portapapeles.'
  }
};

const DISPLAY_FILTERS = [
  { id: 'all', label: 'All Displays', labelEs: 'Todas las Pantallas' },
  { id: '1080p', label: '1080p', labelEs: '1080p' },
  { id: '1440p', label: '1440p', labelEs: '1440p' },
  { id: '4k-oled', label: '4K OLED', labelEs: '4K OLED' },
];

const COST_FILTERS = [
  { id: 'all', label: 'All GPU Tiers', labelEs: 'Todos los Niveles GPU' },
  { id: 'light', label: 'Light', labelEs: 'Liviano' },
  { id: 'medium', label: 'Medium', labelEs: 'Medio' },
  { id: 'heavy', label: 'Heavy', labelEs: 'Pesado' },
];

const state = {
  lang: 'en',
  query: '',
  era: 'all',
  backend: 'all',
  displayTier: 'all',
  shaderCost: 'all',
  activeStack: 'all',
  toastTimer: null,
};

function t(key, vars) {
  const dict = I18N[state.lang] || I18N.en;
  let str = dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
  if (vars) {
    Object.keys(vars).forEach(function (k) {
      str = str.split('{' + k + '}').join(String(vars[k]));
    });
  }
  return str;
}

function pickField(obj, enKey, esKey) {
  if (state.lang === 'es' && obj[esKey]) {
    return obj[esKey];
  }
  return obj[enKey];
}

function showToast(msg) {
  const el = document.getElementById('retro-toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  if (state.toastTimer) {
    window.clearTimeout(state.toastTimer);
  }
  state.toastTimer = window.setTimeout(function clearToast() {
    el.hidden = true;
  }, 2800);
}

function renderChipGroup(containerId, items, activeValue, onSelect) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';

  items.forEach(function buildChip(item) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    const isActive = item.id === activeValue;
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    if (isActive) {
      btn.classList.add('is-active');
    }
    btn.textContent = pickField(item, 'label', 'labelEs');
    btn.addEventListener('click', function handleChipClick() {
      onSelect(item.id);
    });
    container.appendChild(btn);
  });
}

function matchesSystem(item) {
  if (state.era !== 'all' && item.era !== state.era) {
    return false;
  }
  if (state.backend !== 'all' && item.features.indexOf(state.backend) === -1) {
    return false;
  }
  if (state.query) {
    const q = state.query.toLowerCase();
    const haystack = [
      item.system,
      item.systemEs || '',
      item.eraLabel,
      item.eraLabelEs || '',
      item.nativeRes,
      item.refreshRate,
      item.refreshRateEs || '',
      item.emulators.join(' '),
      item.backends.join(' '),
      item.latency,
      item.latencyEs || '',
      item.scaling,
      item.scalingEs || '',
      item.notes,
      item.notesEs || '',
    ].join(' ').toLowerCase();
    if (haystack.indexOf(q) === -1) {
      return false;
    }
  }
  return true;
}

function renderMatrix() {
  const grid = document.getElementById('matrix-grid');
  const emptyEl = document.getElementById('matrix-empty');
  const countEl = document.getElementById('matrix-count');
  if (!grid) return;

  const filtered = SYSTEM_MATRIX.filter(matchesSystem);

  if (countEl) {
    countEl.textContent = t('matrixCount', { shown: filtered.length, total: SYSTEM_MATRIX.length });
  }

  if (filtered.length === 0) {
    grid.innerHTML = '';
    if (emptyEl) emptyEl.hidden = false;
    return;
  }

  if (emptyEl) emptyEl.hidden = true;

  const cardsHtml = filtered.map(function buildSystemCard(item) {
    const emuBadges = item.emulators.map(function eachEmu(e) {
      return '<span class="emu-pill">' + escapeHtml(e) + '</span>';
    }).join('');
    const backendBadges = item.backends.map(function eachBackend(b) {
      return '<span class="backend-pill">' + escapeHtml(b) + '</span>';
    }).join('');

    return (
      '<article class="system-card" data-system-id="' + escapeHtml(item.id) + '">' +
        '<div class="system-head">' +
          '<div>' +
            '<h3 class="system-title">' + escapeHtml(pickField(item, 'system', 'systemEs')) + '</h3>' +
            '<p class="system-submeta">' + escapeHtml(item.year) + ' · ' + escapeHtml(t('nativePrefix')) + escapeHtml(item.nativeRes) + '</p>' +
          '</div>' +
          '<span class="era-badge">' + escapeHtml(pickField(item, 'eraLabel', 'eraLabelEs')) + '</span>' +
        '</div>' +
        '<div class="emu-pills" aria-label="' + escapeHtml(t('emuAria')) + '">' +
          emuBadges + backendBadges +
        '</div>' +
        '<dl class="spec-list">' +
          '<div class="spec-row">' +
            '<dt>' + escapeHtml(t('specLatency')) + '</dt>' +
            '<dd>' + escapeHtml(pickField(item, 'latency', 'latencyEs')) + '</dd>' +
          '</div>' +
          '<div class="spec-row">' +
            '<dt>' + escapeHtml(t('specScaling')) + '</dt>' +
            '<dd>' + escapeHtml(pickField(item, 'scaling', 'scalingEs')) + '</dd>' +
          '</div>' +
          '<div class="spec-row">' +
            '<dt>' + escapeHtml(t('specNote')) + '</dt>' +
            '<dd>' + escapeHtml(pickField(item, 'notes', 'notesEs')) + '</dd>' +
          '</div>' +
        '</dl>' +
        '<div class="system-foot">' +
          '<span class="refresh-tag">' + escapeHtml(t('refreshPrefix')) + escapeHtml(pickField(item, 'refreshRate', 'refreshRateEs')) + '</span>' +
          '<button type="button" class="retro-btn retro-btn-sm js-copy-tuning" data-system-id="' + escapeHtml(item.id) + '">' + escapeHtml(t('copyTuning')) + '</button>' +
        '</div>' +
      '</article>'
    );
  }).join('');

  grid.innerHTML = cardsHtml;
}

function renderShaders() {
  const grid = document.getElementById('shader-grid');
  const countEl = document.getElementById('shader-count');
  if (!grid) return;

  const filtered = SHADER_PRESETS.filter(function matchShader(sh) {
    if (state.displayTier !== 'all' && sh.resolutions.indexOf(state.displayTier) === -1) {
      return false;
    }
    if (state.shaderCost !== 'all' && sh.cost !== state.shaderCost) {
      return false;
    }
    return true;
  });

  if (countEl) {
    countEl.textContent = t('shaderCount', { shown: filtered.length, total: SHADER_PRESETS.length });
  }

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty-state"><p>' + escapeHtml(t('shaderEmpty')) + '</p></div>';
    return;
  }

  grid.innerHTML = filtered.map(function buildShaderCard(sh) {
    const costClass = sh.cost === 'light' ? 'cost-light' : (sh.cost === 'medium' ? 'cost-medium' : 'cost-heavy');
    return (
      '<article class="shader-card">' +
        '<div class="shader-top">' +
          '<h3 class="shader-name">' + escapeHtml(sh.name) + '</h3>' +
          '<span class="cost-badge ' + costClass + '">' + escapeHtml(pickField(sh, 'costLabel', 'costLabelEs')) + '</span>' +
        '</div>' +
        '<div class="shader-meta-row">' +
          '<span class="emu-pill">' + escapeHtml(pickField(sh, 'resLabel', 'resLabelEs')) + '</span>' +
          '<span class="backend-pill">' + escapeHtml(pickField(sh, 'maskTypes', 'maskTypesEs')) + '</span>' +
        '</div>' +
        '<p class="shader-summary">' + escapeHtml(pickField(sh, 'summary', 'summaryEs')) + '</p>' +
        '<p class="shader-pairing">' + escapeHtml(pickField(sh, 'pairing', 'pairingEs')) + '</p>' +
        '<div class="shader-path-row">' +
          '<code class="shader-path">' + escapeHtml(sh.presetPath) + '</code>' +
          '<button type="button" class="retro-btn retro-btn-sm js-copy-shader" data-preset="' + escapeHtml(sh.presetPath) + '">' + escapeHtml(t('copyShaderPath')) + '</button>' +
        '</div>' +
      '</article>'
    );
  }).join('');
}

function renderCalibrationTable() {
  const tbody = document.getElementById('calibration-body');
  if (!tbody) return;
  tbody.innerHTML = DISPLAY_CALIBRATION.map(function buildRow(row) {
    return (
      '<tr>' +
        '<td>' + escapeHtml(row.tier) + '</td>' +
        '<td>' + escapeHtml(pickField(row, 'integer4x', 'integer4xEs')) + '</td>' +
        '<td>' + escapeHtml(pickField(row, 'maskAdvice', 'maskAdviceEs')) + '</td>' +
        '<td>' + escapeHtml(row.bestShaders) + '</td>' +
      '</tr>'
    );
  }).join('');
}

function renderStackTabs() {
  const tablist = document.getElementById('stack-tabs');
  if (!tablist) return;
  tablist.innerHTML = '';

  const tabs = [{ id: 'all', label: t('allStackLayers', { count: STACK_LAYERS.length }) }].concat(
    STACK_LAYERS.map(function mapTab(layer) {
      return { id: layer.id, label: layer.title.split(' (')[0] };
    })
  );

  tabs.forEach(function buildTab(tab) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stack-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', state.activeStack === tab.id ? 'true' : 'false');
    btn.textContent = tab.label;
    btn.addEventListener('click', function onTabClick() {
      state.activeStack = tab.id;
      renderStackTabs();
      renderStackGrid();
    });
    tablist.appendChild(btn);
  });
}

function renderStackGrid() {
  const grid = document.getElementById('stack-grid');
  if (!grid) return;

  const visible = state.activeStack === 'all'
    ? STACK_LAYERS
    : STACK_LAYERS.filter(function matchLayer(item) { return item.id === state.activeStack; });

  grid.innerHTML = visible.map(function buildStackCard(layer) {
    const points = state.lang === 'es' && Array.isArray(layer.highlightsEs) ? layer.highlightsEs : layer.highlights;
    const listItems = points.map(function eachPoint(point) {
      return '<li>' + escapeHtml(point) + '</li>';
    }).join('');
    const highlightClass = state.activeStack !== 'all' ? ' is-highlighted' : '';
    return (
      '<article class="stack-card' + highlightClass + '">' +
        '<div class="stack-top">' +
          '<span class="era-badge">' + escapeHtml(pickField(layer, 'badge', 'badgeEs')) + '</span>' +
          '<span class="stack-platforms">' + escapeHtml(pickField(layer, 'platforms', 'platformsEs')) + '</span>' +
        '</div>' +
        '<h3 class="stack-title">' + escapeHtml(layer.title) + '</h3>' +
        '<p class="stack-summary">' + escapeHtml(pickField(layer, 'summary', 'summaryEs')) + '</p>' +
        '<ul class="stack-list">' + listItems + '</ul>' +
      '</article>'
    );
  }).join('');
}

function renderAllFilters() {
  renderChipGroup('era-filters', SYSTEM_ERAS, state.era, function setEra(next) {
    state.era = next;
    renderAllFilters();
    renderMatrix();
  });

  renderChipGroup('backend-filters', BACKEND_FILTERS, state.backend, function setBackend(next) {
    state.backend = next;
    renderAllFilters();
    renderMatrix();
  });

  renderChipGroup('display-filters', DISPLAY_FILTERS, state.displayTier, function setDisplay(next) {
    state.displayTier = next;
    renderAllFilters();
    renderShaders();
  });

  renderChipGroup('cost-filters', COST_FILTERS, state.shaderCost, function setCost(next) {
    state.shaderCost = next;
    renderAllFilters();
    renderShaders();
  });
}

function resetMatrixFilters() {
  state.query = '';
  state.era = 'all';
  state.backend = 'all';
  const searchInput = document.getElementById('matrix-search');
  if (searchInput) searchInput.value = '';
  renderAllFilters();
  renderMatrix();
}

function bindEvents() {
  const searchInput = document.getElementById('matrix-search');
  if (searchInput) {
    searchInput.addEventListener('input', function onSearchInput(ev) {
      state.query = String(ev.target.value || '').trim();
      renderMatrix();
    });
  }

  const resetBtn = document.getElementById('matrix-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', resetMatrixFilters);
  }

  const emptyResetBtn = document.getElementById('matrix-empty-reset');
  if (emptyResetBtn) {
    emptyResetBtn.addEventListener('click', resetMatrixFilters);
  }

  const matrixGrid = document.getElementById('matrix-grid');
  if (matrixGrid) {
    matrixGrid.addEventListener('click', function onMatrixClick(ev) {
      const btn = ev.target.closest('.js-copy-tuning');
      if (!btn) return;
      const sysId = btn.getAttribute('data-system-id');
      const found = SYSTEM_MATRIX.find(function findSys(s) { return s.id === sysId; });
      if (!found) return;
      copyText(found.tuningSnippet, btn, t('copied')).then(function onDone(ok) {
        if (ok) showToast(t('toastTuning', { system: pickField(found, 'system', 'systemEs') }));
      });
    });
  }

  const shaderGrid = document.getElementById('shader-grid');
  if (shaderGrid) {
    shaderGrid.addEventListener('click', function onShaderClick(ev) {
      const btn = ev.target.closest('.js-copy-shader');
      if (!btn) return;
      const preset = btn.getAttribute('data-preset') || '';
      if (!preset) return;
      copyText(preset, btn, t('copied')).then(function onDone(ok) {
        if (ok) showToast(t('toastShader', { preset: preset }));
      });
    });
  }

  const blueprintBtn = document.getElementById('copy-blueprint-btn');
  if (blueprintBtn) {
    blueprintBtn.addEventListener('click', function onCopyBlueprint() {
      copyText(SYNC_BLUEPRINT, blueprintBtn, t('copied')).then(function onDone(ok) {
        if (ok) showToast(t('toastBlueprint'));
      });
    });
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
  renderAllFilters();
  renderMatrix();
  renderShaders();
  renderCalibrationTable();
  renderStackTabs();
  renderStackGrid();
}

function boot() {
  if (typeof initShell === 'function') {
    initShell({
      appId: 'retro',
      bilingual: true,
      defaultLang: 'en',
      brandName: 'Daniel Cosenza',
      homeUrl: 'https://danielcosenza.com/',
      homeLabel: 'danielcosenza.com',
      hideAppBar: true,
    });
  }

  state.lang = typeof getLang === 'function' ? (getLang() === 'es' ? 'es' : 'en') : 'en';

  const blueprintCode = document.getElementById('blueprint-code');
  if (blueprintCode) {
    blueprintCode.textContent = SYNC_BLUEPRINT;
  }

  const statSystems = document.getElementById('stat-systems');
  if (statSystems) statSystems.textContent = String(SYSTEM_MATRIX.length);
  const statShaders = document.getElementById('stat-shaders');
  if (statShaders) statShaders.textContent = String(SHADER_PRESETS.length);
  const statStacks = document.getElementById('stat-stacks');
  if (statStacks) statStacks.textContent = String(STACK_LAYERS.length);

  if (typeof onLangChange === 'function') {
    onLangChange(applyLanguage);
  }

  applyLanguage(state.lang);
  bindEvents();
}

boot();
