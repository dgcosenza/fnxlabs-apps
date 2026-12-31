import { initShell, escapeHtml, copyText } from '/shared/shell.js?v=20261231b';

const CLUSTER_SCOPE_LABEL = '(cluster-scoped)';

const DEFAULT_COSTS = {
  storage: 18,
  service: 22,
  workload: 35,
  ingress: 16,
  meta: 1
};

const KIND_CATALOG = {
  configmap: {
    display: 'ConfigMap',
    cli: 'configmap',
    kubectl: 'configmap',
    category: 'meta',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: false,
    defaultReason: 'ConfigMap is not referenced by any Pod, volume, or envFrom'
  },
  secret: {
    display: 'Secret',
    cli: 'secret',
    kubectl: 'secret',
    category: 'meta',
    badgeClass: 'fnx-badge-accent',
    clusterScoped: false,
    defaultReason: 'Secret is not referenced by any Pod, ServiceAccount, Ingress TLS, or PV'
  },
  service: {
    display: 'Service',
    cli: 'service',
    kubectl: 'service',
    category: 'service',
    badgeClass: 'fnx-badge-info',
    clusterScoped: false,
    defaultReason: 'Service has no ready endpoints'
  },
  serviceaccount: {
    display: 'ServiceAccount',
    cli: 'serviceaccount',
    kubectl: 'serviceaccount',
    category: 'meta',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: false,
    defaultReason: 'ServiceAccount is not used by Pods, RoleBindings, or ClusterRoleBindings'
  },
  deployment: {
    display: 'Deployment',
    cli: 'deployment',
    kubectl: 'deployment',
    category: 'workload',
    badgeClass: 'fnx-badge-warn',
    clusterScoped: false,
    defaultReason: 'Deployment has 0 replicas'
  },
  statefulset: {
    display: 'StatefulSet',
    cli: 'statefulset',
    kubectl: 'statefulset',
    category: 'workload',
    badgeClass: 'fnx-badge-warn',
    clusterScoped: false,
    defaultReason: 'StatefulSet has 0 replicas'
  },
  daemonset: {
    display: 'DaemonSet',
    cli: 'daemonset',
    kubectl: 'daemonset',
    category: 'workload',
    badgeClass: 'fnx-badge-warn',
    clusterScoped: false,
    defaultReason: 'DaemonSet has 0 scheduled pods'
  },
  replicaset: {
    display: 'ReplicaSet',
    cli: 'replicaset',
    kubectl: 'replicaset',
    category: 'workload',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: false,
    defaultReason: 'ReplicaSet has 0 replicas'
  },
  pod: {
    display: 'Pod',
    cli: 'pod',
    kubectl: 'pod',
    category: 'workload',
    badgeClass: 'fnx-badge-fail',
    clusterScoped: false,
    defaultReason: 'Pod is Evicted, Failed, or in CrashLoopBackOff'
  },
  job: {
    display: 'Job',
    cli: 'job',
    kubectl: 'job',
    category: 'workload',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: false,
    defaultReason: 'Job is completed, suspended, or exceeded backoff limit'
  },
  hpa: {
    display: 'Hpa',
    cli: 'hpa',
    kubectl: 'hpa',
    category: 'workload',
    badgeClass: 'fnx-badge-info',
    clusterScoped: false,
    defaultReason: 'HPA references a missing Deployment or StatefulSet'
  },
  pdb: {
    display: 'Pdb',
    cli: 'pdb',
    kubectl: 'pdb',
    category: 'workload',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: false,
    defaultReason: 'PDB does not match any active Deployment, StatefulSet, or Pod'
  },
  ingress: {
    display: 'Ingress',
    cli: 'ingress',
    kubectl: 'ingress',
    category: 'ingress',
    badgeClass: 'fnx-badge-info',
    clusterScoped: false,
    defaultReason: 'Ingress backend Service does not exist'
  },
  networkpolicy: {
    display: 'NetworkPolicy',
    cli: 'networkpolicy',
    kubectl: 'networkpolicy',
    category: 'ingress',
    badgeClass: 'fnx-badge-info',
    clusterScoped: false,
    defaultReason: 'NetworkPolicy podSelector matches zero Pods'
  },
  pvc: {
    display: 'Pvc',
    cli: 'pvc',
    kubectl: 'pvc',
    category: 'storage',
    badgeClass: 'fnx-badge-warn',
    clusterScoped: false,
    defaultReason: 'PVC is not mounted by any Pod'
  },
  pv: {
    display: 'Pv',
    cli: 'pv',
    kubectl: 'pv',
    category: 'storage',
    badgeClass: 'fnx-badge-warn',
    clusterScoped: true,
    defaultReason: 'PersistentVolume is Released or Available and unbound'
  },
  storageclass: {
    display: 'StorageClass',
    cli: 'storageclass',
    kubectl: 'storageclass',
    category: 'meta',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: true,
    defaultReason: 'StorageClass is unused by any PV or PVC'
  },
  volumeattachment: {
    display: 'VolumeAttachment',
    cli: 'volumeattachment',
    kubectl: 'volumeattachment',
    category: 'storage',
    badgeClass: 'fnx-badge-fail',
    clusterScoped: true,
    defaultReason: 'VolumeAttachment references a missing Node, PV, or CSIDriver'
  },
  priorityclass: {
    display: 'PriorityClass',
    cli: 'priorityclass',
    kubectl: 'priorityclass',
    category: 'meta',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: true,
    defaultReason: 'PriorityClass is not referenced by any Pod'
  },
  role: {
    display: 'Role',
    cli: 'role',
    kubectl: 'role',
    category: 'meta',
    badgeClass: 'fnx-badge-accent',
    clusterScoped: false,
    defaultReason: 'Role is not referenced by any RoleBinding'
  },
  rolebinding: {
    display: 'RoleBinding',
    cli: 'rolebinding',
    kubectl: 'rolebinding',
    category: 'meta',
    badgeClass: 'fnx-badge-accent',
    clusterScoped: false,
    defaultReason: 'RoleBinding references a missing Role, ClusterRole, or ServiceAccount'
  },
  clusterrole: {
    display: 'ClusterRole',
    cli: 'clusterrole',
    kubectl: 'clusterrole',
    category: 'meta',
    badgeClass: 'fnx-badge-accent',
    clusterScoped: true,
    defaultReason: 'ClusterRole is unused by any binding or aggregation rule'
  },
  clusterrolebinding: {
    display: 'ClusterRoleBinding',
    cli: 'clusterrolebinding',
    kubectl: 'clusterrolebinding',
    category: 'meta',
    badgeClass: 'fnx-badge-accent',
    clusterScoped: true,
    defaultReason: 'ClusterRoleBinding references a missing ClusterRole or ServiceAccount'
  },
  crd: {
    display: 'Crd',
    cli: 'crd',
    kubectl: 'crd',
    category: 'meta',
    badgeClass: 'fnx-badge-accent',
    clusterScoped: true,
    defaultReason: 'CustomResourceDefinition has zero custom resource instances'
  }
};

const KIND_ALIASES = {
  cm: 'configmap',
  configmaps: 'configmap',
  secrets: 'secret',
  svc: 'service',
  services: 'service',
  sa: 'serviceaccount',
  serviceaccounts: 'serviceaccount',
  deploy: 'deployment',
  deployments: 'deployment',
  sts: 'statefulset',
  statefulsets: 'statefulset',
  ds: 'daemonset',
  daemonsets: 'daemonset',
  rs: 'replicaset',
  replicasets: 'replicaset',
  po: 'pod',
  pods: 'pod',
  jobs: 'job',
  horizontalpodautoscaler: 'hpa',
  horizontalpodautoscalers: 'hpa',
  hpas: 'hpa',
  poddisruptionbudget: 'pdb',
  poddisruptionbudgets: 'pdb',
  pdbs: 'pdb',
  ing: 'ingress',
  ingresses: 'ingress',
  netpol: 'networkpolicy',
  networkpolicies: 'networkpolicy',
  persistentvolumeclaim: 'pvc',
  persistentvolumeclaims: 'pvc',
  pvcs: 'pvc',
  persistentvolume: 'pv',
  persistentvolumes: 'pv',
  pvs: 'pv',
  sc: 'storageclass',
  storageclasses: 'storageclass',
  va: 'volumeattachment',
  volumeattachments: 'volumeattachment',
  pc: 'priorityclass',
  priorityclasses: 'priorityclass',
  roles: 'role',
  rb: 'rolebinding',
  rolebindings: 'rolebinding',
  cr: 'clusterrole',
  clusterroles: 'clusterrole',
  crb: 'clusterrolebinding',
  clusterrolebindings: 'clusterrolebinding',
  customresourcedefinition: 'crd',
  customresourcedefinitions: 'crd',
  crds: 'crd'
};

const REALISTIC_SAMPLE_WITH_REASONS = {
  '': {
    Pv: [
      { name: 'pv-ebs-analytics-2026-08', reason: 'PersistentVolume is Released (reclaim policy Retain) and unbound' },
      { name: 'pv-ebs-ml-scratch-04', reason: 'PersistentVolume is Released and unbound for 47 days' },
      { name: 'pv-ssd-legacy-postgres', reason: 'Pending deletion waiting for finalizers' }
    ],
    ClusterRole: [
      { name: 'deprecated-velero-reader', reason: 'ClusterRole is unused by any ClusterRoleBinding or aggregation rule' }
    ],
    StorageClass: [
      { name: 'gp2-legacy-encrypted', reason: 'StorageClass is unused by any PV or PVC' }
    ]
  },
  production: {
    Pvc: [
      { name: 'data-billing-db-archive-0', reason: 'PVC is not mounted by any running Pod' },
      { name: 'uploads-cache-v1', reason: 'PVC is not mounted by any running Pod' }
    ],
    Service: [
      { name: 'checkout-canary-lb', reason: 'Service has no ready endpoints (selector app=checkout-canary)' },
      { name: 'payments-v1-external', reason: 'Service has no ready endpoints' }
    ],
    Deployment: [
      { name: 'invoice-pdf-legacy', reason: 'Deployment has 0 replicas' }
    ],
    Ingress: [
      { name: 'v1-partner-webhook', reason: 'Ingress backend Service partner-webhook-v1 does not exist' }
    ],
    ConfigMap: [
      { name: 'checkout-flags-2026q1', reason: 'ConfigMap is not referenced by any Pod' },
      { name: 'nginx-maintenance-old', reason: 'ConfigMap is not referenced by any Pod' }
    ],
    Secret: [
      { name: 'stripe-webhook-2025-rotated', reason: 'Secret is not referenced by any Pod, Ingress, or ServiceAccount' }
    ],
    Hpa: [
      { name: 'invoice-pdf-legacy-hpa', reason: 'HPA target Deployment invoice-pdf-legacy scaled to 0' }
    ]
  },
  staging: {
    Deployment: [
      { name: 'pr-1421-search-preview', reason: 'Deployment has 0 replicas' },
      { name: 'pr-1488-catalog-api', reason: 'Deployment has 0 replicas' },
      { name: 'ab-test-recommender', reason: 'Marked with unused label' }
    ],
    Service: [
      { name: 'pr-1421-search-lb', reason: 'Service has no ready endpoints' },
      { name: 'staging-graphql-old', reason: 'Service has no ready endpoints' }
    ],
    Pvc: [
      { name: 'pr-1421-redis-data', reason: 'PVC is not mounted by any Pod' },
      { name: 'staging-elastic-snapshot', reason: 'PVC is not mounted by any Pod' },
      { name: 'qa-seed-dump-vol', reason: 'Pending deletion waiting for finalizers' }
    ],
    Ingress: [
      { name: 'pr-1421-preview-ing', reason: 'Ingress backend Service pr-1421-search-lb has no endpoints' },
      { name: 'staging-legacy-docs', reason: 'Ingress backend Service docs-v1 does not exist' }
    ],
    Pod: [
      { name: 'db-migrator-20261114-x9k2p', reason: 'Pod is in CrashLoopBackOff state' },
      { name: 'loadtest-runner-evicted-7b2m', reason: 'Pod was Evicted due to ephemeral storage pressure' }
    ],
    Job: [
      { name: 'nightly-backfill-20261102', reason: 'Job completed 54 days ago and was not cleaned up' },
      { name: 'schema-verify-failed-881', reason: 'Job exceeded backoff limit' }
    ]
  },
  'data-platform': {
    StatefulSet: [
      { name: 'clickhouse-poc-shard', reason: 'StatefulSet has 0 replicas' }
    ],
    Pvc: [
      { name: 'data-clickhouse-poc-shard-0', reason: 'PVC is not mounted by any Pod' },
      { name: 'data-clickhouse-poc-shard-1', reason: 'PVC is not mounted by any Pod' }
    ],
    Service: [
      { name: 'airflow-flower-lb', reason: 'Service has no ready endpoints' }
    ],
    ConfigMap: [
      { name: 'dbt-profiles-v2-old', reason: 'ConfigMap is not referenced by any Pod' }
    ],
    RoleBinding: [
      { name: 'spark-temp-executor-rb', reason: 'RoleBinding references missing ServiceAccount spark-temp-sa' }
    ]
  },
  observability: {
    Ingress: [
      { name: 'jaeger-old-ui', reason: 'Ingress backend Service jaeger-query-v1 does not exist' }
    ],
    ConfigMap: [
      { name: 'grafana-dashboards-deprecated', reason: 'ConfigMap is not referenced by any Pod' }
    ],
    Secret: [
      { name: 'alertmanager-slack-legacy', reason: 'Secret is not referenced by any Pod' }
    ],
    NetworkPolicy: [
      { name: 'allow-loki-v1-ingest', reason: 'NetworkPolicy podSelector matches zero Pods' }
    ]
  }
};

const PLAIN_SAMPLE = {
  '': {
    Pv: ['pv-orphaned-disk-01', 'pv-orphaned-disk-02']
  },
  production: {
    Deployment: ['legacy-billing-worker'],
    Service: ['legacy-billing-lb'],
    Pvc: ['legacy-billing-pvc'],
    ConfigMap: ['old-feature-flags', 'unused-nginx-conf']
  },
  staging: {
    Ingress: ['staging-old-api'],
    Pod: ['evicted-smoke-test-9p2x'],
    Secret: ['rotated-tls-2025']
  }
};

const state = {
  items: [],
  costs: Object.assign({}, DEFAULT_COSTS),
  filters: {
    search: '',
    namespace: '',
    kind: '',
    sort: 'cost-desc'
  },
  inputVisible: false
};

const els = {
  inputPanel: document.getElementById('input-panel'),
  btnTogglePaste: document.getElementById('btn-toggle-paste'),
  btnLoadSample: document.getElementById('btn-load-sample'),
  jsonFileInput: document.getElementById('json-file-input'),
  jsonInput: document.getElementById('korvus-json-input'),
  btnParseJson: document.getElementById('btn-parse-json'),
  btnSampleReasons: document.getElementById('btn-sample-reasons'),
  btnSamplePlain: document.getElementById('btn-sample-plain'),
  btnClearJson: document.getElementById('btn-clear-json'),
  btnCopyCapture: document.getElementById('btn-copy-capture'),
  captureCmd: document.getElementById('capture-cmd'),
  parseStatus: document.getElementById('parse-status'),
  kpiTotal: document.getElementById('kpi-total'),
  kpiTotalSub: document.getElementById('kpi-total-sub'),
  kpiNamespaces: document.getElementById('kpi-namespaces'),
  kpiNamespacesSub: document.getElementById('kpi-namespaces-sub'),
  kpiKinds: document.getElementById('kpi-kinds'),
  kpiKindsSub: document.getElementById('kpi-kinds-sub'),
  kpiWaste: document.getElementById('kpi-waste'),
  kpiWasteSub: document.getElementById('kpi-waste-sub'),
  costStorage: document.getElementById('cost-storage'),
  costService: document.getElementById('cost-service'),
  costWorkload: document.getElementById('cost-workload'),
  costIngress: document.getElementById('cost-ingress'),
  costMeta: document.getElementById('cost-meta'),
  btnResetCosts: document.getElementById('btn-reset-costs'),
  chartByKind: document.getElementById('chart-by-kind'),
  chartByNamespace: document.getElementById('chart-by-namespace'),
  chartKindMeta: document.getElementById('chart-kind-meta'),
  chartNsMeta: document.getElementById('chart-ns-meta'),
  filterSearch: document.getElementById('filter-search'),
  filterNamespace: document.getElementById('filter-namespace'),
  filterKind: document.getElementById('filter-kind'),
  filterSort: document.getElementById('filter-sort'),
  btnResetFilters: document.getElementById('btn-reset-filters'),
  btnExportCsv: document.getElementById('btn-export-csv'),
  tableCountPill: document.getElementById('table-count-pill'),
  cmdPreviewBar: document.getElementById('cmd-preview-bar'),
  cmdPreviewCode: document.getElementById('cmd-preview-code'),
  resourceTbody: document.getElementById('resource-tbody'),
  liveRegion: document.getElementById('korvus-live')
};

function announce(msg) {
  if (!els.liveRegion) return;
  els.liveRegion.textContent = '';
  window.setTimeout(function () {
    els.liveRegion.textContent = msg;
  }, 30);
}

function normalizeKind(rawKind) {
  const cleaned = String(rawKind || '').trim();
  const lower = cleaned.toLowerCase();
  const canonicalKey = KIND_CATALOG[lower] ? lower : (KIND_ALIASES[lower] || '');
  if (canonicalKey && KIND_CATALOG[canonicalKey]) {
    return Object.assign({ key: canonicalKey }, KIND_CATALOG[canonicalKey]);
  }
  const safeCli = lower.replace(/[^a-z0-9-]/g, '') || 'resource';
  return {
    key: safeCli,
    display: cleaned || 'Unknown',
    cli: safeCli,
    kubectl: safeCli,
    category: 'meta',
    badgeClass: 'fnx-badge-muted',
    clusterScoped: false,
    defaultReason: 'Reported unused by Korvus'
  };
}

function isKnownKindKey(str) {
  const lower = String(str || '').trim().toLowerCase();
  return Boolean(KIND_CATALOG[lower] || KIND_ALIASES[lower]);
}

function normalizeNamespace(rawNs, kindInfo) {
  const trimmed = String(rawNs == null ? '' : rawNs).trim();
  if (!trimmed || trimmed === '(cluster-scoped)' || trimmed === 'non-namespaced' || trimmed === 'cluster-scoped' || kindInfo.clusterScoped) {
    return '';
  }
  return trimmed;
}

function parseKorvusJson(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { ok: true, items: [], mode: 'Empty report' };
  }

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: 'Invalid JSON syntax: ' + (err && err.message ? err.message : 'Unable to parse input.')
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Expected a JSON object produced by korvus all -o json (keyed by namespace or resource kind).'
    };
  }

  const topKeys = Object.keys(parsed);
  let knownTopCount = 0;
  for (let i = 0; i < topKeys.length; i += 1) {
    if (isKnownKindKey(topKeys[i])) {
      knownTopCount += 1;
    }
  }
  const groupedByResource = topKeys.length > 0 && knownTopCount === topKeys.length;

  const items = [];
  let sawReasonObjects = false;

  for (let i = 0; i < topKeys.length; i += 1) {
    const outerKey = topKeys[i];
    const outerVal = parsed[outerKey];
    if (!outerVal || typeof outerVal !== 'object' || Array.isArray(outerVal)) {
      continue;
    }

    const innerKeys = Object.keys(outerVal);
    for (let j = 0; j < innerKeys.length; j += 1) {
      const innerKey = innerKeys[j];
      const entries = outerVal[innerKey];
      if (!Array.isArray(entries)) {
        continue;
      }

      const rawKind = groupedByResource ? outerKey : innerKey;
      const rawNs = groupedByResource ? innerKey : outerKey;
      const kindInfo = normalizeKind(rawKind);
      const namespace = normalizeNamespace(rawNs, kindInfo);

      for (let k = 0; k < entries.length; k += 1) {
        const entry = entries[k];
        let name = '';
        let reason = '';
        let hasExplicitReason = false;

        if (typeof entry === 'string') {
          name = entry.trim();
          reason = kindInfo.defaultReason;
        } else if (entry && typeof entry === 'object') {
          name = String(entry.Name || entry.name || '').trim();
          const rawReason = entry.Reason || entry.reason || '';
          if (String(rawReason).trim()) {
            reason = String(rawReason).trim();
            hasExplicitReason = true;
            sawReasonObjects = true;
          } else {
            reason = kindInfo.defaultReason;
          }
        }

        if (!name) continue;

        items.push({
          id: String(items.length + 1),
          kindKey: kindInfo.key,
          kindDisplay: kindInfo.display,
          cliKind: kindInfo.cli,
          kubectlKind: kindInfo.kubectl,
          category: kindInfo.category,
          badgeClass: kindInfo.badgeClass,
          clusterScoped: namespace === '',
          namespace: namespace,
          namespaceDisplay: namespace || CLUSTER_SCOPE_LABEL,
          name: name,
          reason: reason,
          hasExplicitReason: hasExplicitReason,
          isTerminating: reason.toLowerCase().indexOf('finalizer') !== -1
        });
      }
    }
  }

  const modeLabel = (groupedByResource ? 'Korvus --group-by resource' : 'Korvus JSON') +
    (sawReasonObjects ? ' (--show-reason)' : ' (plain format)');
  return { ok: true, items: items, mode: modeLabel };
}

function getItemMonthlyCost(item) {
  const val = Number(state.costs[item.category]);
  return Number.isFinite(val) && val >= 0 ? val : 0;
}

function formatUsd(amount) {
  const rounded = Math.round(amount);
  return '$' + rounded.toLocaleString('en-US');
}

function shellArg(raw) {
  const cleaned = String(raw == null ? '' : raw).replace(/[\r\n\x00-\x1f\x7f]/g, '');
  if (/^[a-zA-Z0-9._:/-]+$/.test(cleaned)) {
    return cleaned;
  }
  return "'" + cleaned.replace(/'/g, "'\"'\"'") + "'";
}

function buildDryRunCommand(item) {
  const kindArg = shellArg(item.cliKind);
  if (item.clusterScoped || !item.namespace) {
    return 'korvus ' + kindArg + ' --delete --dry-run';
  }
  return 'korvus ' + kindArg + ' -n ' + shellArg(item.namespace) + ' --delete --dry-run';
}

function buildLabelCommand(item) {
  const kindArg = shellArg(item.kubectlKind);
  const nameArg = shellArg(item.name);
  if (item.clusterScoped || !item.namespace) {
    return 'kubectl label ' + kindArg + ' ' + nameArg + ' korvus/used=true';
  }
  return 'kubectl label ' + kindArg + ' ' + nameArg + ' -n ' + shellArg(item.namespace) + ' korvus/used=true';
}

function setParseStatus(text, isError) {
  els.parseStatus.textContent = text;
  els.parseStatus.classList.toggle('is-error', Boolean(isError));
}

function populateFilterDropdowns() {
  const nsSet = new Set();
  const kindMap = new Map();

  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    nsSet.add(item.namespaceDisplay);
    kindMap.set(item.kindKey, item.kindDisplay);
  }

  const namespaces = Array.from(nsSet).sort(function (a, b) {
    if (a === CLUSTER_SCOPE_LABEL) return 1;
    if (b === CLUSTER_SCOPE_LABEL) return -1;
    return a.localeCompare(b);
  });

  const kinds = Array.from(kindMap.entries()).sort(function (a, b) {
    return a[1].localeCompare(b[1]);
  });

  if (state.filters.namespace && !nsSet.has(state.filters.namespace)) {
    state.filters.namespace = '';
  }
  if (state.filters.kind && !kindMap.has(state.filters.kind)) {
    state.filters.kind = '';
  }

  const nsOptions = ['<option value="">All namespaces (' + namespaces.length + ')</option>'];
  for (let i = 0; i < namespaces.length; i += 1) {
    const ns = namespaces[i];
    const sel = state.filters.namespace === ns ? ' selected' : '';
    nsOptions.push('<option value="' + escapeHtml(ns) + '"' + sel + '>' + escapeHtml(ns) + '</option>');
  }
  els.filterNamespace.innerHTML = nsOptions.join('');

  const kindOptions = ['<option value="">All kinds (' + kinds.length + ')</option>'];
  for (let i = 0; i < kinds.length; i += 1) {
    const entry = kinds[i];
    const sel = state.filters.kind === entry[0] ? ' selected' : '';
    kindOptions.push('<option value="' + escapeHtml(entry[0]) + '"' + sel + '>' + escapeHtml(entry[1]) + '</option>');
  }
  els.filterKind.innerHTML = kindOptions.join('');
}

function renderKpis() {
  const total = state.items.length;
  const nsSet = new Set();
  const kindSet = new Set();
  let clusterCount = 0;
  let finalizerCount = 0;
  let monthlyWaste = 0;

  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (item.clusterScoped) {
      clusterCount += 1;
    } else {
      nsSet.add(item.namespace);
    }
    kindSet.add(item.kindKey);
    if (item.isTerminating) {
      finalizerCount += 1;
    }
    monthlyWaste += getItemMonthlyCost(item);
  }

  els.kpiTotal.textContent = String(total);
  els.kpiTotalSub.textContent = finalizerCount > 0
    ? (finalizerCount + ' stuck waiting on finalizers')
    : (clusterCount + ' cluster-scoped');

  els.kpiNamespaces.textContent = String(nsSet.size);
  els.kpiNamespacesSub.textContent = clusterCount > 0
    ? ('Plus ' + clusterCount + ' cluster-scoped objects')
    : 'Namespaced workloads and configs';

  els.kpiKinds.textContent = String(kindSet.size);
  els.kpiKindsSub.textContent = 'Of 24 resource types supported';

  els.kpiWaste.textContent = formatUsd(monthlyWaste);
  els.kpiWasteSub.textContent = formatUsd(monthlyWaste * 12) + ' annualized estimate';
}

function renderHorizontalSvgChart(container, rows, barClass, activeKey, dataAttrName) {
  if (rows.length === 0) {
    container.innerHTML = '<div class="chart-empty">No orphaned resources loaded. Paste Korvus JSON or load the sample cluster.</div>';
    return;
  }

  const maxCount = rows.reduce(function (acc, r) {
    return r.count > acc ? r.count : acc;
  }, 1);

  const rowHeight = 32;
  const topPad = 8;
  const labelWidth = 148;
  const barMaxWidth = 225;
  const rightPad = 125;
  const totalWidth = labelWidth + barMaxWidth + rightPad;
  const totalHeight = topPad + rows.length * rowHeight + 8;

  const svgParts = [
    '<svg class="korvus-svg-chart" viewBox="0 0 ' + totalWidth + ' ' + totalHeight + '" role="img" aria-label="Horizontal bar chart breakdown">'
  ];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const y = topPad + i * rowHeight;
    const barW = Math.max(8, Math.round((row.count / maxCount) * barMaxWidth));
    const isActive = activeKey && activeKey === row.key;
    const fillClass = isActive ? 'chart-bar-active' : barClass;
    const shortLabel = row.label.length > 18 ? (row.label.slice(0, 16) + '+') : row.label;
    const valueText = row.count + ' (' + formatUsd(row.cost) + '/mo)';

    svgParts.push(
      '<g class="chart-row-group" tabindex="0" role="button" aria-label="Filter by ' + escapeHtml(row.label) + ': ' + row.count + ' resources" ' + dataAttrName + '="' + escapeHtml(row.key) + '">' +
        '<text x="0" y="' + (y + 16) + '" class="chart-label">' + escapeHtml(shortLabel) + '</text>' +
        '<rect x="' + labelWidth + '" y="' + (y + 4) + '" width="' + barMaxWidth + '" height="18" rx="4" class="chart-bar-bg"></rect>' +
        '<rect x="' + labelWidth + '" y="' + (y + 4) + '" width="' + barW + '" height="18" rx="4" class="' + fillClass + '"></rect>' +
        '<text x="' + (labelWidth + barMaxWidth + 10) + '" y="' + (y + 16) + '" class="chart-val">' + escapeHtml(valueText) + '</text>' +
      '</g>'
    );
  }

  svgParts.push('</svg>');
  container.innerHTML = svgParts.join('');
}

function renderCharts() {
  const kindTotals = new Map();
  const nsTotals = new Map();

  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    const cost = getItemMonthlyCost(item);

    const kPrev = kindTotals.get(item.kindKey) || { key: item.kindKey, label: item.kindDisplay, count: 0, cost: 0 };
    kPrev.count += 1;
    kPrev.cost += cost;
    kindTotals.set(item.kindKey, kPrev);

    const nPrev = nsTotals.get(item.namespaceDisplay) || { key: item.namespaceDisplay, label: item.namespaceDisplay, count: 0, cost: 0 };
    nPrev.count += 1;
    nPrev.cost += cost;
    nsTotals.set(item.namespaceDisplay, nPrev);
  }

  const kindRows = Array.from(kindTotals.values()).sort(function (a, b) {
    if (b.count !== a.count) return b.count - a.count;
    return b.cost - a.cost;
  });

  const nsRows = Array.from(nsTotals.values()).sort(function (a, b) {
    if (b.count !== a.count) return b.count - a.count;
    return b.cost - a.cost;
  });

  els.chartKindMeta.textContent = kindRows.length + (kindRows.length === 1 ? ' kind' : ' kinds');
  els.chartNsMeta.textContent = nsRows.length + (nsRows.length === 1 ? ' scope' : ' scopes');

  renderHorizontalSvgChart(els.chartByKind, kindRows, 'chart-bar-kind', state.filters.kind, 'data-chart-kind');
  renderHorizontalSvgChart(els.chartByNamespace, nsRows, 'chart-bar-ns', state.filters.namespace, 'data-chart-ns');
}

function getFilteredItems() {
  const q = state.filters.search.trim().toLowerCase();
  const ns = state.filters.namespace;
  const kind = state.filters.kind;

  const filtered = state.items.filter(function (item) {
    if (ns && item.namespaceDisplay !== ns) return false;
    if (kind && item.kindKey !== kind) return false;
    if (!q) return true;
    const hay = [
      item.kindDisplay,
      item.cliKind,
      item.namespaceDisplay,
      item.name,
      item.reason
    ].join(' ').toLowerCase();
    return hay.indexOf(q) !== -1;
  });

  const sortMode = state.filters.sort;
  filtered.sort(function (a, b) {
    if (sortMode === 'cost-desc') {
      const diff = getItemMonthlyCost(b) - getItemMonthlyCost(a);
      if (diff !== 0) return diff;
      return a.namespaceDisplay.localeCompare(b.namespaceDisplay) || a.name.localeCompare(b.name);
    }
    if (sortMode === 'ns-asc') {
      return a.namespaceDisplay.localeCompare(b.namespaceDisplay) || a.kindDisplay.localeCompare(b.kindDisplay) || a.name.localeCompare(b.name);
    }
    if (sortMode === 'kind-asc') {
      return a.kindDisplay.localeCompare(b.kindDisplay) || a.namespaceDisplay.localeCompare(b.namespaceDisplay) || a.name.localeCompare(b.name);
    }
    return a.name.localeCompare(b.name);
  });

  return filtered;
}

function renderTable() {
  const filtered = getFilteredItems();
  els.tableCountPill.textContent = filtered.length + ' of ' + state.items.length + ' resources';

  if (filtered.length === 0) {
    const emptyMsg = state.items.length === 0
      ? 'No orphaned resources in the current report. Load the realistic sample or paste korvus all -o json output.'
      : 'No resources match the active search or dropdown filters.';
    els.resourceTbody.innerHTML = '<tr><td colspan="6" class="empty-cell">' + escapeHtml(emptyMsg) + '</td></tr>';
    return;
  }

  const rowsHtml = filtered.map(function (item) {
    const cost = getItemMonthlyCost(item);
    const dryRunCmd = buildDryRunCommand(item);
    const labelCmd = buildLabelCommand(item);
    const nsBadgeClass = item.clusterScoped ? 'fnx-badge fnx-badge-accent' : 'fnx-badge fnx-badge-muted';
    const reasonClass = item.isTerminating ? 'cell-reason cell-reason-warn' : 'cell-reason';

    return (
      '<tr>' +
        '<td><span class="fnx-badge ' + escapeHtml(item.badgeClass) + '">' + escapeHtml(item.kindDisplay) + '</span></td>' +
        '<td><span class="' + nsBadgeClass + ' cell-mono">' + escapeHtml(item.namespaceDisplay) + '</span></td>' +
        '<td class="cell-mono cell-name">' + escapeHtml(item.name) + '</td>' +
        '<td class="' + reasonClass + '">' + escapeHtml(item.reason) + '</td>' +
        '<td class="col-num cell-cost">' + escapeHtml(formatUsd(cost)) + '</td>' +
        '<td>' +
          '<div class="action-group">' +
            '<button type="button" class="fnx-btn fnx-btn-sm" data-copy-cmd="' + escapeHtml(dryRunCmd) + '" title="' + escapeHtml(dryRunCmd) + '" aria-label="Copy dry-run command for ' + escapeHtml(item.name) + '">Copy Dry-Run</button>' +
            '<button type="button" class="fnx-btn fnx-btn-sm" data-copy-cmd="' + escapeHtml(labelCmd) + '" title="' + escapeHtml(labelCmd) + '" aria-label="Copy korvus/used=true label command for ' + escapeHtml(item.name) + '">Mark Used</button>' +
          '</div>' +
        '</td>' +
      '</tr>'
    );
  });

  els.resourceTbody.innerHTML = rowsHtml.join('');
}

function renderAll() {
  populateFilterDropdowns();
  renderKpis();
  renderCharts();
  renderTable();
}

function loadFromJsonText(rawText, sourceLabel) {
  const result = parseKorvusJson(rawText);
  if (!result.ok) {
    setParseStatus(result.error, true);
    announce(result.error);
    return false;
  }

  state.items = result.items;
  const scopeCount = new Set(result.items.map(function (i) { return i.namespaceDisplay; })).size;
  const label = sourceLabel
    ? (sourceLabel + ': ' + result.items.length + ' resources across ' + scopeCount + ' scopes')
    : ('Parsed ' + result.mode + ': ' + result.items.length + ' resources across ' + scopeCount + ' scopes');
  setParseStatus(label, false);
  renderAll();
  announce(label);
  return true;
}

function setInputPanelOpen(open) {
  state.inputVisible = open;
  els.inputPanel.classList.toggle('is-collapsed', !open);
  els.btnTogglePaste.setAttribute('aria-expanded', open ? 'true' : 'false');
  els.btnTogglePaste.textContent = open ? 'Hide JSON Editor' : 'Clear / Paste Your Own';
}

function loadRealisticSample() {
  const formatted = JSON.stringify(REALISTIC_SAMPLE_WITH_REASONS, null, 2);
  els.jsonInput.value = formatted;
  state.filters.search = '';
  state.filters.namespace = '';
  state.filters.kind = '';
  els.filterSearch.value = '';
  loadFromJsonText(formatted, 'Loaded realistic sample cluster (--show-reason)');
}

function loadPlainSample() {
  const formatted = JSON.stringify(PLAIN_SAMPLE, null, 2);
  els.jsonInput.value = formatted;
  state.filters.search = '';
  state.filters.namespace = '';
  state.filters.kind = '';
  els.filterSearch.value = '';
  loadFromJsonText(formatted, 'Loaded plain Korvus JSON sample');
}

function exportFilteredCsv() {
  const rows = getFilteredItems();
  const header = ['Kind', 'Namespace', 'Name', 'Reason', 'EstimatedMonthlyUSD', 'SafeDryRunCommand', 'MarkIntentionalCommand'];
  const csvLines = [header.join(',')];

  function csvCell(val) {
    let s = String(val == null ? '' : val);
    if (typeof val !== 'number' && /^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }
    return '"' + s.replace(/"/g, '""') + '"';
  }

  for (let i = 0; i < rows.length; i += 1) {
    const item = rows[i];
    csvLines.push([
      csvCell(item.kindDisplay),
      csvCell(item.namespaceDisplay),
      csvCell(item.name),
      csvCell(item.reason),
      csvCell(getItemMonthlyCost(item)),
      csvCell(buildDryRunCommand(item)),
      csvCell(buildLabelCommand(item))
    ].join(','));
  }

  const blob = new Blob([csvLines.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'korvus-orphaned-resources.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  announce('Exported ' + rows.length + ' rows to CSV');
}

function syncCostInputs() {
  els.costStorage.value = String(state.costs.storage);
  els.costService.value = String(state.costs.service);
  els.costWorkload.value = String(state.costs.workload);
  els.costIngress.value = String(state.costs.ingress);
  els.costMeta.value = String(state.costs.meta);
}

function bindEvents() {
  els.btnLoadSample.addEventListener('click', function () {
    loadRealisticSample();
  });

  els.btnTogglePaste.addEventListener('click', function () {
    if (!state.inputVisible) {
      setInputPanelOpen(true);
      els.jsonInput.value = '';
      state.items = [];
      setParseStatus('Editor cleared. Paste JSON from korvus all -o json and click Analyze JSON.', false);
      renderAll();
      els.jsonInput.focus();
    } else {
      setInputPanelOpen(false);
    }
  });

  els.btnParseJson.addEventListener('click', function () {
    loadFromJsonText(els.jsonInput.value, '');
  });

  els.jsonInput.addEventListener('keydown', function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
      ev.preventDefault();
      loadFromJsonText(els.jsonInput.value, '');
    }
  });

  els.btnSampleReasons.addEventListener('click', function () {
    loadRealisticSample();
  });

  els.btnSamplePlain.addEventListener('click', function () {
    loadPlainSample();
  });

  els.btnClearJson.addEventListener('click', function () {
    els.jsonInput.value = '';
    state.items = [];
    setParseStatus('Cleared JSON editor.', false);
    renderAll();
    els.jsonInput.focus();
  });

  els.btnCopyCapture.addEventListener('click', function () {
    copyText(els.captureCmd.textContent, els.btnCopyCapture, 'Copied CLI');
    announce('Copied Korvus JSON capture command');
  });

  els.jsonFileInput.addEventListener('change', function () {
    const file = els.jsonFileInput.files && els.jsonFileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const content = String(reader.result || '');
      els.jsonInput.value = content;
      setInputPanelOpen(true);
      loadFromJsonText(content, 'Loaded file ' + file.name);
    };
    reader.onerror = function () {
      setParseStatus('Failed to read selected JSON file.', true);
    };
    reader.readAsText(file);
    els.jsonFileInput.value = '';
  });

  const costBindings = [
    [els.costStorage, 'storage'],
    [els.costService, 'service'],
    [els.costWorkload, 'workload'],
    [els.costIngress, 'ingress'],
    [els.costMeta, 'meta']
  ];

  for (let i = 0; i < costBindings.length; i += 1) {
    const inputEl = costBindings[i][0];
    const key = costBindings[i][1];
    inputEl.addEventListener('input', function () {
      const parsed = Number(inputEl.value);
      state.costs[key] = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
      renderKpis();
      renderCharts();
      renderTable();
    });
  }

  els.btnResetCosts.addEventListener('click', function () {
    state.costs = Object.assign({}, DEFAULT_COSTS);
    syncCostInputs();
    renderKpis();
    renderCharts();
    renderTable();
    announce('Reset FinOps unit costs to default values');
  });

  els.filterSearch.addEventListener('input', function () {
    state.filters.search = els.filterSearch.value;
    renderTable();
  });

  els.filterNamespace.addEventListener('change', function () {
    state.filters.namespace = els.filterNamespace.value;
    renderCharts();
    renderTable();
  });

  els.filterKind.addEventListener('change', function () {
    state.filters.kind = els.filterKind.value;
    renderCharts();
    renderTable();
  });

  els.filterSort.addEventListener('change', function () {
    state.filters.sort = els.filterSort.value;
    renderTable();
  });

  els.btnResetFilters.addEventListener('click', function () {
    state.filters.search = '';
    state.filters.namespace = '';
    state.filters.kind = '';
    state.filters.sort = 'cost-desc';
    els.filterSearch.value = '';
    els.filterNamespace.value = '';
    els.filterKind.value = '';
    els.filterSort.value = 'cost-desc';
    renderCharts();
    renderTable();
    announce('Reset all resource table filters');
  });

  els.btnExportCsv.addEventListener('click', exportFilteredCsv);

  function handleChartSelection(container, attrName, filterKey, selectEl) {
    function activate(target) {
      const group = target.closest('[' + attrName + ']');
      if (!group) return;
      const val = group.getAttribute(attrName) || '';
      state.filters[filterKey] = state.filters[filterKey] === val ? '' : val;
      selectEl.value = state.filters[filterKey];
      renderCharts();
      renderTable();
    }

    container.addEventListener('click', function (ev) {
      activate(ev.target);
    });

    container.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activate(ev.target);
      }
    });
  }

  handleChartSelection(els.chartByKind, 'data-chart-kind', 'kind', els.filterKind);
  handleChartSelection(els.chartByNamespace, 'data-chart-ns', 'namespace', els.filterNamespace);

  els.resourceTbody.addEventListener('click', function (ev) {
    const btn = ev.target.closest('[data-copy-cmd]');
    if (!btn) return;
    const cmd = btn.getAttribute('data-copy-cmd') || '';
    copyText(cmd, btn, 'Copied');
    if (els.cmdPreviewBar && els.cmdPreviewCode) {
      els.cmdPreviewCode.textContent = cmd;
      els.cmdPreviewBar.classList.remove('is-hidden');
    }
    announce('Copied command: ' + cmd);
  });

  document.querySelectorAll('[data-copy-snippet]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const snippet = btn.getAttribute('data-copy-snippet') || '';
      copyText(snippet, btn, 'Copied');
      announce('Copied quickstart command');
    });
  });
}

function init() {
  initShell({
    appId: 'korvus',
    bilingual: false
  });
  syncCostInputs();
  bindEvents();
  loadRealisticSample();
}

init();
