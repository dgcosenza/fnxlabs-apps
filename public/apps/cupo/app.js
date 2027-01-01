import { initShell, escapeHtml, copyText, apiJson } from '/shared/shell.js?v=20270101a';
import { PROVIDERS, PROVIDER_CATEGORIES, PROVIDER_TAGS } from './providers.js';

const BEP20_ADDRESS = '0x4B8b80F6718B3Fdf7a20B3F7884701877093EC51';

const state = {
  platform: 'macos',
  search: '',
  category: 'All',
  selectedTags: new Set()
};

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

async function hydrateReleasePill() {
  const pill = document.getElementById('cupo-release-pill');
  const textEl = document.getElementById('cupo-release-text');
  if (!pill || !textEl) {
    return;
  }

  try {
    const data = await apiJson('/api/releases');
    const cupo = data && data.projects ? data.projects.cupo : null;
    if (!cupo) {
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
      parts.push(`${starsFormatted} GitHub stars`);
    }

    if (parts.length > 0) {
      textEl.textContent = parts.join(' | ');
    }
    if (cupo.url && typeof cupo.url === 'string' && cupo.url.startsWith('https://')) {
      pill.href = cupo.url;
    }
  } catch (_err) {
    textEl.textContent = 'Open Source on GitHub';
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

async function handleCopy(text, button, defaultLabel, copiedLabel, statusMsg) {
  let ok = false;
  try {
    const result = await copyText(text);
    ok = result !== false;
  } catch (_err) {
    ok = false;
  }

  if (ok) {
    button.textContent = copiedLabel;
    button.classList.add('is-copied');
    announce(statusMsg);
    window.setTimeout(() => {
      button.textContent = defaultLabel;
      button.classList.remove('is-copied');
    }, 1800);
  } else {
    announce('Unable to copy automatically. Please select and copy manually.');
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
      handleCopy(codeEl.textContent || '', btn, 'Copy', 'Copied', 'Command copied to clipboard.');
    });
  }

  const bepBtn = document.getElementById('copy-bep20-btn');
  if (bepBtn) {
    bepBtn.addEventListener('click', () => {
      handleCopy(
        BEP20_ADDRESS,
        bepBtn,
        'Copy Address',
        'Address Copied',
        'BEP20 donation address copied to clipboard.'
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
      return `<button type="button" class="cupo-pill-btn${active ? ' is-active' : ''}" data-category="${escapeHtml(category)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(category)} <span class="cupo-pill-count">${count}</span></button>`;
    }).join('');
    catContainer.innerHTML = catHtml;
  }

  if (tagContainer) {
    const tagHtml = PROVIDER_TAGS.map((tag) => {
      const active = state.selectedTags.has(tag);
      const count = getTagCount(tag);
      return `<button type="button" class="cupo-pill-btn${active ? ' is-active' : ''}" data-tag="${escapeHtml(tag)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(tag)} <span class="cupo-pill-count">${count}</span></button>`;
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
      provider.mode,
      provider.windows,
      provider.source,
      provider.tags.join(' '),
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

  countEl.textContent = `Showing ${filtered.length} of ${PROVIDERS.length} supported providers`;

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
      .map((tag) => `<span class="cupo-tag">${escapeHtml(tag)}</span>`)
      .join('');

    return `<article class="cupo-provider-card">
      <div class="cupo-provider-head">
        <div>
          <h3 class="cupo-provider-name">${escapeHtml(provider.name)}</h3>
          <p class="cupo-provider-vendor">${escapeHtml(provider.vendor)}</p>
        </div>
        <span class="${getModeBadgeClass(provider.mode)}">${escapeHtml(provider.mode)}</span>
      </div>
      <p class="cupo-provider-windows">${escapeHtml(provider.windows)}</p>
      <p class="cupo-provider-source">${escapeHtml(provider.source)}</p>
      <div class="cupo-provider-tags">
        <span class="cupo-tag cupo-tag-cat">${escapeHtml(provider.category)}</span>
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

function boot() {
  initShell({
    appId: 'cupo',
    brandName: 'Cupo | FNX Labs',
    bilingual: false
  });

  bindPlatformTabs();
  bindCopyButtons();
  renderFilterPills();
  renderProviders();
  bindProviderDirectory();
  hydrateReleasePill();
}

boot();
