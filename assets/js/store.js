"use strict";

/**
 * store.js —— 应用状态（appState）、本地持久化与图数据装载。
 */

var appState = {
  graphSchemaVersion: GRAPH_SCHEMA_VERSION,
  scenario: "equity",
  task: TASK_EXAMPLES.equity,
  tasks: {},
  autonomy: 46,
  analysis: null,
  orchestrationRule: cloneDefaultRule(),
  graphs: {},
  statuses: {},
  selected: { modules: [], knowledge: [], scripts: [], experts: [] },
  attachments: { equity: [], labor: [], data: [], general: [] },
  customModules: [],
  customKnowledge: [],
  customExperts: [],
  promptAssets: [],
  skillAssets: [],
  assetEdits: { modules: {}, knowledge: {}, scripts: {}, experts: {} },
  interventionModes: cloneValue(DEFAULT_INTERVENTION_MODES),
  interventions: {},
  nodeOverrides: {},
  nodeRuns: {},
  settings: Object.assign({}, DEFAULT_SETTINGS),
  flowVersions: [],
  undoStack: [],
  logs: [],
  updatedAt: ""
};
var savedState = LMPApi.loadState();
if (savedState) {
  appState = Object.assign(appState, savedState);
  appState.statuses = savedState.statuses || {};
  appState.selected = Object.assign(
    { modules: [], knowledge: [], scripts: [], experts: [] },
    savedState.selected || {}
  );
  appState.tasks = savedState.tasks || {};
  appState.customModules = savedState.customModules || [];
  appState.customKnowledge = savedState.customKnowledge || [];
  appState.customExperts = savedState.customExperts || [];
  appState.promptAssets = savedState.promptAssets || [];
  appState.skillAssets = savedState.skillAssets || [];
  appState.nodeOverrides = savedState.nodeOverrides || {};
  appState.nodeRuns = savedState.nodeRuns || {};
  appState.interventionModes =
    Array.isArray(savedState.interventionModes) && savedState.interventionModes.length
      ? savedState.interventionModes
      : cloneValue(DEFAULT_INTERVENTION_MODES);
  appState.interventions = savedState.interventions || {};
  appState.settings = Object.assign({}, DEFAULT_SETTINGS, savedState.settings || {});
  appState.flowVersions = savedState.flowVersions || [];
  appState.undoStack = savedState.undoStack || [];
  appState.logs = savedState.logs || [];
  appState.attachments =
    savedState.attachments && !Array.isArray(savedState.attachments)
      ? Object.assign({ equity: [], labor: [], data: [], general: [] }, savedState.attachments)
      : { equity: [], labor: [], data: [], general: [] };
  appState.analysis = savedState.analysis || null;
  appState.orchestrationRule = normalizeOrchestrationRule(
    savedState.orchestrationRule || appState.orchestrationRule
  );
  appState.graphs = savedState.graphs || {};
  appState.assetEdits = Object.assign(
    { modules: {}, knowledge: {}, scripts: {}, experts: {} },
    savedState.assetEdits || {}
  );
}
appState.customModules = (appState.customModules || []).map(function (item) {
  if (!item.lifecycle || (item.lifecycle === "validated" && !item.reviewedAt))
    item.lifecycle = "candidate";
  if (!item.reviewStatus)
    item.reviewStatus = item.lifecycle === "published" ? "approved" : "pending";
  return item;
});
var unpublishedNames = new Set(
  appState.customModules
    .filter(function (item) {
      return item.lifecycle !== "published";
    })
    .map(function (item) {
      return item.name;
    })
);
appState.selected.modules = (appState.selected.modules || []).filter(function (name) {
  return !unpublishedNames.has(name);
});
appState.orchestrationRule = normalizeOrchestrationRule(appState.orchestrationRule);
// 旧版本状态只有单一 task 字段，迁移为按项目独立保存
appState.tasks = appState.tasks || {};
if (appState.task && !appState.tasks[appState.scenario])
  appState.tasks[appState.scenario] = appState.task;
Object.keys(appState.nodeOverrides || {}).forEach(function (scenario) {
  var graph = appState.graphs && appState.graphs[scenario],
    idToCode = {};
  if (graph && graph.nodes)
    graph.nodes.forEach(function (node) {
      idToCode[node.id] = node.code;
    });
  var migrated = {};
  Object.keys(appState.nodeOverrides[scenario] || {}).forEach(function (key) {
    migrated[idToCode[key] || key] = appState.nodeOverrides[scenario][key];
  });
  appState.nodeOverrides[scenario] = migrated;
});
if (savedState && savedState.graphSchemaVersion !== GRAPH_SCHEMA_VERSION) {
  appState.graphSchemaVersion = GRAPH_SCHEMA_VERSION;
  appState.graphs = {};
  appState.statuses = {};
  appState.undoStack = [];
}

function installGraphData(graph, restoreState) {
  NODES.length = 0;
  EDGES.length = 0;
  (graph.nodes || []).forEach(function (n) {
    var node = JSON.parse(JSON.stringify(n));
    if (!node.stableKey) node.stableKey = node.code;
    if (!node.origin)
      node.origin =
        node.cat === "human"
          ? "human"
          : node.cat === "script"
            ? "script"
            : node.cat === "auto" || node.cat === "expert" || node.cat === "consult"
              ? "library"
              : "ai-generated";
    if (!node.originRef)
      node.originRef =
        node.origin === "script"
          ? (node.res && node.res[0]) || "脚本库"
          : node.origin === "human"
            ? (node.intervention && node.intervention.modeName) || "人工介入"
            : node.origin === "library"
              ? (node.res && node.res[0]) || "流程模组库"
              : "AI-COMPOSED";
    if (!node.generationReason)
      node.generationReason =
        node.origin === "script"
          ? "调用脚本库中已版本化的固定脚本"
          : node.origin === "human"
            ? "链路中的人工介入门禁"
            : node.origin === "library"
              ? "复用既有流程模组"
              : "AI 依据任务画像动态生成";
    if (node.cat === "human" || node.intervention) ensureNodeIntervention(node);
    if (!node.agent) node.agent = defaultAgent(node, graph.analysis || appState.analysis || {});
    NODES.push(node);
  });
  (graph.edges || []).forEach(function (e) {
    EDGES.push(e.slice());
  });
  var overrides = appState.nodeOverrides[appState.scenario] || {};
  NODES.forEach(function (n) {
    var override = overrides[n.stableKey] || overrides[n.code] || overrides[n.id];
    if (override) {
      var safeOverride = JSON.parse(JSON.stringify(override));
      delete safeOverride.parentId;
      delete safeOverride.subflow;
      delete safeOverride.professionalLine;
      if (safeOverride.intervention == null) delete safeOverride.intervention;
      Object.assign(n, safeOverride);
      if (n.cat === "human" || n.intervention) ensureNodeIntervention(n);
    }
    if (restoreState && appState.statuses[n.id] && !override) n.status = appState.statuses[n.id];
  });
}
var initialGraph = appState.graphs[appState.scenario];
if (initialGraph) {
  appState.analysis = initialGraph.analysis || appState.analysis;
  installGraphData(initialGraph, true);
} else {
  appState.analysis = analyzeLegalTask(
    appState.task,
    appState.attachments[appState.scenario] || []
  );
  initialGraph = assembleWorkflow(
    appState.analysis,
    appState.task,
    appState.attachments[appState.scenario] || []
  );
  appState.graphs[appState.scenario] = JSON.parse(JSON.stringify(initialGraph));
  appState.nodeOverrides[appState.scenario] = {};
  installGraphData(initialGraph, false);
  appState.statuses = {};
  NODES.forEach(function (n) {
    appState.statuses[n.id] = n.status;
  });
}

function saveState() {
  appState.updatedAt = new Date().toISOString();
  LMPApi.saveState(appState);
}
