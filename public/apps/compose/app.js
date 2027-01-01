import { initShell, escapeHtml, copyText, apiJson, getLang, onLangChange } from '/shared/shell.js?v=20270101b';

const I18N = {
  en: {
    pageTitle: 'FNX Compose - Hardened Docker Compose Generator',
    metaDesc: 'Generate hardened, digest-pinned docker-compose.yml stacks from the live FNX Labs container catalog with zero fixable CVEs, dropped capabilities, and Cosign verification.',
    syncingCatalog: 'Syncing live catalog',
    syncedCatalog: 'Live catalog synced',
    syncedCatalogDate: 'Live catalog synced {date} UTC',
    catalogUnavailable: 'Catalog unavailable',
    searchPlaceholderDefault: 'Search container repositories by name, upstream, or description',
    searchPlaceholderCount: 'Search {count} repositories by name, upstream, or description',
    trayEmpty: 'No services selected yet. Pick one or more images below or choose a quick preset.',
    removeAria: 'Remove {name}',
    pickerCount: '{shown} of {total} shown',
    noMatchingImages: 'No images match the current filter and search terms.',
    fallbackCardDesc: 'Hardened Debian 13 container image built from upstream source.',
    fixableCves: '{count} fixable CVEs',
    serviceSingular: 'service',
    servicePlural: 'services',
    digestPinned: 'Digest Pinned (@sha256)',
    releaseTagMode: 'Release Tag Mode',
    githubRepo: 'GitHub Repo',
    addedService: 'Added {name} to stack',
    removedService: 'Removed {name} from stack',
    appliedPreset: 'Applied preset with {count} services',
    clearedSelection: 'Cleared all selected services',
    downloadedBtn: 'Downloaded',
    downloadBtn: 'Download docker-compose.yml',
    downloadedAnnounce: 'Downloaded docker-compose.yml',
    loadingCatalog: 'Loading live container catalog from /api/catalog',
    unexpectedPayload: 'Unexpected catalog payload format.',
    catalogUnreachable: 'Unable to reach /api/catalog right now.',
    failedLoadLabel: 'Failed to load live catalog:',
    retryCatalogBtn: 'Retry Live Catalog',
    copiedYamlBtn: 'Copied YAML',
    copiedYamlAnnounce: 'Copied docker-compose.yml to clipboard',
    copiedScriptBtn: 'Copied Script',
    copiedScriptAnnounce: 'Copied Cosign verification script to clipboard'
  },
  es: {
    pageTitle: 'FNX Compose - Generador de Docker Compose Endurecido',
    metaDesc: 'Genera stacks docker-compose.yml endurecidos y fijados por digest SHA-256 desde el catálogo en vivo de contenedores FNX Labs con cero CVEs corregibles, capabilities removidas y verificación Cosign.',
    syncingCatalog: 'Sincronizando catálogo en vivo',
    syncedCatalog: 'Catálogo en vivo sincronizado',
    syncedCatalogDate: 'Catálogo en vivo sincronizado {date} UTC',
    catalogUnavailable: 'Catálogo no disponible',
    searchPlaceholderDefault: 'Buscar repositorios de contenedores por nombre, upstream o descripción',
    searchPlaceholderCount: 'Buscar en {count} repositorios por nombre, upstream o descripción',
    trayEmpty: 'Aún no hay servicios seleccionados. Elige una o más imágenes debajo o aplica una plantilla rápida.',
    removeAria: 'Quitar {name}',
    pickerCount: '{shown} de {total} mostradas',
    noMatchingImages: 'Ninguna imagen coincide con el filtro y los términos de búsqueda actuales.',
    fallbackCardDesc: 'Imagen de contenedor Debian 13 endurecida compilada desde el código fuente oficial.',
    fixableCves: '{count} CVEs corregibles',
    serviceSingular: 'servicio',
    servicePlural: 'servicios',
    digestPinned: 'Digest Fijado (@sha256)',
    releaseTagMode: 'Modo Tag de Release',
    githubRepo: 'Repo GitHub',
    addedService: 'Se agregó {name} al stack',
    removedService: 'Se quitó {name} del stack',
    appliedPreset: 'Plantilla aplicada con {count} servicios',
    clearedSelection: 'Se limpiaron todos los servicios seleccionados',
    downloadedBtn: 'Descargado',
    downloadBtn: 'Descargar docker-compose.yml',
    downloadedAnnounce: 'Archivo docker-compose.yml descargado',
    loadingCatalog: 'Cargando catálogo de contenedores en vivo desde /api/catalog',
    unexpectedPayload: 'Formato inesperado en la respuesta del catálogo.',
    catalogUnreachable: 'No se pudo conectar con /api/catalog en este momento.',
    failedLoadLabel: 'Error al cargar el catálogo en vivo:',
    retryCatalogBtn: 'Reintentar Catálogo en Vivo',
    copiedYamlBtn: 'YAML Copiado',
    copiedYamlAnnounce: 'docker-compose.yml copiado al portapapeles',
    copiedScriptBtn: 'Script Copiado',
    copiedScriptAnnounce: 'Script de verificación Cosign copiado al portapapeles'
  }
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

const PRESETS = {
  'self-hosted': ['ignis', 'nginx', 'syncthing', 'pihole'],
  'devsecops': ['korvus', 'gitea', 'oauth2-proxy', 'uptime-kuma'],
  'static-web': ['hugo', 'zola', 'nginx'],
  'data-stack': ['postgresql', 'valkey', 'nginx']
};

const SERVICE_PROFILES = {
  ignis: {
    ports: ['127.0.0.1:8080:8080'],
    volumes: ['ignis_data:/data'],
    env: { NODE_ENV: 'production', TZ: 'UTC' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: []
  },
  nginx: {
    ports: ['127.0.0.1:8081:8080'],
    volumes: ['./nginx/conf.d:/etc/nginx/conf.d:ro', './nginx/html:/usr/share/nginx/html:ro'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '128M',
    extraTmpfs: ['/var/cache/nginx:rw,noexec,nosuid,size=64m', '/var/run:rw,noexec,nosuid,size=16m'],
    capNote: 'If binding below port 1024 or dropping privileges on boot, review CHOWN, SETUID, SETGID, NET_BIND_SERVICE.'
  },
  caddy: {
    ports: ['127.0.0.1:8082:8080'],
    volumes: ['./caddy/Caddyfile:/etc/caddy/Caddyfile:ro', 'caddy_data:/data', 'caddy_config:/config'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '192M',
    extraTmpfs: []
  },
  traefik: {
    ports: ['127.0.0.1:8080:8080'],
    volumes: ['./traefik/traefik.yml:/etc/traefik/traefik.yml:ro'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: []
  },
  syncthing: {
    stateful: true,
    ports: ['127.0.0.1:8384:8384'],
    volumes: ['syncthing_config:/config', 'syncthing_data:/data'],
    env: { TZ: 'UTC' },
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: ['/run:rw,noexec,nosuid,size=16m'],
    capNote: 'Drops privileges from init entrypoint; add CHOWN, SETUID, SETGID if volume ownership fixup is required.'
  },
  pihole: {
    stateful: true,
    ports: ['127.0.0.1:8053:80/tcp'],
    volumes: ['pihole_etc:/etc/pihole', 'pihole_dnsmasq:/etc/dnsmasq.d'],
    env: { TZ: 'UTC', FTLCONF_dns_listeningMode: 'all' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: ['/run:rw,noexec,nosuid,size=32m', '/var/log/pihole:rw,noexec,nosuid,size=32m'],
    capNote: 'Pi-hole DNS service typically requires cap_add: [NET_BIND_SERVICE, CHOWN, SETUID, SETGID] when bound to port 53.'
  },
  korvus: {
    ports: ['127.0.0.1:8080:8080'],
    volumes: ['./kube/config:/kubeconfig:ro'],
    command: ['exporter', '--kubeconfig', '/kubeconfig'],
    env: { EXPORTER_INTERVAL: '10' },
    cpus: '0.25',
    memory: '128M',
    extraTmpfs: []
  },
  gitea: {
    stateful: true,
    ports: ['127.0.0.1:3000:3000'],
    volumes: ['gitea_data:/data'],
    env: { TZ: 'UTC', GITEA__security__INSTALL_LOCK: 'true' },
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: ['/run:rw,noexec,nosuid,size=32m'],
    capNote: 'Gitea entrypoint drops privileges to non-root; verify CHOWN, SETUID, SETGID on initial volume setup.'
  },
  'oauth2-proxy': {
    ports: ['127.0.0.1:4180:4180'],
    volumes: ['./oauth2-proxy/config.cfg:/etc/oauth2-proxy/config.cfg:ro'],
    env: { OAUTH2_PROXY_HTTP_ADDRESS: '0.0.0.0:4180' },
    cpus: '0.25',
    memory: '128M',
    extraTmpfs: []
  },
  'uptime-kuma': {
    stateful: true,
    ports: ['127.0.0.1:3001:3001'],
    volumes: ['uptime_kuma_data:/app/data'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '384M',
    extraTmpfs: []
  },
  hugo: {
    volumes: ['./site:/src:ro', './public:/src/public'],
    command: ['--minify', '--destination', '/src/public'],
    env: { HUGO_ENV: 'production' },
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: []
  },
  zola: {
    volumes: ['./site:/app:ro', './public:/app/public'],
    command: ['build', '--output-dir', '/app/public'],
    env: {},
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: []
  },
  postgresql: {
    db: true,
    stateful: true,
    volumes: ['postgresql_data:/var/lib/postgresql/data'],
    env: { POSTGRES_DB: 'app', POSTGRES_USER: 'app', POSTGRES_PASSWORD: '${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD}' },
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: ['/var/run/postgresql:rw,noexec,nosuid,size=32m']
  },
  mariadb: {
    db: true,
    stateful: true,
    volumes: ['mariadb_data:/var/lib/mysql'],
    env: { MARIADB_DATABASE: 'app', MARIADB_USER: 'app', MARIADB_PASSWORD: '${MARIADB_PASSWORD:?Set MARIADB_PASSWORD}', MARIADB_RANDOM_ROOT_PASSWORD: 'yes' },
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: ['/run/mysqld:rw,noexec,nosuid,size=32m']
  },
  mysql: {
    db: true,
    stateful: true,
    volumes: ['mysql_data:/var/lib/mysql'],
    env: { MYSQL_DATABASE: 'app', MYSQL_USER: 'app', MYSQL_PASSWORD: '${MYSQL_PASSWORD:?Set MYSQL_PASSWORD}', MYSQL_RANDOM_ROOT_PASSWORD: 'yes' },
    cpus: '1.00',
    memory: '512M',
    extraTmpfs: ['/var/run/mysqld:rw,noexec,nosuid,size=32m']
  },
  redis: {
    db: true,
    stateful: true,
    volumes: ['redis_data:/data'],
    command: ['redis-server', '--appendonly', 'yes'],
    env: {},
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: []
  },
  valkey: {
    db: true,
    stateful: true,
    volumes: ['valkey_data:/data'],
    command: ['valkey-server', '--appendonly', 'yes'],
    env: {},
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: []
  },
  'mssql-fts': {
    db: true,
    stateful: true,
    skipReadOnly: true,
    volumes: ['mssql_data:/var/opt/mssql'],
    env: { ACCEPT_EULA: 'Y', MSSQL_PID: 'Express', MSSQL_SA_PASSWORD: '${MSSQL_SA_PASSWORD:?Set MSSQL_SA_PASSWORD}' },
    cpus: '2.00',
    memory: '2048M',
    extraTmpfs: []
  },
  nextcloud: {
    stateful: true,
    ports: ['127.0.0.1:8088:80'],
    volumes: ['nextcloud_data:/var/www/html'],
    env: { TZ: 'UTC' },
    cpus: '1.00',
    memory: '1024M',
    extraTmpfs: ['/run:rw,noexec,nosuid,size=32m']
  },
  freshrss: {
    stateful: true,
    ports: ['127.0.0.1:8089:80'],
    volumes: ['freshrss_data:/var/www/FreshRSS/data'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: ['/run:rw,noexec,nosuid,size=16m']
  },
  excalidraw: {
    ports: ['127.0.0.1:8090:8080'],
    env: { TZ: 'UTC' },
    cpus: '0.25',
    memory: '128M',
    extraTmpfs: ['/var/cache/nginx:rw,noexec,nosuid,size=32m']
  },
  'apprise-api': {
    ports: ['127.0.0.1:8000:8000'],
    volumes: ['apprise_config:/config'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: []
  },
  'stirling-pdf': {
    ports: ['127.0.0.1:8091:8080'],
    volumes: ['stirling_configs:/configs'],
    env: { TZ: 'UTC' },
    cpus: '1.00',
    memory: '1024M',
    extraTmpfs: []
  },
  healthchecks: {
    stateful: true,
    ports: ['127.0.0.1:8001:8000'],
    volumes: ['healthchecks_data:/config'],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: []
  }
};

const state = {
  lang: 'en',
  catalog: null,
  catalogStatus: 'loading',
  catalogError: '',
  images: [],
  selectedNames: [],
  search: '',
  filter: 'all',
  registry: 'hub',
  options: {
    digest: true,
    caps: true,
    readonly: true,
    limits: true,
    network: true
  },
  lastYaml: '',
  lastCosign: ''
};

const els = {
  syncPill: document.getElementById('catalog-sync-pill'),
  metricRepos: document.getElementById('metric-repos'),
  metricImages: document.getElementById('metric-images'),
  metricCves: document.getElementById('metric-cves'),
  metricSigned: document.getElementById('metric-signed'),
  metricRootless: document.getElementById('metric-rootless'),
  metricMultiarch: document.getElementById('metric-multiarch'),
  pickerCount: document.getElementById('picker-count'),
  selectedPillCount: document.getElementById('selected-pill-count'),
  selectedTray: document.getElementById('selected-tray'),
  searchInput: document.getElementById('catalog-search'),
  catalogStatus: document.getElementById('catalog-status'),
  catalogGrid: document.getElementById('catalog-grid'),
  summarySelected: document.getElementById('summary-selected'),
  summaryCves: document.getElementById('summary-cves'),
  summarySigned: document.getElementById('summary-signed'),
  summaryDigest: document.getElementById('summary-digest'),
  yamlOutput: document.getElementById('yaml-output'),
  cosignOutput: document.getElementById('cosign-output'),
  selectedLinks: document.getElementById('selected-links'),
  btnCopyYaml: document.getElementById('btn-copy-yaml'),
  btnDownloadYaml: document.getElementById('btn-download-yaml'),
  btnCopyCosign: document.getElementById('btn-copy-cosign'),
  btnClearSelection: document.getElementById('btn-clear-selection'),
  optDigest: document.getElementById('opt-digest'),
  optCaps: document.getElementById('opt-caps'),
  optReadonly: document.getElementById('opt-readonly'),
  optLimits: document.getElementById('opt-limits'),
  optNetwork: document.getElementById('opt-network'),
  toastLive: document.getElementById('toast-live')
};

function announce(message) {
  if (!els.toastLive) return;
  els.toastLive.textContent = '';
  window.setTimeout(function () {
    els.toastLive.textContent = message;
  }, 30);
}

function isMultiArch(img) {
  return Array.isArray(img.architectures) && img.architectures.length >= 2;
}

function extractDigestSuffix(img) {
  const candidates = [img.image_digest, img.ghcr_digest, img.gitlab_digest];
  for (let i = 0; i < candidates.length; i += 1) {
    const val = candidates[i];
    if (typeof val === 'string') {
      const idx = val.indexOf('@sha256:');
      if (idx !== -1) {
        return val.slice(idx);
      }
      if (val.indexOf('sha256:') === 0) {
        return '@' + val;
      }
    }
  }
  return '';
}

function primaryImageShortName(img) {
  if (typeof img.image === 'string' && img.image.indexOf('/') !== -1) {
    const parts = img.image.split('/');
    return parts[parts.length - 1];
  }
  if (Array.isArray(img.hub_images) && img.hub_images.length > 0) {
    return img.hub_images[0];
  }
  return img.name;
}

function resolveImageRef(img, registry, pinDigest) {
  const shortName = primaryImageShortName(img);
  let baseRef = '';
  let exactDigestRef = '';

  if (registry === 'ghcr') {
    baseRef = img.ghcr_ref || ('ghcr.io/dgcosenza/' + shortName);
    exactDigestRef = img.ghcr_digest || '';
  } else if (registry === 'gitlab') {
    baseRef = img.gitlab_ref || ('registry.gitlab.com/dgcosenza/containers/' + shortName);
    exactDigestRef = img.gitlab_digest || '';
  } else {
    baseRef = img.image || ('dgcosenza/' + shortName);
    exactDigestRef = img.image_digest || '';
  }

  if (pinDigest) {
    if (exactDigestRef && exactDigestRef.indexOf('@sha256:') !== -1) {
      return exactDigestRef;
    }
    const suffix = extractDigestSuffix(img);
    if (suffix) {
      return baseRef + suffix;
    }
  }

  const tag = img.release_tag || 'latest';
  return baseRef + ':' + tag;
}

function sanitizeServiceKey(name) {
  return String(name || 'service').toLowerCase().replace(/[^a-z0-9_-]/g, '-');
}

function getProfile(img) {
  const known = SERVICE_PROFILES[img.name];
  if (known) {
    return known;
  }
  const safeName = sanitizeServiceKey(img.name).replace(/-/g, '_');
  const desc = String(img.description || '').toLowerCase();
  const isDb = desc.indexOf('database') !== -1 || desc.indexOf('sql') !== -1;
  return {
    db: isDb,
    stateful: isDb,
    volumes: isDb ? [safeName + '_data:/data'] : [],
    env: { TZ: 'UTC' },
    cpus: '0.50',
    memory: '256M',
    extraTmpfs: img.runtime_mode === 'drops-privileges' ? ['/run:rw,noexec,nosuid,size=16m'] : [],
    capNote: img.runtime_mode === 'drops-privileges'
      ? 'Container drops privileges during startup; add CHOWN, SETUID, SETGID if entrypoint requires them.'
      : ''
  };
}

function yamlScalar(value) {
  const str = String(value);
  if (/^[a-zA-Z0-9._/@:+-]+$/.test(str) && !/^(true|false|yes|no|null|on|off)$/i.test(str)) {
    return str;
  }
  return '"' + str.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

function buildComposeYaml(selectedImages) {
  const lines = [];
  const namedVolumes = [];
  const opts = state.options;
  const regLabel = state.registry === 'ghcr'
    ? 'GitHub Container Registry (GHCR)'
    : state.registry === 'gitlab'
      ? 'GitLab Container Registry'
      : 'Docker Hub';

  lines.push('# Generated by FNX Compose (https://compose.fnxlabs.net.ar/)');
  lines.push('# Registry mirror: ' + regLabel);
  lines.push('# Catalog snapshot: ' + (state.catalog && (state.catalog.generated_at_utc || state.catalog.generated_at) || 'live'));
  lines.push('');

  if (selectedImages.length === 0) {
    lines.push('# Select one or more hardened images from the catalog to generate docker-compose.yml.');
    lines.push('services: {}');
    return lines.join('\n');
  }

  lines.push('services:');

  for (let i = 0; i < selectedImages.length; i += 1) {
    const img = selectedImages[i];
    const svcKey = sanitizeServiceKey(img.name);
    const profile = getProfile(img);
    const imageRef = resolveImageRef(img, state.registry, opts.digest);
    const versionNote = img.upstream_version ? ('upstream v' + img.upstream_version) : 'latest';
    const modeNote = img.runtime_mode || 'hardened';

    lines.push('  # ' + img.name + ' (' + versionNote + ', ' + modeNote + ', 0 fixable CVEs)');
    lines.push('  ' + svcKey + ':');
    lines.push('    image: ' + imageRef);
    lines.push('    container_name: fnx-' + svcKey);
    lines.push('    restart: unless-stopped');

    if (Array.isArray(profile.command) && profile.command.length > 0) {
      lines.push('    command:');
      for (let c = 0; c < profile.command.length; c += 1) {
        lines.push('      - ' + yamlScalar(profile.command[c]));
      }
    }

    if (opts.caps) {
      lines.push('    cap_drop:');
      lines.push('      - ALL');
      if (profile.capNote) {
        lines.push('    # Note: ' + profile.capNote);
      }
      lines.push('    security_opt:');
      lines.push('      - no-new-privileges:true');
    }

    if (opts.readonly) {
      if (profile.skipReadOnly) {
        lines.push('    # Stateful SQL engine: read_only auto-skipped because upstream runtime writes outside /tmp');
      } else if (profile.db) {
        lines.push('    # Stateful database: rootfs remains read-only with dedicated data volume and runtime tmpfs');
        lines.push('    read_only: true');
      } else {
        lines.push('    read_only: true');
      }
      lines.push('    tmpfs:');
      lines.push('      - /tmp:rw,noexec,nosuid,size=64m');
      if (Array.isArray(profile.extraTmpfs)) {
        for (let t = 0; t < profile.extraTmpfs.length; t += 1) {
          lines.push('      - ' + profile.extraTmpfs[t]);
        }
      }
    }

    const envKeys = profile.env ? Object.keys(profile.env) : [];
    if (envKeys.length > 0) {
      lines.push('    environment:');
      for (let e = 0; e < envKeys.length; e += 1) {
        const k = envKeys[e];
        lines.push('      ' + k + ': ' + yamlScalar(profile.env[k]));
      }
    }

    if (Array.isArray(profile.ports) && profile.ports.length > 0) {
      lines.push('    ports:');
      for (let p = 0; p < profile.ports.length; p += 1) {
        lines.push('      - ' + yamlScalar(profile.ports[p]));
      }
    }

    if (Array.isArray(profile.volumes) && profile.volumes.length > 0) {
      lines.push('    volumes:');
      for (let v = 0; v < profile.volumes.length; v += 1) {
        const volEntry = profile.volumes[v];
        lines.push('      - ' + volEntry);
        const colonIdx = volEntry.indexOf(':');
        if (colonIdx > 0) {
          const volSource = volEntry.slice(0, colonIdx);
          if (volSource.indexOf('.') !== 0 && volSource.indexOf('/') !== 0) {
            if (namedVolumes.indexOf(volSource) === -1) {
              namedVolumes.push(volSource);
            }
          }
        }
      }
    }

    if (opts.limits) {
      lines.push('    deploy:');
      lines.push('      resources:');
      lines.push('        limits:');
      lines.push('          cpus: ' + yamlScalar(profile.cpus || '0.50'));
      lines.push('          memory: ' + (profile.memory || '256M'));
      lines.push('    logging:');
      lines.push('      driver: json-file');
      lines.push('      options:');
      lines.push('        max-size: "10m"');
      lines.push('        max-file: "3"');
    }

    if (opts.network) {
      lines.push('    networks:');
      lines.push('      - fnx_internal');
    }

    lines.push('');
  }

  if (namedVolumes.length > 0) {
    lines.push('volumes:');
    for (let v = 0; v < namedVolumes.length; v += 1) {
      lines.push('  ' + namedVolumes[v] + ':');
    }
    lines.push('');
  }

  if (opts.network) {
    lines.push('networks:');
    lines.push('  fnx_internal:');
    lines.push('    driver: bridge');
    lines.push('    internal: true');
  }

  return lines.join('\n').replace(/\n+$/, '\n');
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

function buildCosignScript(selectedImages) {
  if (selectedImages.length === 0) {
    return '# Select at least one image to generate keyless Cosign verification commands.';
  }
  const lines = [
    '#!/usr/bin/env sh',
    'set -eu',
    '# Verify Sigstore Cosign keyless signatures via GitHub Actions OIDC'
  ];

  for (let i = 0; i < selectedImages.length; i += 1) {
    const img = selectedImages[i];
    const ref = String(resolveImageRef(img, state.registry, true)).replace(/[^a-zA-Z0-9._/@:+-]/g, '');
    const rawRepo = img.repo_name || img.repo || (img.name + '-docker');
    const repoName = String(rawRepo).replace(/[^a-zA-Z0-9._-]/g, '');
    if (!ref || !repoName) continue;
    lines.push(
      'cosign verify \\',
      '  --certificate-oidc-issuer "https://token.actions.githubusercontent.com" \\',
      '  --certificate-identity-regexp "^https://github.com/dgcosenza/' + repoName + '/" \\',
      '  "' + ref + '"'
    );
  }

  return lines.join('\n');
}

function highlightYaml(yamlText) {
  const lines = yamlText.split('\n');
  const htmlLines = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*#/.test(line)) {
      htmlLines.push('<span class="tok-comment">' + escapeHtml(line) + '</span>');
      continue;
    }

    const listMatch = /^(\s*)(-\s)(.*)$/.exec(line);
    if (listMatch) {
      const indent = escapeHtml(listMatch[1]);
      const dash = '<span class="tok-punct">' + escapeHtml(listMatch[2]) + '</span>';
      const val = highlightValue(listMatch[3]);
      htmlLines.push(indent + dash + val);
      continue;
    }

    const kvMatch = /^(\s*)([A-Za-z0-9_.-]+)(:)(\s*)(.*)$/.exec(line);
    if (kvMatch) {
      const indent = escapeHtml(kvMatch[1]);
      const key = '<span class="tok-key">' + escapeHtml(kvMatch[2]) + '</span>';
      const colon = '<span class="tok-punct">:</span>';
      const space = escapeHtml(kvMatch[4]);
      const rest = kvMatch[5] ? highlightValue(kvMatch[5]) : '';
      htmlLines.push(indent + key + colon + space + rest);
      continue;
    }

    htmlLines.push(escapeHtml(line));
  }

  return htmlLines.join('\n');
}

function highlightValue(raw) {
  if (raw.indexOf('@sha256:') !== -1) {
    const idx = raw.indexOf('@sha256:');
    const before = raw.slice(0, idx);
    const digest = raw.slice(idx);
    return '<span class="tok-str">' + escapeHtml(before) + '</span><span class="tok-digest">' + escapeHtml(digest) + '</span>';
  }
  if (/^(true|false|yes|no|null|\{\})$/.test(raw)) {
    return '<span class="tok-bool">' + escapeHtml(raw) + '</span>';
  }
  if (/^"[^"]*"$/.test(raw)) {
    return '<span class="tok-str">' + escapeHtml(raw) + '</span>';
  }
  if (/^\d+(\.\d+)?[MGT]?$/.test(raw)) {
    return '<span class="tok-num">' + escapeHtml(raw) + '</span>';
  }
  return '<span class="tok-str">' + escapeHtml(raw) + '</span>';
}

function highlightShell(scriptText) {
  const lines = scriptText.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*#/.test(line)) {
      out.push('<span class="tok-comment">' + escapeHtml(line) + '</span>');
    } else if (/^cosign\s+verify/.test(line)) {
      out.push('<span class="tok-key">cosign</span> <span class="tok-bool">verify</span> <span class="tok-punct">\\</span>');
    } else if (/^\s*--/.test(line)) {
      const parts = /^(\s*)(--[a-z-]+)(\s+)(".*?")(\s*\\?)$/.exec(line);
      if (parts) {
        out.push(
          escapeHtml(parts[1]) +
          '<span class="tok-key">' + escapeHtml(parts[2]) + '</span>' +
          escapeHtml(parts[3]) +
          '<span class="tok-str">' + escapeHtml(parts[4]) + '</span>' +
          '<span class="tok-punct">' + escapeHtml(parts[5]) + '</span>'
        );
      } else {
        out.push(escapeHtml(line));
      }
    } else if (line.indexOf('@sha256:') !== -1) {
      out.push(highlightValue(line));
    } else {
      out.push(escapeHtml(line));
    }
  }
  return out.join('\n');
}

function getSelectedImages() {
  const byName = new Map();
  for (let i = 0; i < state.images.length; i += 1) {
    byName.set(state.images[i].name, state.images[i]);
  }
  const result = [];
  for (let i = 0; i < state.selectedNames.length; i += 1) {
    const found = byName.get(state.selectedNames[i]);
    if (found) {
      result.push(found);
    }
  }
  return result;
}

function getFilteredImages() {
  const q = state.search.trim().toLowerCase();
  const selectedSet = new Set(state.selectedNames);

  return state.images.filter(function (img) {
    if (state.filter === 'rootless' && img.runtime_mode !== 'rootless') {
      return false;
    }
    if (state.filter === 'multiarch' && !isMultiArch(img)) {
      return false;
    }
    if (state.filter === 'drops-privileges' && img.runtime_mode !== 'drops-privileges') {
      return false;
    }
    if (state.filter === 'selected' && !selectedSet.has(img.name)) {
      return false;
    }
    if (!q) {
      return true;
    }
    const haystack = [
      img.name,
      img.repo_name,
      img.repo,
      img.upstream_name,
      img.description,
      img.runtime_mode,
      img.category
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.indexOf(q) !== -1;
  });
}

function renderCatalogMetrics() {
  const s = (state.catalog && state.catalog.summary) || {};
  const totalRepos = s.total_images || state.images.length;
  const totalHub = s.total_hub_images || totalRepos;
  const zeroCves = typeof s.zero_fixable_cves === 'number' ? s.zero_fixable_cves : totalRepos;
  const signed = typeof s.signed_images === 'number' ? s.signed_images : totalRepos;
  const rootless = typeof s.rootless_images === 'number'
    ? s.rootless_images
    : state.images.filter(function (x) { return x.runtime_mode === 'rootless'; }).length;
  const multiarch = typeof s.multi_arch_images === 'number'
    ? s.multi_arch_images
    : state.images.filter(isMultiArch).length;

  els.metricRepos.textContent = String(totalRepos);
  els.metricImages.textContent = String(totalHub);
  els.metricCves.textContent = zeroCves + '/' + totalRepos;
  els.metricSigned.textContent = signed + '/' + totalRepos;
  els.metricRootless.textContent = String(rootless);
  els.metricMultiarch.textContent = String(multiarch);
  if (els.searchInput) {
    els.searchInput.placeholder = totalRepos > 0
      ? t('searchPlaceholderCount', { count: totalRepos })
      : t('searchPlaceholderDefault');
  }

  const generatedRaw = state.catalog && (state.catalog.generated_at_utc || state.catalog.generated_at);
  let dateLabel = t('syncedCatalog');
  if (generatedRaw) {
    const parsed = new Date(generatedRaw);
    if (!Number.isNaN(parsed.getTime())) {
      dateLabel = t('syncedCatalogDate', { date: parsed.toISOString().slice(0, 10) });
    }
  }
  els.syncPill.textContent = dateLabel;
  els.syncPill.classList.add('is-live');
  els.syncPill.classList.remove('is-error');
}

function renderSelectedTray() {
  els.selectedPillCount.textContent = String(state.selectedNames.length);
  if (state.selectedNames.length === 0) {
    els.selectedTray.innerHTML = '<span class="tray-empty">' + escapeHtml(t('trayEmpty')) + '</span>';
    return;
  }

  const chips = state.selectedNames.map(function (name) {
    const safe = escapeHtml(name);
    return (
      '<span class="selected-chip">' +
        '<span>' + safe + '</span>' +
        '<button type="button" data-remove="' + safe + '" aria-label="' + escapeHtml(t('removeAria', { name: name })) + '">x</button>' +
      '</span>'
    );
  });
  els.selectedTray.innerHTML = chips.join('');
}

function renderCatalogGrid() {
  const filtered = getFilteredImages();
  const selectedSet = new Set(state.selectedNames);
  els.pickerCount.textContent = t('pickerCount', { shown: filtered.length, total: state.images.length });

  if (state.images.length === 0) {
    els.catalogGrid.innerHTML = '';
    return;
  }

  if (filtered.length === 0) {
    els.catalogGrid.innerHTML = '<div class="status-box">' + escapeHtml(t('noMatchingImages')) + '</div>';
    return;
  }

  const cards = filtered.map(function (img) {
    const isSel = selectedSet.has(img.name);
    const mode = img.runtime_mode || 'hardened';
    const modeClass = mode === 'rootless' ? 'tag-ok' : (mode === 'root' ? 'tag-warn' : 'tag-info');
    const cveCount = typeof img.fixable_critical_high === 'number' ? img.fixable_critical_high : 0;
    const cveClass = cveCount === 0 ? 'tag-ok' : 'tag-warn';
    const archLabel = isMultiArch(img) ? 'amd64 + arm64' : (Array.isArray(img.architectures) && img.architectures[0] ? img.architectures[0].replace('linux/', '') : 'amd64');
    const ver = img.upstream_version ? ('v' + img.upstream_version) : '';
    const bpBadge = img.bestpractices_id ? ('<span class="tag">OpenSSF #' + escapeHtml(String(img.bestpractices_id)) + '</span>') : '';
    const scoreBadge = typeof img.scorecard_score === 'number'
      ? ('<span class="tag">Scorecard ' + escapeHtml(img.scorecard_score.toFixed(1)) + '</span>')
      : '';

    return (
      '<button type="button" class="image-card' + (isSel ? ' is-selected' : '') + '" data-image="' + escapeHtml(img.name) + '" aria-pressed="' + (isSel ? 'true' : 'false') + '">' +
        '<span class="card-head">' +
          '<span class="card-title-wrap">' +
            '<span class="card-name">' + escapeHtml(img.name) + '</span>' +
            (ver ? '<span class="card-version">' + escapeHtml(ver) + '</span>' : '') +
          '</span>' +
          '<span class="card-check" aria-hidden="true">' + (isSel ? '&#10003;' : '') + '</span>' +
        '</span>' +
        '<span class="card-desc">' + escapeHtml(img.description || t('fallbackCardDesc')) + '</span>' +
        '<span class="card-tags">' +
          '<span class="tag ' + modeClass + '">' + escapeHtml(mode) + '</span>' +
          '<span class="tag ' + cveClass + '">' + escapeHtml(t('fixableCves', { count: cveCount })) + '</span>' +
          '<span class="tag">' + escapeHtml(archLabel) + '</span>' +
          bpBadge +
          scoreBadge +
        '</span>' +
      '</button>'
    );
  });

  els.catalogGrid.innerHTML = cards.join('');
}

function renderOutput() {
  const selectedImages = getSelectedImages();
  const count = selectedImages.length;

  let totalFixableCves = 0;
  let signedCount = 0;
  for (let i = 0; i < selectedImages.length; i += 1) {
    const img = selectedImages[i];
    if (typeof img.fixable_critical_high === 'number') {
      totalFixableCves += img.fixable_critical_high;
    }
    if (img.signed !== false) {
      signedCount += 1;
    }
  }

  els.summarySelected.textContent = count + ' ' + (count === 1 ? t('serviceSingular') : t('servicePlural'));
  els.summaryCves.textContent = t('fixableCves', { count: totalFixableCves });
  els.summaryCves.className = 'posture-badge ' + (totalFixableCves === 0 ? 'badge-ok' : 'badge-warn');
  els.summarySigned.textContent = count > 0 ? (signedCount + '/' + count + ' Cosign + SLSA L3') : 'Cosign + SLSA L3';
  els.summaryDigest.textContent = state.options.digest ? t('digestPinned') : t('releaseTagMode');

  const yamlText = buildComposeYaml(selectedImages);
  const cosignText = buildCosignScript(selectedImages);
  state.lastYaml = yamlText;
  state.lastCosign = cosignText;

  els.yamlOutput.innerHTML = highlightYaml(yamlText);
  els.cosignOutput.innerHTML = highlightShell(cosignText);

  if (selectedImages.length === 0) {
    els.selectedLinks.innerHTML = '';
    return;
  }

  const linkRows = selectedImages.map(function (img) {
    const links = [];
    if (isSafeHttpUrl(img.repo_url)) {
      links.push('<a href="' + escapeHtml(img.repo_url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(t('githubRepo')) + '</a>');
    }
    if (isSafeHttpUrl(img.hub_url)) {
      links.push('<a href="' + escapeHtml(img.hub_url) + '" target="_blank" rel="noopener noreferrer">Docker Hub</a>');
    }
    if (isSafeHttpUrl(img.ghcr_url)) {
      links.push('<a href="' + escapeHtml(img.ghcr_url) + '" target="_blank" rel="noopener noreferrer">GHCR</a>');
    }
    if (isSafeHttpUrl(img.gitlab_url)) {
      links.push('<a href="' + escapeHtml(img.gitlab_url) + '" target="_blank" rel="noopener noreferrer">GitLab</a>');
    }
    if (isSafeHttpUrl(img.bestpractices_url)) {
      links.push('<a href="' + escapeHtml(img.bestpractices_url) + '" target="_blank" rel="noopener noreferrer">OpenSSF #' + escapeHtml(String(img.bestpractices_id || '')) + '</a>');
    }
    return (
      '<div class="ref-row">' +
        '<span class="ref-name">' + escapeHtml(img.name) + '</span>' +
        '<span class="ref-anchors">' + links.join('') + '</span>' +
      '</div>'
    );
  });
  els.selectedLinks.innerHTML = linkRows.join('');
}

function toggleService(name) {
  const idx = state.selectedNames.indexOf(name);
  if (idx === -1) {
    state.selectedNames.push(name);
    announce(t('addedService', { name: name }));
  } else {
    state.selectedNames.splice(idx, 1);
    announce(t('removedService', { name: name }));
  }
  renderSelectedTray();
  renderCatalogGrid();
  renderOutput();
}

function applyPreset(presetKey) {
  const wanted = PRESETS[presetKey] || [];
  const available = new Set(state.images.map(function (x) { return x.name; }));
  state.selectedNames = wanted.filter(function (name) { return available.has(name); });
  renderSelectedTray();
  renderCatalogGrid();
  renderOutput();
  announce(t('appliedPreset', { count: state.selectedNames.length }));
}

function flashButton(btn, temporaryLabel, restoreKey) {
  const seq = String((Number(btn.dataset.flashSeq) || 0) + 1);
  btn.dataset.flashSeq = seq;
  btn.textContent = temporaryLabel;
  window.setTimeout(function () {
    if (btn.dataset.flashSeq !== seq) return;
    btn.textContent = restoreKey ? t(restoreKey) : (btn.dataset.origLabel || btn.textContent);
  }, 1600);
}

function downloadComposeFile() {
  if (!state.lastYaml) return;
  const blob = new Blob([state.lastYaml], { type: 'application/x-yaml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'docker-compose.yml';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  flashButton(els.btnDownloadYaml, t('downloadedBtn'), 'downloadBtn');
  announce(t('downloadedAnnounce'));
}

function renderCatalogStatus() {
  if (state.catalogStatus === 'ready') {
    els.catalogStatus.classList.add('is-hidden');
    return;
  }
  if (state.catalogStatus === 'error') {
    els.syncPill.textContent = t('catalogUnavailable');
    els.syncPill.classList.add('is-error');
    els.syncPill.classList.remove('is-live');
    els.catalogStatus.classList.remove('is-hidden');
    els.catalogStatus.classList.add('is-error');
    els.catalogStatus.innerHTML =
      '<div><strong>' + escapeHtml(t('failedLoadLabel')) + '</strong> ' + escapeHtml(state.catalogError || t('catalogUnreachable')) + '</div>' +
      '<div class="error-actions"><button type="button" class="btn-secondary" id="btn-retry-catalog">' + escapeHtml(t('retryCatalogBtn')) + '</button></div>';
    const retryBtn = document.getElementById('btn-retry-catalog');
    if (retryBtn) {
      retryBtn.addEventListener('click', loadCatalog);
    }
    return;
  }
  els.catalogStatus.classList.remove('is-hidden', 'is-error');
  els.catalogStatus.innerHTML =
    '<div class="loading-row">' +
      '<span class="spinner" aria-hidden="true"></span>' +
      '<span>' + escapeHtml(t('loadingCatalog')) + '</span>' +
    '</div>';
  els.syncPill.textContent = t('syncingCatalog');
  els.syncPill.classList.remove('is-live', 'is-error');
}

async function loadCatalog() {
  state.catalogStatus = 'loading';
  state.catalogError = '';
  renderCatalogStatus();

  try {
    const data = await apiJson('/api/catalog');
    if (!data || !Array.isArray(data.images)) {
      throw new Error(t('unexpectedPayload'));
    }
    state.catalog = data;
    state.catalogStatus = 'ready';
    state.images = data.images.slice().sort(function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''));
    });

    renderCatalogStatus();
    renderCatalogMetrics();

    if (state.selectedNames.length === 0) {
      applyPreset('self-hosted');
    } else {
      renderSelectedTray();
      renderCatalogGrid();
      renderOutput();
    }
  } catch (err) {
    state.catalogStatus = 'error';
    state.catalogError = err && err.message ? err.message : t('catalogUnreachable');
    renderCatalogStatus();
    renderOutput();
  }
}

function bindEvents() {
  els.searchInput.addEventListener('input', function () {
    state.search = els.searchInput.value;
    renderCatalogGrid();
  });

  document.querySelectorAll('.filter-pills .pill').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.filter = btn.dataset.filter || 'all';
      document.querySelectorAll('.filter-pills .pill').forEach(function (other) {
        const active = other === btn;
        other.classList.toggle('active', active);
        other.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderCatalogGrid();
    });
  });

  document.querySelectorAll('[data-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyPreset(btn.dataset.preset);
    });
  });

  els.btnClearSelection.addEventListener('click', function () {
    state.selectedNames = [];
    renderSelectedTray();
    renderCatalogGrid();
    renderOutput();
    announce(t('clearedSelection'));
  });

  els.catalogGrid.addEventListener('click', function (ev) {
    const card = ev.target.closest('[data-image]');
    if (!card) return;
    toggleService(card.dataset.image);
  });

  els.selectedTray.addEventListener('click', function (ev) {
    const removeBtn = ev.target.closest('[data-remove]');
    if (!removeBtn) return;
    toggleService(removeBtn.dataset.remove);
  });

  document.querySelectorAll('input[name="registry"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      if (radio.checked) {
        state.registry = radio.value;
        renderOutput();
      }
    });
  });

  const toggleBindings = [
    [els.optDigest, 'digest'],
    [els.optCaps, 'caps'],
    [els.optReadonly, 'readonly'],
    [els.optLimits, 'limits'],
    [els.optNetwork, 'network']
  ];
  for (let i = 0; i < toggleBindings.length; i += 1) {
    const el = toggleBindings[i][0];
    const key = toggleBindings[i][1];
    el.addEventListener('change', function () {
      state.options[key] = el.checked;
      renderOutput();
    });
  }

  els.btnCopyYaml.addEventListener('click', async function () {
    if (!state.lastYaml) return;
    await copyText(state.lastYaml, els.btnCopyYaml, t('copiedYamlBtn'));
    announce(t('copiedYamlAnnounce'));
  });

  els.btnDownloadYaml.addEventListener('click', downloadComposeFile);

  els.btnCopyCosign.addEventListener('click', async function () {
    if (!state.lastCosign) return;
    await copyText(state.lastCosign, els.btnCopyCosign, t('copiedScriptBtn'));
    announce(t('copiedScriptAnnounce'));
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
  if (state.catalogStatus === 'ready') {
    renderCatalogMetrics();
  } else {
    renderCatalogStatus();
    if (els.searchInput) {
      els.searchInput.placeholder = t('searchPlaceholderDefault');
    }
  }
  renderSelectedTray();
  renderCatalogGrid();
  renderOutput();
}

function init() {
  initShell({
    appId: 'compose',
    title: 'Compose',
    bilingual: true,
    defaultLang: 'en'
  });
  state.lang = typeof getLang === 'function' ? (getLang() === 'es' ? 'es' : 'en') : 'en';
  if (typeof onLangChange === 'function') {
    onLangChange(applyLanguage);
  }
  applyLanguage(state.lang);
  bindEvents();
  loadCatalog();
}

init();
