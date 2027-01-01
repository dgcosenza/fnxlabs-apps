import { initShell, escapeHtml, copyText, apiJson, getLang, onLangChange } from '/shared/shell.js?v=20270101b';
import {
  PROVIDERS,
  PROVIDER_CATEGORIES,
  PROVIDER_TAGS,
  CATEGORY_LABELS_ES,
  TAG_LABELS_ES,
  MODE_LABELS_ES
} from './providers.js?v=20270101b';

const BEP20_ADDRESS = '0x4B8b80F6718B3Fdf7a20B3F7884701877093EC51';

const I18N = {
  en: {
    pageTitle: 'Cupo | Free Open-Source AI Quota Monitor Across 46+ Providers & 4 OS Platforms',
    metaDesc: 'Cupo is 100% free MIT open-source software tracking AI session quotas, token usage, and reset timers across 46+ AI providers on macOS, Windows 11, Linux Hyprland, and FreeBSD.',
    releaseFallback: 'Open Source on GitHub',
    githubStars: '{stars} GitHub stars',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    cmdCopiedAnnounce: 'Command copied to clipboard.',
    copyAddressBtn: 'Copy Address',
    addressCopiedBtn: 'Address Copied',
    addressCopiedAnnounce: 'BEP20 donation address copied to clipboard.',
    copyUnavailable: 'Unable to copy automatically. Please select and copy manually.',
    providerCount: 'Showing {shown} of {total} supported providers'
  },
  es: {
    pageTitle: 'Cupo | Monitor Open-Source Gratuito de Cuotas de IA para 46+ Proveedores y 4 SO',
    metaDesc: 'Cupo es software 100% gratuito MIT open-source que monitorea cuotas de sesión de IA, consumo de tokens y temporizadores de reinicio en más de 46 proveedores en macOS, Windows 11, Linux Hyprland y FreeBSD.',
    releaseFallback: 'Código Abierto en GitHub',
    githubStars: '{stars} estrellas en GitHub',
    copyBtn: 'Copiar',
    copiedBtn: 'Copiado',
    cmdCopiedAnnounce: 'Comando copiado al portapapeles.',
    copyAddressBtn: 'Copiar Dirección',
    addressCopiedBtn: 'Dirección Copiada',
    addressCopiedAnnounce: 'Dirección de donación BEP20 copiada al portapapeles.',
    copyUnavailable: 'No se pudo copiar automáticamente. Selecciona y copia manualmente.',
    providerCount: 'Mostrando {shown} de {total} proveedores soportados'
  }
};

const state = {
  lang: 'en',
  platform: 'macos',
  search: '',
  category: 'All',
  selectedTags: new Set(),
  release: null
};

function t(key, vars) {
  const dict = I18N[state.lang] || I18N.en;
  let str = dict[key] !== undefined ? dict[key] : (I18N.en[key] || key);
  if (vars) {
    Object.keys(vars).forEach((k) => {
      str = str.split('{' + k + '}').join(String(vars[k]));
    });
  }
  return str;
}

function getCategoryLabel(cat) {
  if (state.lang === 'es' && CATEGORY_LABELS_ES[cat]) {
    return CATEGORY_LABELS_ES[cat];
  }
  return cat;
}

function getTagLabel(tag) {
  if (state.lang === 'es' && TAG_LABELS_ES[tag]) {
    return TAG_LABELS_ES[tag];
  }
  return tag;
}

function getModeLabel(mode) {
  if (state.lang === 'es' && MODE_LABELS_ES[mode]) {
    return MODE_LABELS_ES[mode];
  }
  return mode;
}

function announce(message) {
  const region = document.getElementById('cupo-live-status');
  if (!region) {
    return;
  }
  region.textContent = '';
  window.setTimeout(() => {
    region.textContent = message;
  }, 20);
}

function getCategoryCount(category) {
  if (category === 'All') {
    return PROVIDERS.length;
  }
  let count = 0;
  for (let i = 0; i < PROVIDERS.length; i += 1) {
    if (PROVIDERS[i].category === category) {
      count += 1;
    }
  }
  return count;
}

function getTagCount(tag) {
  let count = 0;
  for (let i = 0; i < PROVIDERS.length; i += 1) {
    if (PROVIDERS[i].tags.indexOf(tag) !== -1) {
      count += 1;
    }
  }
  return count;
}

function formatStars(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return '';
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}k`;
  }
  return String(num);
}

function renderReleasePill() {
  const pill = document.getElementById('cupo-release-pill');
  const textEl = document.getElementById('cupo-release-text');
  if (!pill || !textEl) {
    return;
  }
  const cupo = state.release;
  if (!cupo) {
    textEl.textContent = t('releaseFallback');
    return;
  }
  const parts = [];
  if (cupo.version) {
    const versionStr = String(cupo.version).trim();
    if (versionStr) {
      parts.push(versionStr.startsWith('v') ? versionStr : `v${versionStr}`);
    }
  }
  const starsFormatted = formatStars(cupo.stars);
  if (starsFormatted) {
    parts.push(t('githubStars', { stars: starsFormatted }));
  }
  textEl.textContent = parts.length > 0 ? parts.join(' | ') : t('releaseFallback');
  if (cupo.url && typeof cupo.url === 'string' && cupo.url.startsWith('https://')) {
    pill.href = cupo.url;
  }
}

async function hydrateReleasePill() {
  try {
    const data = await apiJson('/api/releases');
    const cupo = data && data.projects ? data.projects.cupo : null;
    if (cupo) {
      state.release = cupo;
    }
    renderReleasePill();
  } catch (_err) {
    renderReleasePill();
  }
}

function activatePlatformTab(platform, focusTab) {
  state.platform = platform;
  const tabs = Array.from(document.querySelectorAll('#platform-tablist [role="tab"]'));
  const panels = Array.from(document.querySelectorAll('#platform-panels [role="tabpanel"]'));

  for (let i = 0; i < tabs.length; i += 1) {
    const tab = tabs[i];
    const isSelected = tab.dataset.platform === platform;
    tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    tab.setAttribute('tabindex', isSelected ? '0' : '-1');
    tab.classList.toggle('is-active', isSelected);
    if (isSelected && focusTab) {
      tab.focus();
    }
  }

  for (let i = 0; i < panels.length; i += 1) {
    const panel = panels[i];
    const isMatch = panel.id === `panel-${platform}`;
    panel.hidden = !isMatch;
  }
}

function bindPlatformTabs() {
  const tablist = document.getElementById('platform-tablist');
  if (!tablist) {
    return;
  }
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

  tablist.addEventListener('click', (event) => {
    const target = event.target.closest('[role="tab"]');
    if (!target || !target.dataset.platform) {
      return;
    }
    activatePlatformTab(target.dataset.platform, false);
  });

  tablist.addEventListener('keydown', (event) => {
    const currentIndex = tabs.findIndex((tab) => tab.dataset.platform === state.platform);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex = -1;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== -1) {
      event.preventDefault();
      activatePlatformTab(tabs[nextIndex].dataset.platform, true);
    }
  });
}

async function handleCopy(text, button, defaultKey, copiedKey, statusKey) {
  let ok = false;
  try {
    const result = await copyText(text);
    ok = result !== false;
  } catch (_err) {
    ok = false;
  }

  if (ok) {
    const seq = String((Number(button.dataset.copySeq) || 0) + 1);
    button.dataset.copySeq = seq;
    button.textContent = t(copiedKey);
    button.classList.add('is-copied');
    announce(t(statusKey));
    window.setTimeout(() => {
      if (button.dataset.copySeq !== seq) {
        return;
      }
      button.textContent = t(defaultKey);
      button.classList.remove('is-copied');
    }, 1800);
  } else {
    announce(t('copyUnavailable'));
  }
}

function bindCopyButtons() {
  const buttons = Array.from(document.querySelectorAll('.cupo-copy-btn'));
  for (let i = 0; i < buttons.length; i += 1) {
    const btn = buttons[i];
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.copyTarget;
      const codeEl = targetId ? document.getElementById(targetId) : null;
      if (!codeEl) {
        return;
      }
      handleCopy(codeEl.textContent || '', btn, 'copyBtn', 'copiedBtn', 'cmdCopiedAnnounce');
    });
  }

  const bepBtn = document.getElementById('copy-bep20-btn');
  if (bepBtn) {
    bepBtn.addEventListener('click', () => {
      handleCopy(
        BEP20_ADDRESS,
        bepBtn,
        'copyAddressBtn',
        'addressCopiedBtn',
        'addressCopiedAnnounce'
      );
    });
  }
}

function renderFilterPills() {
  const catContainer = document.getElementById('category-pills');
  const tagContainer = document.getElementById('tag-pills');

  if (catContainer) {
    const catHtml = PROVIDER_CATEGORIES.map((category) => {
      const active = state.category === category;
      const count = getCategoryCount(category);
      return `<button type="button" class="cupo-pill-btn${active ? ' is-active' : ''}" data-category="${escapeHtml(category)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(getCategoryLabel(category))} <span class="cupo-pill-count">${count}</span></button>`;
    }).join('');
    catContainer.innerHTML = catHtml;
  }

  if (tagContainer) {
    const tagHtml = PROVIDER_TAGS.map((tag) => {
      const active = state.selectedTags.has(tag);
      const count = getTagCount(tag);
      return `<button type="button" class="cupo-pill-btn${active ? ' is-active' : ''}" data-tag="${escapeHtml(tag)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(getTagLabel(tag))} <span class="cupo-pill-count">${count}</span></button>`;
    }).join('');
    tagContainer.innerHTML = tagHtml;
  }
}

function matchesFilters(provider) {
  if (state.category !== 'All' && provider.category !== state.category) {
    return false;
  }

  if (state.selectedTags.size > 0) {
    const requiredTags = Array.from(state.selectedTags);
    for (let i = 0; i < requiredTags.length; i += 1) {
      if (provider.tags.indexOf(requiredTags[i]) === -1) {
        return false;
      }
    }
  }

  const query = state.search.trim().toLowerCase();
  if (query) {
    const haystack = [
      provider.name,
      provider.vendor,
      provider.category,
      getCategoryLabel(provider.category),
      provider.mode,
      getModeLabel(provider.mode),
      provider.windows,
      provider.windowsEs || '',
      provider.source,
      provider.sourceEs || '',
      provider.tags.join(' '),
      provider.tags.map(getTagLabel).join(' '),
      provider.keywords.join(' ')
    ].join(' ').toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  return true;
}

function getModeBadgeClass(mode) {
  if (mode.indexOf('Automatic') !== -1) {
    return 'cupo-mode-badge cupo-mode-auto';
  }
  if (mode.indexOf('Declarative') !== -1) {
    return 'cupo-mode-badge cupo-mode-api';
  }
  return 'cupo-mode-badge';
}

function renderProviders() {
  const grid = document.getElementById('provider-grid');
  const emptyEl = document.getElementById('provider-empty');
  const countEl = document.getElementById('provider-count');
  const resetBtn = document.getElementById('provider-reset-btn');
  if (!grid || !emptyEl || !countEl) {
    return;
  }

  const filtered = PROVIDERS.filter(matchesFilters);
  const hasActiveFilter = state.category !== 'All' || state.selectedTags.size > 0 || state.search.trim().length > 0;

  if (resetBtn) {
    resetBtn.hidden = !hasActiveFilter;
  }

  countEl.textContent = t('providerCount', { shown: filtered.length, total: PROVIDERS.length });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    grid.hidden = true;
    emptyEl.hidden = false;
    return;
  }

  grid.hidden = false;
  emptyEl.hidden = true;

  const cardsHtml = filtered.map((provider) => {
    const tagsHtml = provider.tags
      .map((tag) => `<span class="cupo-tag">${escapeHtml(getTagLabel(tag))}</span>`)
      .join('');
    const windowsText = state.lang === 'es' && provider.windowsEs ? provider.windowsEs : provider.windows;
    const sourceText = state.lang === 'es' && provider.sourceEs ? provider.sourceEs : provider.source;

    return `<article class="cupo-provider-card">
      <div class="cupo-provider-head">
        <div>
          <h3 class="cupo-provider-name">${escapeHtml(provider.name)}</h3>
          <p class="cupo-provider-vendor">${escapeHtml(provider.vendor)}</p>
        </div>
        <span class="${getModeBadgeClass(provider.mode)}">${escapeHtml(getModeLabel(provider.mode))}</span>
      </div>
      <p class="cupo-provider-windows">${escapeHtml(windowsText)}</p>
      <p class="cupo-provider-source">${escapeHtml(sourceText)}</p>
      <div class="cupo-provider-tags">
        <span class="cupo-tag cupo-tag-cat">${escapeHtml(getCategoryLabel(provider.category))}</span>
        ${tagsHtml}
      </div>
    </article>`;
  }).join('');

  grid.innerHTML = cardsHtml;
}

function resetProviderFilters() {
  state.search = '';
  state.category = 'All';
  state.selectedTags.clear();
  const searchInput = document.getElementById('provider-search');
  if (searchInput) {
    searchInput.value = '';
  }
  renderFilterPills();
  renderProviders();
}

function bindProviderDirectory() {
  const searchInput = document.getElementById('provider-search');
  const catContainer = document.getElementById('category-pills');
  const tagContainer = document.getElementById('tag-pills');
  const resetBtn = document.getElementById('provider-reset-btn');
  const emptyResetBtn = document.getElementById('provider-empty-reset');

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      renderProviders();
    });
  }

  if (catContainer) {
    catContainer.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-category]');
      if (!btn) {
        return;
      }
      state.category = btn.dataset.category || 'All';
      renderFilterPills();
      renderProviders();
    });
  }

  if (tagContainer) {
    tagContainer.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-tag]');
      if (!btn) {
        return;
      }
      const tag = btn.dataset.tag;
      if (!tag) {
        return;
      }
      if (state.selectedTags.has(tag)) {
        state.selectedTags.delete(tag);
      } else {
        state.selectedTags.add(tag);
      }
      renderFilterPills();
      renderProviders();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', resetProviderFilters);
  }
  if (emptyResetBtn) {
    emptyResetBtn.addEventListener('click', resetProviderFilters);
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
  renderReleasePill();
  renderFilterPills();
  renderProviders();
}

function boot() {
  initShell({
    appId: 'cupo',
    brandName: 'Cupo | FNX Labs',
    bilingual: true,
    defaultLang: 'en'
  });

  state.lang = typeof getLang === 'function' ? (getLang() === 'es' ? 'es' : 'en') : 'en';
  if (typeof onLangChange === 'function') {
    onLangChange(applyLanguage);
  }

  bindPlatformTabs();
  bindCopyButtons();
  applyLanguage(state.lang);
  bindProviderDirectory();
  hydrateReleasePill();
}

boot();
