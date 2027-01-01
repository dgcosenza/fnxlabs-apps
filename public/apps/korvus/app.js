import { initShell, escapeHtml, copyText, getLang, onLangChange } from '/shared/shell.js?v=20270101b';

const CLUSTER_SCOPE_LABEL = '(cluster-scoped)';

const I18N = {
  en: {
    pageTitle: 'Korvus Playground - Kubernetes Orphaned Resource Visualizer & FinOps',
    metaDesc: '100% client-side Kubernetes orphaned resource visualizer and FinOps waste estimator for Korvus v1.0.0. Inspect korvus all -o json reports with zero data leaving your browser.',
    clusterScopeLabel: '(cluster-scoped)',
    emptyReportMode: 'Empty report',
    invalidJsonPrefix: 'Invalid JSON syntax: ',
    unableToParse: 'Unable to parse input.',
    expectedJsonObject: 'Expected a JSON object produced by korvus all -o json (keyed by namespace or resource kind).',
    modeGrouped: 'Korvus --group-by resource',
    modeDefault: 'Korvus JSON',
    modeWithReasons: ' (--show-reason)',
    modePlain: ' (plain format)',
    allNamespacesOption: 'All namespaces ({count})',
    allKindsOption: 'All kinds ({count})',
    kpiFinalizers: '{count} stuck waiting on finalizers',
    kpiClusterScoped: '{count} cluster-scoped',
    kpiPlusCluster: 'Plus {count} cluster-scoped objects',
    kpiNamespacedOnly: 'Namespaced workloads and configs',
    kpiKindsSub: 'Of 24 resource types supported',
    kpiWasteAnnual: '{usd} annualized estimate',
    chartEmpty: 'No orphaned resources loaded. Paste Korvus JSON or load the sample cluster.',
    chartAria: 'Horizontal bar chart breakdown',
    chartBarAria: 'Filter by {label}: {count} resources',
    perMonth: '/mo',
    kindSingular: 'kind',
    kindPlural: 'kinds',
    scopeSingular: 'scope',
    scopePlural: 'scopes',
    tableCount: '{shown} of {total} resources',
    emptyNoReport: 'No orphaned resources in the current report. Load the realistic sample or paste korvus all -o json output.',
    emptyNoMatch: 'No resources match the active search or dropdown filters.',
    copyDryRun: 'Copy Dry-Run',
    markUsed: 'Mark Used',
    copyDryRunAria: 'Copy dry-run command for {name}',
    markUsedAria: 'Copy korvus/used=true label command for {name}',
    hideJsonEditor: 'Hide JSON Editor',
    clearPasteOwn: 'Clear / Paste Your Own',
    statusLoadedRealistic: 'Loaded realistic sample cluster (--show-reason): {count} resources across {scopes} scopes',
    statusLoadedPlain: 'Loaded plain Korvus JSON sample: {count} resources across {scopes} scopes',
    statusLoadedFile: 'Loaded file {file}: {count} resources across {scopes} scopes',
    statusParsed: 'Parsed {mode}: {count} resources across {scopes} scopes',
    statusEditorCleared: 'Editor cleared. Paste JSON from korvus all -o json and click Analyze JSON.',
    statusClearedJson: 'Cleared JSON editor.',
    statusReadFileError: 'Failed to read selected JSON file.',
    copiedCli: 'Copied CLI',
    copied: 'Copied',
    announceExportCsv: 'Exported {count} rows to CSV',
    announceCopiedCapture: 'Copied Korvus JSON capture command',
    announceResetCosts: 'Reset FinOps unit costs to default values',
    announceResetFilters: 'Reset all resource table filters',
    announceCopiedCmd: 'Copied command: {cmd}',
    announceCopiedQuickstart: 'Copied quickstart command',
    defaultReasonUnknown: 'Reported unused by Korvus'
  },
  es: {
    pageTitle: 'Laboratorio Korvus - Visualizador de Recursos Huérfanos de Kubernetes y FinOps',
    metaDesc: 'Visualizador de recursos huérfanos de Kubernetes y estimador FinOps 100% en el navegador para Korvus v1.0.0. Inspecciona reportes de korvus all -o json sin enviar ningún dato fuera de tu navegador.',
    clusterScopeLabel: '(nivel de clúster)',
    emptyReportMode: 'Reporte vacío',
    invalidJsonPrefix: 'Sintaxis JSON inválida: ',
    unableToParse: 'No se pudo analizar la entrada.',
    expectedJsonObject: 'Se esperaba un objeto JSON generado por korvus all -o json (agrupado por namespace o tipo de recurso).',
    modeGrouped: 'Korvus --group-by resource',
    modeDefault: 'JSON de Korvus',
    modeWithReasons: ' (--show-reason)',
    modePlain: ' (formato simple)',
    allNamespacesOption: 'Todos los namespaces ({count})',
    allKindsOption: 'Todos los tipos ({count})',
    kpiFinalizers: '{count} bloqueados esperando finalizers',
    kpiClusterScoped: '{count} a nivel de clúster',
    kpiPlusCluster: 'Más {count} objetos a nivel de clúster',
    kpiNamespacedOnly: 'Cargas y configuraciones en namespaces',
    kpiKindsSub: 'De 24 tipos de recursos soportados',
    kpiWasteAnnual: '{usd} estimado anualizado',
    chartEmpty: 'No hay recursos huérfanos cargados. Pega JSON de Korvus o carga el clúster de ejemplo.',
    chartAria: 'Gráfico horizontal de barras por desglose',
    chartBarAria: 'Filtrar por {label}: {count} recursos',
    perMonth: '/mes',
    kindSingular: 'tipo',
    kindPlural: 'tipos',
    scopeSingular: 'ámbito',
    scopePlural: 'ámbitos',
    tableCount: '{shown} de {total} recursos',
    emptyNoReport: 'No hay recursos huérfanos en el reporte actual. Carga el ejemplo realista o pega la salida de korvus all -o json.',
    emptyNoMatch: 'Ningún recurso coincide con la búsqueda o los filtros activos.',
    copyDryRun: 'Copiar Dry-Run',
    markUsed: 'Marcar Usado',
    copyDryRunAria: 'Copiar comando dry-run para {name}',
    markUsedAria: 'Copiar comando de etiqueta korvus/used=true para {name}',
    hideJsonEditor: 'Ocultar Editor JSON',
    clearPasteOwn: 'Limpiar / Pegar Propio',
    statusLoadedRealistic: 'Clúster de ejemplo realista cargado (--show-reason): {count} recursos en {scopes} ámbitos',
    statusLoadedPlain: 'Ejemplo JSON simple de Korvus cargado: {count} recursos en {scopes} ámbitos',
    statusLoadedFile: 'Archivo {file} cargado: {count} recursos en {scopes} ámbitos',
    statusParsed: 'Analizado {mode}: {count} recursos en {scopes} ámbitos',
    statusEditorCleared: 'Editor limpio. Pega JSON de korvus all -o json y haz clic en Analizar JSON.',
    statusClearedJson: 'Editor JSON limpiado.',
    statusReadFileError: 'No se pudo leer el archivo JSON seleccionado.',
    copiedCli: 'CLI Copiado',
    copied: 'Copiado',
    announceExportCsv: 'Se exportaron {count} filas a CSV',
    announceCopiedCapture: 'Comando de captura JSON de Korvus copiado',
    announceResetCosts: 'Costos unitarios FinOps restablecidos a valores predeterminados',
    announceResetFilters: 'Todos los filtros de la tabla de recursos fueron restablecidos',
    announceCopiedCmd: 'Comando copiado: {cmd}',
    announceCopiedQuickstart: 'Comando de inicio rápido copiado',
    defaultReasonUnknown: 'Reportado sin uso por Korvus'
  }
};

const DEFAULT_REASONS_ES = {
  configmap: 'ConfigMap no está referenciado por ningún Pod, volumen ni envFrom',
  secret: 'Secret no está referenciado por ningún Pod, ServiceAccount, Ingress TLS ni PV',
  service: 'Service no tiene endpoints listos',
  serviceaccount: 'ServiceAccount no es usado por Pods, RoleBindings ni ClusterRoleBindings',
  deployment: 'Deployment tiene 0 réplicas',
  statefulset: 'StatefulSet tiene 0 réplicas',
  daemonset: 'DaemonSet tiene 0 pods programados',
  replicaset: 'ReplicaSet tiene 0 réplicas',
  pod: 'Pod está en estado Evicted, Failed o CrashLoopBackOff',
  job: 'Job finalizado, suspendido o superó el límite de reintentos',
  hpa: 'HPA referencia un Deployment o StatefulSet inexistente',
  pdb: 'PDB no coincide con ningún Deployment, StatefulSet ni Pod activo',
  ingress: 'El Service backend del Ingress no existe',
  networkpolicy: 'El podSelector de NetworkPolicy no coincide con ningún Pod',
  pvc: 'PVC no está montado en ningún Pod',
  pv: 'PersistentVolume está en estado Released o Available sin enlazar',
  storageclass: 'StorageClass no es usado por ningún PV ni PVC',
  volumeattachment: 'VolumeAttachment referencia un Node, PV o CSIDriver inexistente',
  priorityclass: 'PriorityClass no está referenciado por ningún Pod',
  role: 'Role no está referenciado por ningún RoleBinding',
  rolebinding: 'RoleBinding referencia un Role, ClusterRole o ServiceAccount inexistente',
  clusterrole: 'ClusterRole no es usado por ningún enlace ni regla de agregación',
  clusterrolebinding: 'ClusterRoleBinding referencia un ClusterRole o ServiceAccount inexistente',
  crd: 'CustomResourceDefinition tiene cero instancias de recursos personalizados'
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

function formatScopeLabel(nsDisplay) {
  return nsDisplay === CLUSTER_SCOPE_LABEL ? t('clusterScopeLabel') : nsDisplay;
}

function getItemReason(item) {
  if (!item.hasExplicitReason && state.lang === 'es') {
    return DEFAULT_REASONS_ES[item.kindKey] || t('defaultReasonUnknown');
  }
  return item.reason;
}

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
  lang: 'en',
  items: [],
  costs: Object.assign({}, DEFAULT_COSTS),
  filters: {
    search: '',
    namespace: '',
    kind: '',
    sort: 'cost-desc'
  },
  inputVisible: false,
  lastStatus: null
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
    return { ok: true, items: [], groupedByResource: false, sawReasonObjects: false, empty: true };
  }

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: t('invalidJsonPrefix') + (err && err.message ? err.message : t('unableToParse'))
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: t('expectedJsonObject')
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

  return { ok: true, items: items, groupedByResource: groupedByResource, sawReasonObjects: sawReasonObjects, empty: false };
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

  const nsOptions = ['<option value="">' + escapeHtml(t('allNamespacesOption', { count: namespaces.length })) + '</option>'];
  for (let i = 0; i < namespaces.length; i += 1) {
    const ns = namespaces[i];
    const sel = state.filters.namespace === ns ? ' selected' : '';
    nsOptions.push('<option value="' + escapeHtml(ns) + '"' + sel + '>' + escapeHtml(formatScopeLabel(ns)) + '</option>');
  }
  els.filterNamespace.innerHTML = nsOptions.join('');

  const kindOptions = ['<option value="">' + escapeHtml(t('allKindsOption', { count: kinds.length })) + '</option>'];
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
    ? t('kpiFinalizers', { count: finalizerCount })
    : t('kpiClusterScoped', { count: clusterCount });

  els.kpiNamespaces.textContent = String(nsSet.size);
  els.kpiNamespacesSub.textContent = clusterCount > 0
    ? t('kpiPlusCluster', { count: clusterCount })
    : t('kpiNamespacedOnly');

  els.kpiKinds.textContent = String(kindSet.size);
  els.kpiKindsSub.textContent = t('kpiKindsSub');

  els.kpiWaste.textContent = formatUsd(monthlyWaste);
  els.kpiWasteSub.textContent = t('kpiWasteAnnual', { usd: formatUsd(monthlyWaste * 12) });
}

function renderHorizontalSvgChart(container, rows, barClass, activeKey, dataAttrName) {
  if (rows.length === 0) {
    container.innerHTML = '<div class="chart-empty">' + escapeHtml(t('chartEmpty')) + '</div>';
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
    '<svg class="korvus-svg-chart" viewBox="0 0 ' + totalWidth + ' ' + totalHeight + '" role="img" aria-label="' + escapeHtml(t('chartAria')) + '">'
  ];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const y = topPad + i * rowHeight;
    const barW = Math.max(8, Math.round((row.count / maxCount) * barMaxWidth));
    const isActive = activeKey && activeKey === row.key;
    const fillClass = isActive ? 'chart-bar-active' : barClass;
    const shortLabel = row.label.length > 18 ? (row.label.slice(0, 16) + '+') : row.label;
    const valueText = row.count + ' (' + formatUsd(row.cost) + t('perMonth') + ')';

    svgParts.push(
      '<g class="chart-row-group" tabindex="0" role="button" aria-label="' + escapeHtml(t('chartBarAria', { label: row.label, count: row.count })) + '" ' + dataAttrName + '="' + escapeHtml(row.key) + '">' +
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

    const nPrev = nsTotals.get(item.namespaceDisplay) || { key: item.namespaceDisplay, label: formatScopeLabel(item.namespaceDisplay), count: 0, cost: 0 };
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

  els.chartKindMeta.textContent = kindRows.length + ' ' + (kindRows.length === 1 ? t('kindSingular') : t('kindPlural'));
  els.chartNsMeta.textContent = nsRows.length + ' ' + (nsRows.length === 1 ? t('scopeSingular') : t('scopePlural'));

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
      formatScopeLabel(item.namespaceDisplay),
      item.name,
      item.reason,
      getItemReason(item)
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
  els.tableCountPill.textContent = t('tableCount', { shown: filtered.length, total: state.items.length });

  if (filtered.length === 0) {
    const emptyMsg = state.items.length === 0 ? t('emptyNoReport') : t('emptyNoMatch');
    els.resourceTbody.innerHTML = '<tr><td colspan="6" class="empty-cell">' + escapeHtml(emptyMsg) + '</td></tr>';
    return;
  }

  const rowsHtml = filtered.map(function (item) {
    const cost = getItemMonthlyCost(item);
    const dryRunCmd = buildDryRunCommand(item);
    const labelCmd = buildLabelCommand(item);
    const nsBadgeClass = item.clusterScoped ? 'fnx-badge fnx-badge-accent' : 'fnx-badge fnx-badge-muted';
    const reasonClass = item.isTerminating ? 'cell-reason cell-reason-warn' : 'cell-reason';
    const shownReason = getItemReason(item);
    const shownScope = formatScopeLabel(item.namespaceDisplay);

    return (
      '<tr>' +
        '<td><span class="fnx-badge ' + escapeHtml(item.badgeClass) + '">' + escapeHtml(item.kindDisplay) + '</span></td>' +
        '<td><span class="' + nsBadgeClass + ' cell-mono">' + escapeHtml(shownScope) + '</span></td>' +
        '<td class="cell-mono cell-name">' + escapeHtml(item.name) + '</td>' +
        '<td class="' + reasonClass + '">' + escapeHtml(shownReason) + '</td>' +
        '<td class="col-num cell-cost">' + escapeHtml(formatUsd(cost)) + '</td>' +
        '<td>' +
          '<div class="action-group">' +
            '<button type="button" class="fnx-btn fnx-btn-sm" data-copy-cmd="' + escapeHtml(dryRunCmd) + '" title="' + escapeHtml(dryRunCmd) + '" aria-label="' + escapeHtml(t('copyDryRunAria', { name: item.name })) + '">' + escapeHtml(t('copyDryRun')) + '</button>' +
            '<button type="button" class="fnx-btn fnx-btn-sm" data-copy-cmd="' + escapeHtml(labelCmd) + '" title="' + escapeHtml(labelCmd) + '" aria-label="' + escapeHtml(t('markUsedAria', { name: item.name })) + '">' + escapeHtml(t('markUsed')) + '</button>' +
          '</div>' +
        '</td>' +
      '</tr>'
    );
  });

  els.resourceTbody.innerHTML = rowsHtml.join('');
}

function renderStatusFromState() {
  const st = state.lastStatus;
  if (!st) return;
  if (st.type === 'error') {
    setParseStatus(st.message, true);
    return;
  }
  if (st.type === 'read-error') {
    setParseStatus(t('statusReadFileError'), true);
    return;
  }
  if (st.type === 'editor-cleared') {
    setParseStatus(t('statusEditorCleared'), false);
    return;
  }
  if (st.type === 'cleared') {
    setParseStatus(t('statusClearedJson'), false);
    return;
  }
  if (st.type === 'sample-realistic') {
    setParseStatus(t('statusLoadedRealistic', { count: st.count, scopes: st.scopes }), false);
    return;
  }
  if (st.type === 'sample-plain') {
    setParseStatus(t('statusLoadedPlain', { count: st.count, scopes: st.scopes }), false);
    return;
  }
  if (st.type === 'file') {
    setParseStatus(t('statusLoadedFile', { file: st.file, count: st.count, scopes: st.scopes }), false);
    return;
  }
  if (st.type === 'parsed') {
    const modeStr = st.empty
      ? t('emptyReportMode')
      : ((st.groupedByResource ? t('modeGrouped') : t('modeDefault')) + (st.sawReasonObjects ? t('modeWithReasons') : t('modePlain')));
    setParseStatus(t('statusParsed', { mode: modeStr, count: st.count, scopes: st.scopes }), false);
  }
}

function renderAll() {
  populateFilterDropdowns();
  renderKpis();
  renderCharts();
  renderTable();
  renderStatusFromState();
}

function loadFromJsonText(rawText, sourceMeta) {
  const result = parseKorvusJson(rawText);
  if (!result.ok) {
    state.lastStatus = { type: 'error', message: result.error };
    renderStatusFromState();
    announce(result.error);
    return false;
  }

  state.items = result.items;
  const scopeCount = new Set(result.items.map(function (i) { return i.namespaceDisplay; })).size;
  if (sourceMeta && sourceMeta.type === 'sample-realistic') {
    state.lastStatus = { type: 'sample-realistic', count: result.items.length, scopes: scopeCount };
  } else if (sourceMeta && sourceMeta.type === 'sample-plain') {
    state.lastStatus = { type: 'sample-plain', count: result.items.length, scopes: scopeCount };
  } else if (sourceMeta && sourceMeta.type === 'file') {
    state.lastStatus = { type: 'file', file: sourceMeta.file, count: result.items.length, scopes: scopeCount };
  } else {
    state.lastStatus = {
      type: 'parsed',
      empty: result.empty,
      groupedByResource: result.groupedByResource,
      sawReasonObjects: result.sawReasonObjects,
      count: result.items.length,
      scopes: scopeCount
    };
  }
  renderAll();
  announce(els.parseStatus.textContent);
  return true;
}

function setInputPanelOpen(open) {
  state.inputVisible = open;
  els.inputPanel.classList.toggle('is-collapsed', !open);
  els.btnTogglePaste.setAttribute('aria-expanded', open ? 'true' : 'false');
  els.btnTogglePaste.textContent = open ? t('hideJsonEditor') : t('clearPasteOwn');
}

function loadRealisticSample() {
  const formatted = JSON.stringify(REALISTIC_SAMPLE_WITH_REASONS, null, 2);
  els.jsonInput.value = formatted;
  state.filters.search = '';
  state.filters.namespace = '';
  state.filters.kind = '';
  els.filterSearch.value = '';
  loadFromJsonText(formatted, { type: 'sample-realistic' });
}

function loadPlainSample() {
  const formatted = JSON.stringify(PLAIN_SAMPLE, null, 2);
  els.jsonInput.value = formatted;
  state.filters.search = '';
  state.filters.namespace = '';
  state.filters.kind = '';
  els.filterSearch.value = '';
  loadFromJsonText(formatted, { type: 'sample-plain' });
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
  announce(t('announceExportCsv', { count: rows.length }));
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
      state.lastStatus = { type: 'editor-cleared' };
      renderAll();
      els.jsonInput.focus();
    } else {
      setInputPanelOpen(false);
    }
  });

  els.btnParseJson.addEventListener('click', function () {
    loadFromJsonText(els.jsonInput.value, null);
  });

  els.jsonInput.addEventListener('keydown', function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
      ev.preventDefault();
      loadFromJsonText(els.jsonInput.value, null);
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
    state.lastStatus = { type: 'cleared' };
    renderAll();
    els.jsonInput.focus();
  });

  els.btnCopyCapture.addEventListener('click', function () {
    copyText(els.captureCmd.textContent, els.btnCopyCapture, t('copiedCli'));
    announce(t('announceCopiedCapture'));
  });

  els.jsonFileInput.addEventListener('change', function () {
    const file = els.jsonFileInput.files && els.jsonFileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const content = String(reader.result || '');
      els.jsonInput.value = content;
      setInputPanelOpen(true);
      loadFromJsonText(content, { type: 'file', file: file.name });
    };
    reader.onerror = function () {
      state.lastStatus = { type: 'read-error' };
      renderStatusFromState();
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
    announce(t('announceResetCosts'));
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
    announce(t('announceResetFilters'));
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
    copyText(cmd, btn, t('copied'));
    if (els.cmdPreviewBar && els.cmdPreviewCode) {
      els.cmdPreviewCode.textContent = cmd;
      els.cmdPreviewBar.classList.remove('is-hidden');
    }
    announce(t('announceCopiedCmd', { cmd: cmd }));
  });

  document.querySelectorAll('[data-copy-snippet]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const snippet = btn.getAttribute('data-copy-snippet') || '';
      copyText(snippet, btn, t('copied'));
      announce(t('announceCopiedQuickstart'));
    });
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
  els.btnTogglePaste.textContent = state.inputVisible ? t('hideJsonEditor') : t('clearPasteOwn');
  renderAll();
}

function init() {
  initShell({
    appId: 'korvus',
    title: 'Korvus',
    bilingual: true,
    defaultLang: 'en'
  });
  state.lang = typeof getLang === 'function' ? (getLang() === 'es' ? 'es' : 'en') : 'en';
  if (typeof onLangChange === 'function') {
    onLangChange(applyLanguage);
  }
  syncCostInputs();
  bindEvents();
  loadRealisticSample();
  applyLanguage(state.lang);
}

init();
