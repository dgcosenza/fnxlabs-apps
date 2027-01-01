import { initShell, escapeHtml, apiJson, getLang, onLangChange } from '/shared/shell.js?v=20270101b';

const PROJECTS = ['All', 'Catalog', 'Cupo', 'Ignis', 'Korvus', 'Other'];
const STATUSES = ['All', 'In Progress', 'Planned', 'Considering', 'Shipped'];

const STRINGS = {
  en: {
    pageTitle: 'FNX Labs Roadmap | Community Feature & Zero-CVE Container Voting Board',
    metaDesc: 'Vote on upcoming FNX Labs features and Zero-CVE container images across Catalog, Cupo, Ignis, and Korvus, or suggest new open-source requests.',
    searchPlaceholder: 'Search requests by keyword or project',
    titlePlaceholder: 'e.g. Zero-CVE PostgreSQL 18 distroless image',
    descPlaceholder: 'Describe the problem, target platform or base runtime, and why it matters.',
    sortVotes: 'Top Voted',
    sortNewest: 'Newest',
    allLabel: 'All',
    projectNames: {
      All: 'All',
      Catalog: 'Catalog',
      Cupo: 'Cupo',
      Ignis: 'Ignis',
      Korvus: 'Korvus',
      Other: 'Other'
    },
    statusNames: {
      All: 'All',
      'In Progress': 'In Progress',
      Planned: 'Planned',
      Considering: 'Considering',
      Shipped: 'Shipped'
    },
    voteWord: 'Vote',
    votedWord: 'Voted',
    upvoteAria: (title, votes, voted) =>
      `${voted ? 'Remove upvote from' : 'Upvote'} ${title} (${votes} ${votes === 1 ? 'vote' : 'votes'})`,
    resultsCount: (shown, total) =>
      `Showing ${shown} of ${total} ${total === 1 ? 'proposal' : 'proposals'}`,
    loading: 'Loading community roadmap from Cloudflare D1',
    loadError: 'Could not load roadmap items right now. Please try again.',
    voteError: 'Vote update failed. Restored previous count.',
    voteAdded: (title, votes) => `Upvoted "${title}". Total votes: ${votes}.`,
    voteRemoved: (title, votes) => `Removed vote from "${title}". Total votes: ${votes}.`,
    emptyTitle: 'No matching proposals found',
    emptyDesc: 'Adjust your project or status filters, or propose a new feature or Zero-CVE container image.',
    emptyBoardTitle: 'No proposals on the board yet',
    emptyBoardDesc: 'Be the first to suggest a feature or hardened Zero-CVE container image.',
    validateTitle: 'Please enter a title between 4 and 120 characters.',
    validateDesc: 'Please provide a description between 10 and 1000 characters.',
    submitting: 'Submitting proposal',
    submitLabel: 'Submit Proposal',
    submitSuccess: 'Proposal added to the community roadmap and ready for votes.',
    submitError: 'Unable to submit your proposal right now. Please check your input and try again.',
    addedOn: 'Added',
    kpisAria: 'Roadmap summary',
    controlsAria: 'Roadmap filters and sorting',
    listAria: 'Community roadmap proposals'
  },
  es: {
    pageTitle: 'Hoja de Ruta FNX Labs | Votación Comunitaria de Funciones e Imágenes Zero-CVE',
    metaDesc: 'Vota próximas funciones e imágenes de contenedores Zero-CVE de FNX Labs en Catalog, Cupo, Ignis y Korvus, o sugiere nuevas propuestas open-source.',
    searchPlaceholder: 'Buscar propuestas por palabra clave o proyecto',
    titlePlaceholder: 'ej. Imagen distroless Zero-CVE de PostgreSQL 18',
    descPlaceholder: 'Describí el problema, la plataforma o runtime objetivo y por qué importa.',
    sortVotes: 'Más Votados',
    sortNewest: 'Más Recientes',
    allLabel: 'Todos',
    projectNames: {
      All: 'Todos',
      Catalog: 'Catalog',
      Cupo: 'Cupo',
      Ignis: 'Ignis',
      Korvus: 'Korvus',
      Other: 'Otro'
    },
    statusNames: {
      All: 'Todos',
      'In Progress': 'En Progreso',
      Planned: 'Planificado',
      Considering: 'En Evaluación',
      Shipped: 'Publicado'
    },
    voteWord: 'Votar',
    votedWord: 'Votado',
    upvoteAria: (title, votes, voted) =>
      `${voted ? 'Quitar voto de' : 'Votar por'} ${title} (${votes} ${votes === 1 ? 'voto' : 'votos'})`,
    resultsCount: (shown, total) =>
      `Mostrando ${shown} de ${total} ${total === 1 ? 'propuesta' : 'propuestas'}`,
    loading: 'Cargando hoja de ruta comunitaria desde Cloudflare D1',
    loadError: 'No se pudieron cargar las propuestas en este momento. Intentá nuevamente.',
    voteError: 'No se pudo registrar el voto. Se restauró el conteo anterior.',
    voteAdded: (title, votes) => `Votaste por "${title}". Votos totales: ${votes}.`,
    voteRemoved: (title, votes) => `Quitaste tu voto de "${title}". Votos totales: ${votes}.`,
    emptyTitle: 'No se encontraron propuestas coincidentes',
    emptyDesc: 'Ajustá los filtros de proyecto o estado, o proponé una nueva función o imagen Zero-CVE.',
    emptyBoardTitle: 'Aún no hay propuestas en el tablero',
    emptyBoardDesc: 'Sé la primera persona en proponer una función o imagen Zero-CVE endurecida.',
    validateTitle: 'Ingresá un título de entre 4 y 120 caracteres.',
    validateDesc: 'Ingresá una descripción de entre 10 y 1000 caracteres.',
    submitting: 'Enviando propuesta',
    submitLabel: 'Enviar Propuesta',
    submitSuccess: 'Propuesta agregada a la hoja de ruta comunitaria y lista para recibir votos.',
    submitError: 'No se pudo enviar la propuesta en este momento. Revisá los datos e intentá de nuevo.',
    addedOn: 'Agregado',
    kpisAria: 'Resumen de la hoja de ruta',
    controlsAria: 'Filtros y orden de la hoja de ruta',
    listAria: 'Propuestas de la hoja de ruta comunitaria'
  }
};

const state = {
  lang: 'en',
  items: [],
  votedIds: new Set(),
  pendingVotes: new Set(),
  loading: true,
  errorKey: '',
  project: 'All',
  status: 'All',
  search: '',
  sort: 'votes',
  submitting: false
};

function t() {
  return STRINGS[state.lang] || STRINGS.en;
}

function announce(message) {
  const live = document.getElementById('rm-live-region');
  if (!live) {
    return;
  }
  live.textContent = '';
  window.setTimeout(() => {
    live.textContent = message;
  }, 20);
}

function normalizeProject(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'catalog') return 'Catalog';
  if (val === 'cupo') return 'Cupo';
  if (val === 'ignis') return 'Ignis';
  if (val === 'korvus') return 'Korvus';
  return 'Other';
}

function normalizeStatus(raw) {
  const val = String(raw || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  if (val === 'in progress') return 'In Progress';
  if (val === 'planned') return 'Planned';
  if (val === 'shipped' || val === 'done' || val === 'released') return 'Shipped';
  return 'Considering';
}

function normalizeItem(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const id = Number(raw.id);
  if (!Number.isFinite(id)) {
    return null;
  }
  return {
    id,
    slug: String(raw.slug || ''),
    project: normalizeProject(raw.project),
    title: String(raw.title || ''),
    description: String(raw.description || ''),
    status: normalizeStatus(raw.status),
    votes: Number.isFinite(Number(raw.votes)) ? Number(raw.votes) : 0,
    created_at: String(raw.created_at || '')
  };
}

function formatDate(dateStr) {
  if (!dateStr) {
    return '';
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  try {
    return new Intl.DateTimeFormat(state.lang === 'es' ? 'es-AR' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(parsed);
  } catch (_err) {
    return dateStr.slice(0, 10);
  }
}

function getStatusBadgeClass(status) {
  if (status === 'Shipped') return 'fnx-badge fnx-badge-ok';
  if (status === 'In Progress') return 'fnx-badge fnx-badge-warn';
  if (status === 'Planned') return 'fnx-badge fnx-badge-info';
  return 'fnx-badge fnx-badge-accent';
}

function getProjectBadgeClass(project) {
  if (project === 'Catalog') return 'fnx-badge fnx-badge-ok';
  if (project === 'Cupo') return 'fnx-badge fnx-badge-info';
  if (project === 'Ignis') return 'fnx-badge fnx-badge-warn';
  if (project === 'Korvus') return 'fnx-badge fnx-badge-accent';
  return 'fnx-badge fnx-badge-muted';
}

function countByProject(project) {
  if (project === 'All') {
    return state.items.length;
  }
  let count = 0;
  for (let i = 0; i < state.items.length; i += 1) {
    if (state.items[i].project === project) {
      count += 1;
    }
  }
  return count;
}

function countByStatus(status) {
  if (status === 'All') {
    return state.items.length;
  }
  let count = 0;
  for (let i = 0; i < state.items.length; i += 1) {
    if (state.items[i].status === status) {
      count += 1;
    }
  }
  return count;
}

function getFilteredSortedItems() {
  const query = state.search.trim().toLowerCase();
  const filtered = state.items.filter((item) => {
    if (state.project !== 'All' && item.project !== state.project) {
      return false;
    }
    if (state.status !== 'All' && item.status !== state.status) {
      return false;
    }
    if (query) {
      const hay = `${item.title} ${item.description} ${item.project} ${item.status}`.toLowerCase();
      return hay.indexOf(query) !== -1;
    }
    return true;
  });

  const sorted = filtered.slice();
  if (state.sort === 'newest') {
    sorted.sort((a, b) => {
      const timeA = Date.parse(a.created_at) || 0;
      const timeB = Date.parse(b.created_at) || 0;
      if (timeB !== timeA) {
        return timeB - timeA;
      }
      return b.id - a.id;
    });
  } else {
    sorted.sort((a, b) => {
      if (b.votes !== a.votes) {
        return b.votes - a.votes;
      }
      const timeA = Date.parse(a.created_at) || 0;
      const timeB = Date.parse(b.created_at) || 0;
      return timeB - timeA;
    });
  }

  return sorted;
}

function syncStaticLocalizedControls() {
  const dict = t();
  document.title = dict.pageTitle;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && dict.metaDesc) {
    metaDesc.setAttribute('content', dict.metaDesc);
  }

  const searchInput = document.getElementById('rm-search');
  if (searchInput) {
    searchInput.placeholder = dict.searchPlaceholder;
  }
  const titleInput = document.getElementById('suggest-title');
  if (titleInput) {
    titleInput.placeholder = dict.titlePlaceholder;
  }
  const descInput = document.getElementById('suggest-description');
  if (descInput) {
    descInput.placeholder = dict.descPlaceholder;
  }

  const sortSelect = document.getElementById('rm-sort');
  if (sortSelect && sortSelect.options.length >= 2) {
    sortSelect.options[0].textContent = dict.sortVotes;
    sortSelect.options[1].textContent = dict.sortNewest;
  }

  const projectSelect = document.getElementById('suggest-project');
  if (projectSelect) {
    for (let i = 0; i < projectSelect.options.length; i += 1) {
      const opt = projectSelect.options[i];
      if (dict.projectNames[opt.value]) {
        opt.textContent = dict.projectNames[opt.value];
      }
    }
  }

  const kpisEl = document.getElementById('rm-kpis');
  if (kpisEl) kpisEl.setAttribute('aria-label', dict.kpisAria);
  const controlsSec = document.getElementById('rm-controls-section');
  if (controlsSec) controlsSec.setAttribute('aria-label', dict.controlsAria);
  const listSec = document.getElementById('rm-list-section');
  if (listSec) listSec.setAttribute('aria-label', dict.listAria);
}

function renderKpis() {
  let totalVotes = 0;
  let inProgress = 0;
  let shipped = 0;

  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    totalVotes += item.votes;
    if (item.status === 'In Progress') {
      inProgress += 1;
    } else if (item.status === 'Shipped') {
      shipped += 1;
    }
  }

  const totalEl = document.getElementById('kpi-total');
  const votesEl = document.getElementById('kpi-votes');
  const progressEl = document.getElementById('kpi-progress');
  const shippedEl = document.getElementById('kpi-shipped');

  if (totalEl) totalEl.textContent = String(state.items.length);
  if (votesEl) votesEl.textContent = String(totalVotes);
  if (progressEl) progressEl.textContent = String(inProgress);
  if (shippedEl) shippedEl.textContent = String(shipped);
}

function renderFilterPills() {
  const dict = t();
  const projectGroup = document.getElementById('project-pills');
  const statusGroup = document.getElementById('status-pills');

  if (projectGroup) {
    projectGroup.innerHTML = PROJECTS.map((project) => {
      const active = state.project === project;
      const label = dict.projectNames[project] || project;
      const count = countByProject(project);
      return `<button type="button" class="fnx-pill${active ? ' active' : ''}" data-project="${escapeHtml(project)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(label)} <span class="rm-pill-count">${count}</span></button>`;
    }).join('');
  }

  if (statusGroup) {
    statusGroup.innerHTML = STATUSES.map((status) => {
      const active = state.status === status;
      const label = dict.statusNames[status] || status;
      const count = countByStatus(status);
      return `<button type="button" class="fnx-pill${active ? ' active' : ''}" data-status="${escapeHtml(status)}" aria-pressed="${active ? 'true' : 'false'}">${escapeHtml(label)} <span class="rm-pill-count">${count}</span></button>`;
    }).join('');
  }
}

function renderList() {
  const dict = t();
  const listEl = document.getElementById('rm-list');
  const emptyEl = document.getElementById('rm-empty');
  const emptyTitle = document.getElementById('rm-empty-title');
  const emptyDesc = document.getElementById('rm-empty-desc');
  const emptyReset = document.getElementById('rm-empty-reset');
  const metaEl = document.getElementById('rm-results-meta');
  const clearBtn = document.getElementById('rm-clear-filters');
  const errorBanner = document.getElementById('rm-error-banner');
  const errorText = document.getElementById('rm-error-text');

  if (!listEl || !emptyEl || !metaEl) {
    return;
  }

  const hasFilters = state.project !== 'All' || state.status !== 'All' || state.search.trim().length > 0;
  if (clearBtn) {
    clearBtn.hidden = !hasFilters;
  }

  if (errorBanner && errorText) {
    if (state.errorKey && dict[state.errorKey]) {
      errorText.textContent = dict[state.errorKey];
      errorBanner.hidden = false;
    } else {
      errorBanner.hidden = true;
    }
  }

  if (state.loading) {
    metaEl.textContent = dict.loading;
    emptyEl.hidden = true;
    listEl.hidden = false;
    listEl.innerHTML = '<div class="rm-skeleton" aria-hidden="true"></div><div class="rm-skeleton" aria-hidden="true"></div><div class="rm-skeleton" aria-hidden="true"></div>';
    return;
  }

  const visible = getFilteredSortedItems();
  metaEl.textContent = dict.resultsCount(visible.length, state.items.length);

  if (visible.length === 0) {
    listEl.innerHTML = '';
    listEl.hidden = true;
    emptyEl.hidden = false;
    if (state.items.length === 0) {
      if (emptyTitle) emptyTitle.textContent = dict.emptyBoardTitle;
      if (emptyDesc) emptyDesc.textContent = dict.emptyBoardDesc;
      if (emptyReset) emptyReset.hidden = true;
    } else {
      if (emptyTitle) emptyTitle.textContent = dict.emptyTitle;
      if (emptyDesc) emptyDesc.textContent = dict.emptyDesc;
      if (emptyReset) emptyReset.hidden = false;
    }
    return;
  }

  emptyEl.hidden = true;
  listEl.hidden = false;

  listEl.innerHTML = visible.map((item) => {
    const isVoted = state.votedIds.has(item.id);
    const isPending = state.pendingVotes.has(item.id);
    const projectLabel = dict.projectNames[item.project] || item.project;
    const statusLabel = dict.statusNames[item.status] || item.status;
    const formattedDate = formatDate(item.created_at);
    const ariaLabel = dict.upvoteAria(item.title, item.votes, isVoted);

    return `<article class="rm-item-card" data-item-id="${item.id}">
      <button type="button" class="rm-vote-btn${isVoted ? ' is-voted' : ''}" data-vote-id="${item.id}" aria-pressed="${isVoted ? 'true' : 'false'}" aria-label="${escapeHtml(ariaLabel)}"${isPending ? ' disabled' : ''}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
        <span class="rm-vote-count">${item.votes}</span>
        <span class="rm-vote-label">${escapeHtml(isVoted ? dict.votedWord : dict.voteWord)}</span>
      </button>
      <div class="rm-item-body">
        <div class="rm-item-meta">
          <span class="${getProjectBadgeClass(item.project)}">${escapeHtml(projectLabel)}</span>
          <span class="${getStatusBadgeClass(item.status)}">${escapeHtml(statusLabel)}</span>
          ${formattedDate ? `<time class="rm-item-date" datetime="${escapeHtml(item.created_at)}">${escapeHtml(dict.addedOn)} ${escapeHtml(formattedDate)}</time>` : ''}
        </div>
        <h2 class="rm-item-title">${escapeHtml(item.title)}</h2>
        <p class="rm-item-desc">${escapeHtml(item.description)}</p>
      </div>
    </article>`;
  }).join('');
}

function renderAll() {
  syncStaticLocalizedControls();
  renderKpis();
  renderFilterPills();
  renderList();
}

async function fetchRoadmap() {
  state.loading = true;
  state.errorKey = '';
  renderList();

  try {
    const data = await apiJson('/api/roadmap');
    const rawItems = data && Array.isArray(data.items) ? data.items : [];
    const normalized = [];
    for (let i = 0; i < rawItems.length; i += 1) {
      const parsed = normalizeItem(rawItems[i]);
      if (parsed) {
        normalized.push(parsed);
      }
    }
    state.items = normalized;

    const rawVoted = data && Array.isArray(data.voted_ids) ? data.voted_ids : [];
    state.votedIds = new Set();
    for (let i = 0; i < rawVoted.length; i += 1) {
      const vid = Number(rawVoted[i]);
      if (Number.isFinite(vid)) {
        state.votedIds.add(vid);
      }
    }
    state.errorKey = '';
  } catch (_err) {
    state.errorKey = 'loadError';
  } finally {
    state.loading = false;
    renderAll();
  }
}

async function handleVote(itemId) {
  if (state.pendingVotes.has(itemId)) {
    return;
  }

  const item = state.items.find((entry) => entry.id === itemId);
  if (!item) {
    return;
  }

  const prevVotes = item.votes;
  const prevVoted = state.votedIds.has(itemId);

  // Optimistic update
  state.pendingVotes.add(itemId);
  if (prevVoted) {
    state.votedIds.delete(itemId);
    item.votes = Math.max(0, prevVotes - 1);
  } else {
    state.votedIds.add(itemId);
    item.votes = prevVotes + 1;
  }
  renderKpis();
  renderList();

  try {
    const res = await apiJson('/api/roadmap/vote', {
      method: 'POST',
      body: { item_id: itemId }
    });

    if (res && typeof res.votes === 'number') {
      item.votes = res.votes;
    }
    if (res && typeof res.voted === 'boolean') {
      if (res.voted) {
        state.votedIds.add(itemId);
      } else {
        state.votedIds.delete(itemId);
      }
    }

    const nowVoted = state.votedIds.has(itemId);
    announce(nowVoted ? t().voteAdded(item.title, item.votes) : t().voteRemoved(item.title, item.votes));
    state.errorKey = '';
  } catch (_err) {
    // Roll back on failure
    item.votes = prevVotes;
    if (prevVoted) {
      state.votedIds.add(itemId);
    } else {
      state.votedIds.delete(itemId);
    }
    state.errorKey = 'voteError';
    announce(t().voteError);
  } finally {
    state.pendingVotes.delete(itemId);
    renderKpis();
    renderList();
  }
}

function setSuggestPanelOpen(open) {
  const panel = document.getElementById('suggest-panel');
  const toggleBtn = document.getElementById('suggest-toggle-btn');
  if (!panel || !toggleBtn) {
    return;
  }

  panel.hidden = !open;
  toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');

  if (open) {
    const titleInput = document.getElementById('suggest-title');
    if (titleInput) {
      titleInput.focus();
    }
  }
}

function showFormFeedback(kind, message) {
  const el = document.getElementById('suggest-feedback');
  if (!el) {
    return;
  }
  el.className = `fnx-alert rm-feedback ${kind === 'ok' ? 'fnx-alert-ok' : 'fnx-alert-fail'}`;
  el.textContent = message;
  el.hidden = false;
  announce(message);
}

function clearFormFeedback() {
  const el = document.getElementById('suggest-feedback');
  if (!el) {
    return;
  }
  el.textContent = '';
  el.hidden = true;
}

function bindSuggestForm() {
  const toggleBtn = document.getElementById('suggest-toggle-btn');
  const closeBtn = document.getElementById('suggest-close-btn');
  const form = document.getElementById('suggest-form');
  const descInput = document.getElementById('suggest-description');
  const charCount = document.getElementById('suggest-char-count');
  const submitBtn = document.getElementById('suggest-submit-btn');

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const panel = document.getElementById('suggest-panel');
      const isOpen = panel ? !panel.hidden : false;
      setSuggestPanelOpen(!isOpen);
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      setSuggestPanelOpen(false);
      if (toggleBtn) {
        toggleBtn.focus();
      }
    });
  }

  if (descInput && charCount) {
    const updateCounter = () => {
      charCount.textContent = `${descInput.value.length} / 1000`;
    };
    descInput.addEventListener('input', updateCounter);
    updateCounter();
  }

  if (form) {
    form.addEventListener('reset', () => {
      clearFormFeedback();
      if (charCount) {
        window.setTimeout(() => {
          charCount.textContent = '0 / 1000';
        }, 0);
      }
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (state.submitting) {
        return;
      }

      clearFormFeedback();
      const formData = new FormData(form);
      const project = String(formData.get('project') || 'Catalog').trim();
      const title = String(formData.get('title') || '').trim();
      const description = String(formData.get('description') || '').trim();
      const website = String(formData.get('website') || '');

      if (title.length < 4 || title.length > 120) {
        showFormFeedback('fail', t().validateTitle);
        const titleEl = document.getElementById('suggest-title');
        if (titleEl) titleEl.focus();
        return;
      }

      if (description.length < 10 || description.length > 1000) {
        showFormFeedback('fail', t().validateDesc);
        if (descInput) descInput.focus();
        return;
      }

      state.submitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = t().submitting;
      }

      try {
        const res = await apiJson('/api/roadmap/suggest', {
          method: 'POST',
          body: {
            project,
            title,
            description,
            website
          }
        });

        const created = res && res.item ? normalizeItem(res.item) : null;
        if (created) {
          const exists = state.items.some((entry) => entry.id === created.id);
          if (!exists) {
            state.items.unshift(created);
          }
        }

        form.reset();
        showFormFeedback('ok', t().submitSuccess);
        await fetchRoadmap();
      } catch (err) {
        const detail = err && err.message ? err.message : t().submitError;
        showFormFeedback('fail', detail || t().submitError);
      } finally {
        state.submitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = t().submitLabel;
        }
      }
    });
  }
}

function resetFilters() {
  state.project = 'All';
  state.status = 'All';
  state.search = '';
  const searchInput = document.getElementById('rm-search');
  if (searchInput) {
    searchInput.value = '';
  }
  renderFilterPills();
  renderList();
}

function bindControls() {
  const projectGroup = document.getElementById('project-pills');
  const statusGroup = document.getElementById('status-pills');
  const searchInput = document.getElementById('rm-search');
  const sortSelect = document.getElementById('rm-sort');
  const clearBtn = document.getElementById('rm-clear-filters');
  const emptyReset = document.getElementById('rm-empty-reset');
  const retryBtn = document.getElementById('rm-retry-btn');
  const listEl = document.getElementById('rm-list');

  if (projectGroup) {
    projectGroup.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-project]');
      if (!btn) return;
      state.project = btn.dataset.project || 'All';
      renderFilterPills();
      renderList();
    });
  }

  if (statusGroup) {
    statusGroup.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-status]');
      if (!btn) return;
      state.status = btn.dataset.status || 'All';
      renderFilterPills();
      renderList();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      renderList();
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      state.sort = sortSelect.value === 'newest' ? 'newest' : 'votes';
      renderList();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', resetFilters);
  }
  if (emptyReset) {
    emptyReset.addEventListener('click', resetFilters);
  }
  if (retryBtn) {
    retryBtn.addEventListener('click', fetchRoadmap);
  }

  if (listEl) {
    listEl.addEventListener('click', (event) => {
      const btn = event.target.closest('button[data-vote-id]');
      if (!btn) return;
      const itemId = Number(btn.dataset.voteId);
      if (Number.isFinite(itemId)) {
        handleVote(itemId);
      }
    });
  }
}

function boot() {
  initShell({
    appId: 'roadmap',
    brandName: 'Roadmap | FNX Labs',
    bilingual: true,
    defaultLang: 'en'
  });

  state.lang = getLang();
  onLangChange((nextLang) => {
    state.lang = nextLang === 'es' ? 'es' : 'en';
    renderAll();
  });

  bindSuggestForm();
  bindControls();
  renderAll();
  fetchRoadmap();
}

boot();
