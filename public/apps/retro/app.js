import { initShell, escapeHtml, copyText } from '/shared/shell.js?v=20261227b';
import {
  SYSTEM_ERAS,
  BACKEND_FILTERS,
  SYSTEM_MATRIX,
  SHADER_PRESETS,
  DISPLAY_CALIBRATION,
  STACK_LAYERS,
  SYNC_BLUEPRINT,
} from './vault-data.js';

const DISPLAY_FILTERS = [
  { id: 'all', label: 'All Displays' },
  { id: '1080p', label: '1080p' },
  { id: '1440p', label: '1440p' },
  { id: '4k-oled', label: '4K OLED' },
];

const COST_FILTERS = [
  { id: 'all', label: 'All GPU Tiers' },
  { id: 'light', label: 'Light' },
  { id: 'medium', label: 'Medium' },
  { id: 'heavy', label: 'Heavy' },
];

const state = {
  query: '',
  era: 'all',
  backend: 'all',
  displayTier: 'all',
  shaderCost: 'all',
  activeStack: 'all',
  toastTimer: null,
};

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
    btn.textContent = item.label;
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
      item.eraLabel,
      item.nativeRes,
      item.refreshRate,
      item.emulators.join(' '),
      item.backends.join(' '),
      item.latency,
      item.scaling,
      item.notes,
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
    countEl.textContent = 'Showing ' + filtered.length + ' of ' + SYSTEM_MATRIX.length + ' systems';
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
            '<h3 class="system-title">' + escapeHtml(item.system) + '</h3>' +
            '<p class="system-submeta">' + escapeHtml(item.year) + ' · Native: ' + escapeHtml(item.nativeRes) + '</p>' +
          '</div>' +
          '<span class="era-badge">' + escapeHtml(item.eraLabel) + '</span>' +
        '</div>' +
        '<div class="emu-pills" aria-label="Recommended emulators and graphics backends">' +
          emuBadges + backendBadges +
        '</div>' +
        '<dl class="spec-list">' +
          '<div class="spec-row">' +
            '<dt>Latency &amp; Sync Pipeline</dt>' +
            '<dd>' + escapeHtml(item.latency) + '</dd>' +
          '</div>' +
          '<div class="spec-row">' +
            '<dt>Resolution &amp; Scaling Notes</dt>' +
            '<dd>' + escapeHtml(item.scaling) + '</dd>' +
          '</div>' +
          '<div class="spec-row">' +
            '<dt>Engineering Note</dt>' +
            '<dd>' + escapeHtml(item.notes) + '</dd>' +
          '</div>' +
        '</dl>' +
        '<div class="system-foot">' +
          '<span class="refresh-tag">Refresh: ' + escapeHtml(item.refreshRate) + '</span>' +
          '<button type="button" class="retro-btn retro-btn-sm js-copy-tuning" data-system-id="' + escapeHtml(item.id) + '">Copy Tuning Note</button>' +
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
    countEl.textContent = 'Showing ' + filtered.length + ' of ' + SHADER_PRESETS.length + ' shader presets';
  }

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty-state"><p>No shader presets match the selected display and GPU cost filters.</p></div>';
    return;
  }

  grid.innerHTML = filtered.map(function buildShaderCard(sh) {
    const costClass = sh.cost === 'light' ? 'cost-light' : (sh.cost === 'medium' ? 'cost-medium' : 'cost-heavy');
    return (
      '<article class="shader-card">' +
        '<div class="shader-top">' +
          '<h3 class="shader-name">' + escapeHtml(sh.name) + '</h3>' +
          '<span class="cost-badge ' + costClass + '">' + escapeHtml(sh.costLabel) + '</span>' +
        '</div>' +
        '<div class="shader-meta-row">' +
          '<span class="emu-pill">' + escapeHtml(sh.resLabel) + '</span>' +
          '<span class="backend-pill">' + escapeHtml(sh.maskTypes) + '</span>' +
        '</div>' +
        '<p class="shader-summary">' + escapeHtml(sh.summary) + '</p>' +
        '<p class="shader-pairing">' + escapeHtml(sh.pairing) + '</p>' +
        '<div class="shader-path-row">' +
          '<code class="shader-path">' + escapeHtml(sh.presetPath) + '</code>' +
          '<button type="button" class="retro-btn retro-btn-sm js-copy-shader" data-preset="' + escapeHtml(sh.presetPath) + '">Copy Preset Path</button>' +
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
        '<td>' + escapeHtml(row.integer4x) + '</td>' +
        '<td>' + escapeHtml(row.maskAdvice) + '</td>' +
        '<td>' + escapeHtml(row.bestShaders) + '</td>' +
      '</tr>'
    );
  }).join('');
}

function renderStackTabs() {
  const tablist = document.getElementById('stack-tabs');
  if (!tablist) return;
  tablist.innerHTML = '';

  const tabs = [{ id: 'all', label: 'All Stack Layers (4)' }].concat(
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
    const listItems = layer.highlights.map(function eachPoint(point) {
      return '<li>' + escapeHtml(point) + '</li>';
    }).join('');
    const highlightClass = state.activeStack !== 'all' ? ' is-highlighted' : '';
    return (
      '<article class="stack-card' + highlightClass + '">' +
        '<div class="stack-top">' +
          '<span class="era-badge">' + escapeHtml(layer.badge) + '</span>' +
          '<span class="stack-platforms">' + escapeHtml(layer.platforms) + '</span>' +
        '</div>' +
        '<h3 class="stack-title">' + escapeHtml(layer.title) + '</h3>' +
        '<p class="stack-summary">' + escapeHtml(layer.summary) + '</p>' +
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
      copyText(found.tuningSnippet, btn, 'Copied').then(function onDone(ok) {
        if (ok) showToast('Tuning note copied for ' + found.system + '.');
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
      copyText(preset, btn, 'Copied').then(function onDone(ok) {
        if (ok) showToast('Shader preset path copied: ' + preset);
      });
    });
  }

  const blueprintBtn = document.getElementById('copy-blueprint-btn');
  if (blueprintBtn) {
    blueprintBtn.addEventListener('click', function onCopyBlueprint() {
      copyText(SYNC_BLUEPRINT, blueprintBtn, 'Copied').then(function onDone(ok) {
        if (ok) showToast('RetroArch + Syncthing blueprint copied to clipboard.');
      });
    });
  }
}

function boot() {
  if (typeof initShell === 'function') {
    initShell({
      appId: 'retro',
      bilingual: false,
      defaultLang: 'en',
      brandName: 'Daniel Cosenza',
      homeUrl: 'https://danielcosenza.com/',
      homeLabel: 'danielcosenza.com',
      hideAppBar: true,
    });
  }

  document.documentElement.lang = 'en';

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

  renderAllFilters();
  renderMatrix();
  renderShaders();
  renderCalibrationTable();
  renderStackTabs();
  renderStackGrid();
  bindEvents();
}

boot();
