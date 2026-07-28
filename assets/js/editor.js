"use strict";

/**
 * editor.js —— 节点编辑器、画布布局编辑、撤销栈与编排规则编辑器。
 */

/* ---- node editor / layout editing / undo ---- */
var editMode = false,
  dragMoved = false,
  editingNodeId = null;

function createFlowSnapshot(label) {
  return {
    id: "UNDO-" + Date.now() + "-" + Math.random().toString(36).slice(2, 5),
    scenario: appState.scenario,
    label: label || "流程编辑",
    createdAt: new Date().toISOString(),
    graph: {
      nodes: NODES.map(function (node) {
        return cloneValue(node);
      }),
      edges: EDGES.map(function (edge) {
        return edge.slice();
      }),
      analysis: cloneValue(appState.analysis),
      createdAt: new Date().toISOString()
    },
    overrides: cloneValue(appState.nodeOverrides[appState.scenario] || {}),
    nodeRuns: cloneValue(appState.nodeRuns[appState.scenario] || {}),
    statuses: cloneValue(appState.statuses || {}),
    analysis: cloneValue(appState.analysis),
    autonomy: appState.autonomy
  };
}
function pushUndoSnapshot(snapshot) {
  if (!snapshot) return;
  appState.undoStack = appState.undoStack || [];
  appState.undoStack.push(snapshot);
  if (appState.undoStack.length > 15) appState.undoStack.splice(0, appState.undoStack.length - 15);
  updateUndoButton();
}
function pushFlowUndo(label) {
  pushUndoSnapshot(createFlowSnapshot(label));
}
function lastUndoIndex() {
  for (var i = (appState.undoStack || []).length - 1; i >= 0; i--) {
    if (appState.undoStack[i].scenario === appState.scenario) return i;
  }
  return -1;
}
function updateUndoButton() {
  var button = document.getElementById("undoFlowBtn");
  if (!button) return;
  var index = lastUndoIndex(),
    snapshot = index >= 0 ? appState.undoStack[index] : null;
  button.disabled = !snapshot;
  button.textContent = "撤销";
  button.title = snapshot ? "恢复到「" + snapshot.label + "」之前" : "暂无可撤销的流程编辑";
}
function undoFlowEdit() {
  var index = lastUndoIndex();
  if (index < 0) {
    showToast("暂无可撤销的流程编辑。");
    return;
  }
  var snapshot = appState.undoStack.splice(index, 1)[0],
    scenario = snapshot.scenario;
  appState.analysis = cloneValue(snapshot.analysis);
  appState.autonomy = snapshot.autonomy;
  appState.nodeOverrides[scenario] = cloneValue(snapshot.overrides) || {};
  appState.nodeRuns[scenario] = cloneValue(snapshot.nodeRuns) || {};
  appState.statuses = cloneValue(snapshot.statuses) || {};
  appState.graphs[scenario] = cloneValue(snapshot.graph);
  rebuildGraph(snapshot.graph);
  applyStateToUi();
  saveState();
  updateUndoButton();
  logEvent("info", "UNDO", null, "已撤销流程编辑", snapshot.label);
  showToast("已撤销：" + snapshot.label);
}
function saveNodeOverride(node) {
  if (!appState.nodeOverrides[appState.scenario]) appState.nodeOverrides[appState.scenario] = {};
  appState.nodeOverrides[appState.scenario][node.stableKey || node.code] = {
    label: node.label,
    cat: node.cat,
    status: node.status,
    exec: node.exec,
    input: node.input,
    output: node.output,
    res: node.res.slice(),
    spec: node.spec || "",
    trigger: node.trigger || "",
    origin: node.origin || "ai-generated",
    originRef: node.originRef || "",
    generationReason: node.generationReason || "",
    params: Object.assign({}, ensureNodeParams(node)),
    intervention: node.intervention ? cloneValue(node.intervention) : null,
    agent: JSON.parse(JSON.stringify(node.agent || defaultAgent(node, appState.analysis || {}))),
    x: node.x,
    y: node.y
  };
}
function openNodeEditor(node) {
  var agent = node.agent || (node.agent = defaultAgent(node, appState.analysis || {}));
  editingNodeId = node.id;
  document.getElementById("nodeEditorKicker").textContent = node.code + " · NODE EDITOR";
  document.getElementById("nodeEditorTitle").textContent = "编辑「" + node.label + "」";
  document.getElementById("editNodeLabel").value = node.label;
  document.getElementById("editNodeCategory").value = node.cat;
  document.getElementById("editNodeStatus").value = node.status;
  document.getElementById("editNodeOrigin").value = node.origin || "ai-generated";
  document.getElementById("editNodeOriginReason").value =
    node.origin === "library" ? node.originRef || "" : node.generationReason || "";
  document.getElementById("editNodeExecutor").value = node.exec;
  document.getElementById("editNodeInput").value = node.input;
  document.getElementById("editNodeOutput").value = node.output;
  document.getElementById("editNodeResources").value = node.res.join("\n");
  document.getElementById("editAgentRole").value = agent.role || "";
  document.getElementById("editAgentPurpose").value = agent.purpose || "";
  document.getElementById("editAgentSystemPrompt").value = agent.systemPrompt || "";
  document.getElementById("editAgentInstructions").value = agent.instructions || "";
  document.getElementById("editAgentInputSchema").value = agent.inputSchema || "";
  document.getElementById("editAgentOutputSchema").value = agent.outputSchema || "";
  document.getElementById("editAgentModel").value = agent.model || "gpt-5.2";
  document.getElementById("editAgentTemperature").value =
    agent.temperature == null ? 0.1 : agent.temperature;
  document.getElementById("editAgentMaxContext").value = agent.maxContext || 64000;
  document.getElementById("editAgentTraceLevel").value = agent.traceLevel || "完整";
  document.getElementById("editAgentTools").value = (agent.tools || []).join("\n");
  document.getElementById("editAgentSkills").value = (agent.skills || []).join("\n");
  document.getElementById("editAgentKnowledge").value = (agent.knowledge || []).join("\n");
  document.getElementById("editAgentTimeout").value = agent.timeout || 30;
  document.getElementById("editAgentRetries").value = agent.retries || 0;
  document.getElementById("editAgentApproval").value = agent.approvalPolicy || "风险阈值触发";
  document.getElementById("editAgentStopConditions").value = agent.stopConditions || "";
  fillNodeInterventionForm(node);
  document.getElementById("nodeEditorModal").hidden = false;
}
/** 人工介入配置区：human 节点强制启用，其余节点可自由挂载 / 摘除门禁。 */
function fillNodeInterventionForm(node) {
  var config =
    ensureNodeIntervention(node) || normalizeInterventionConfig(defaultInterventionConfig());
  syncInterventionModeSelects();
  document.getElementById("editInterventionEnabled").checked = !!(
    node.intervention && node.intervention.enabled
  );
  document.getElementById("editInterventionMode").value = config.modeId;
  document.getElementById("editInterventionActor").value = config.actor;
  document.getElementById("editInterventionTrigger").value = config.trigger;
  document.getElementById("editInterventionRisk").value = config.riskThreshold;
  document.getElementById("editInterventionSla").value = config.slaHours;
  document.getElementById("editInterventionTimeout").value = config.timeoutPolicy;
  document.getElementById("editInterventionBlocking").checked = config.blocking;
  document.getElementById("editInterventionActions").value = config.actions.join("\n");
  document.getElementById("editInterventionForm").value = config.form.join("\n");
  document.getElementById("editInterventionChannel").value = config.channel;
  document.getElementById("editInterventionNote").value = config.note || "";
  syncNodeInterventionState();
}
/** human 节点不允许关闭门禁；关闭状态下把配置字段整体置灰。 */
function syncNodeInterventionState() {
  var node = byId[editingNodeId],
    forced = node && document.getElementById("editNodeCategory").value === "human",
    toggle = document.getElementById("editInterventionEnabled"),
    section = document.getElementById("editInterventionSection");
  if (forced) toggle.checked = true;
  toggle.disabled = forced;
  section.classList.toggle("disabled", !toggle.checked);
  section
    .querySelectorAll("input:not(#editInterventionEnabled), select, textarea")
    .forEach(function (field) {
      field.disabled = !toggle.checked;
    });
  document.getElementById("editInterventionForcedHint").hidden = !forced;
}
/** 切换介入方式时，用方式库中的模板重填动作、表单与责任人。 */
function applyInterventionModeTemplate() {
  var mode = findInterventionMode(document.getElementById("editInterventionMode").value);
  document.getElementById("editInterventionActor").value = mode.actor;
  document.getElementById("editInterventionActions").value = mode.actions.join("\n");
  document.getElementById("editInterventionForm").value = mode.form.join("\n");
  document.getElementById("editInterventionChannel").value = mode.channel;
  document.getElementById("editInterventionSla").value = mode.slaHours;
  document.getElementById("editInterventionTimeout").value = mode.timeoutPolicy;
  document.getElementById("editInterventionBlocking").checked = mode.blocking !== false;
}
function readNodeInterventionForm() {
  if (!document.getElementById("editInterventionEnabled").checked) return null;
  var modeId = document.getElementById("editInterventionMode").value;
  return normalizeInterventionConfig({
    enabled: true,
    modeId: modeId,
    modeName: findInterventionMode(modeId).name,
    actor: document.getElementById("editInterventionActor").value.trim(),
    trigger: document.getElementById("editInterventionTrigger").value,
    riskThreshold: Number(document.getElementById("editInterventionRisk").value),
    slaHours: Number(document.getElementById("editInterventionSla").value),
    timeoutPolicy: document.getElementById("editInterventionTimeout").value,
    blocking: document.getElementById("editInterventionBlocking").checked,
    actions: document.getElementById("editInterventionActions").value,
    form: document.getElementById("editInterventionForm").value,
    channel: document.getElementById("editInterventionChannel").value.trim(),
    note: document.getElementById("editInterventionNote").value.trim()
  });
}
function closeNodeEditor() {
  document.getElementById("nodeEditorModal").hidden = true;
  editingNodeId = null;
}
function saveNodeEditor() {
  var node = byId[editingNodeId];
  if (!node) return;
  var label = document.getElementById("editNodeLabel").value.trim();
  if (!label) {
    showToast("节点名称不能为空。");
    return;
  }
  pushFlowUndo("编辑 " + node.code + " " + node.label);
  node.label = label;
  node.cat = document.getElementById("editNodeCategory").value;
  node.status = document.getElementById("editNodeStatus").value;
  node.origin = document.getElementById("editNodeOrigin").value;
  var originReason = document.getElementById("editNodeOriginReason").value.trim();
  node.intervention = readNodeInterventionForm();
  if (node.cat === "human" && !node.intervention)
    node.intervention = normalizeInterventionConfig(defaultInterventionConfig());
  node.originRef =
    node.origin === "library"
      ? originReason || "流程模组库"
      : node.origin === "human"
        ? originReason || (node.intervention ? node.intervention.modeName : "人工介入")
        : "AI-COMPOSED";
  node.generationReason =
    node.origin === "ai-generated"
      ? originReason || "AI 依据任务画像动态生成"
      : node.origin === "human"
        ? "人工介入门禁 · " + node.originRef
        : "复用流程模组库「" + (originReason || "未命名模组") + "」";
  node.exec = document.getElementById("editNodeExecutor").value.trim();
  node.input = document.getElementById("editNodeInput").value.trim();
  node.output = document.getElementById("editNodeOutput").value.trim();
  node.res = document
    .getElementById("editNodeResources")
    .value.split(/\r?\n/)
    .map(function (r) {
      return r.trim();
    })
    .filter(Boolean);
  function lines(id) {
    return document
      .getElementById(id)
      .value.split(/\r?\n/)
      .map(function (v) {
        return v.trim();
      })
      .filter(Boolean);
  }
  node.agent = {
    role: document.getElementById("editAgentRole").value.trim(),
    purpose: document.getElementById("editAgentPurpose").value.trim(),
    systemPrompt: document.getElementById("editAgentSystemPrompt").value.trim(),
    instructions: document.getElementById("editAgentInstructions").value.trim(),
    inputSchema: document.getElementById("editAgentInputSchema").value.trim(),
    outputSchema: document.getElementById("editAgentOutputSchema").value.trim(),
    model: document.getElementById("editAgentModel").value,
    temperature: Number(document.getElementById("editAgentTemperature").value),
    maxContext: Number(document.getElementById("editAgentMaxContext").value),
    traceLevel: document.getElementById("editAgentTraceLevel").value,
    tools: lines("editAgentTools"),
    skills: lines("editAgentSkills"),
    knowledge: lines("editAgentKnowledge"),
    timeout: Number(document.getElementById("editAgentTimeout").value),
    retries: Number(document.getElementById("editAgentRetries").value),
    approvalPolicy: document.getElementById("editAgentApproval").value,
    stopConditions: document.getElementById("editAgentStopConditions").value.trim()
  };
  appState.statuses[node.id] = node.status;
  saveNodeOverride(node);
  saveState();
  refreshNode(node);
  renderDetail(node);
  updateProgress();
  logEvent(
    "success",
    "EDITOR",
    node.id,
    "流程 Agent 全量配置已更新",
    node.code +
      " · " +
      node.label +
      " · " +
      node.agent.model +
      (node.intervention ? " · 人工介入：" + interventionSummaryText(node) : " · 无人工门禁")
  );
  closeNodeEditor();
  showToast(node.code + " Agent 已保存");
}
function initFlowEditor() {
  var editBtn = document.getElementById("editModeBtn");
  editBtn.addEventListener("click", function () {
    editMode = !editMode;
    canvas.classList.toggle("edit-mode", editMode);
    editBtn.classList.toggle("active", editMode);
    editBtn.textContent = editMode ? "退出编辑" : "编辑布局";
    logEvent(
      "info",
      "EDITOR",
      null,
      editMode ? "进入画布编辑模式" : "退出画布编辑模式",
      appState.scenario
    );
  });
  document.getElementById("undoFlowBtn").addEventListener("click", undoFlowEdit);
  updateUndoButton();
  document.getElementById("saveFlowVersionBtn").addEventListener("click", function () {
    var done = NODES.filter(function (n) {
      return n.status === "done";
    }).length;
    var version = {
      id: "FV-" + Date.now(),
      scenario: appState.scenario,
      createdAt: new Date().toISOString(),
      label:
        (SCENARIOS[appState.scenario] || SCENARIOS.general).name +
        " · " +
        NODES.length +
        " 节点 · 完成 " +
        done,
      nodes: NODES.map(function (n) {
        return JSON.parse(JSON.stringify(n));
      }),
      edges: EDGES.map(function (e) {
        return e.slice();
      }),
      analysis: cloneValue(appState.analysis)
    };
    appState.flowVersions.push(version);
    if (appState.flowVersions.length > 20) appState.flowVersions.shift();
    saveState();
    logEvent(
      "success",
      "VERSION",
      null,
      "流程版本已保存",
      version.id + " · " + NODES.length + " nodes"
    );
    showToast("已保存流程版本 " + version.id);
  });
  canvas.addEventListener("pointerdown", function (e) {
    if (!editMode) return;
    var el = e.target.closest(".node");
    if (!el || e.target.closest(".node-delete")) return;
    e.preventDefault();
    var node = byId[el.dataset.id],
      dragSnapshot = createFlowSnapshot("移动 " + node.code + " " + node.label),
      startX = e.clientX,
      startY = e.clientY,
      baseX = node.x,
      baseY = node.y,
      moved = false;
    el.classList.add("dragging");
    function move(ev) {
      var dx = (ev.clientX - startX) / canvasScale,
        dy = (ev.clientY - startY) / canvasScale;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      node.x = Math.max(16, Math.min(1360 - nodeWidth(node) - 16, baseX + dx));
      node.y = Math.max(72, Math.min(620 - nodeHeight(node) - 18, baseY + dy));
      el.style.left = node.x + "px";
      el.style.top = node.y + "px";
      redrawEdges();
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      el.classList.remove("dragging");
      dragMoved = moved;
      if (moved) {
        pushUndoSnapshot(dragSnapshot);
        saveNodeOverride(node);
        saveState();
        renderProfessionalLanes();
        redrawEdges();
        logEvent(
          "info",
          "EDITOR",
          node.id,
          "节点位置已调整",
          "x=" + Math.round(node.x) + ", y=" + Math.round(node.y)
        );
      }
      setTimeout(function () {
        dragMoved = false;
      }, 0);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  });
  document.getElementById("closeNodeEditor").addEventListener("click", closeNodeEditor);
  document.getElementById("cancelNodeEditor").addEventListener("click", closeNodeEditor);
  document.getElementById("saveNodeEditor").addEventListener("click", saveNodeEditor);
  document
    .getElementById("editInterventionEnabled")
    .addEventListener("change", syncNodeInterventionState);
  document.getElementById("editNodeCategory").addEventListener("change", syncNodeInterventionState);
  document
    .getElementById("editInterventionMode")
    .addEventListener("change", applyInterventionModeTemplate);
  document
    .getElementById("editInterventionLibraryBtn")
    .addEventListener("click", openInterventionLibrary);
  document.getElementById("nodeEditorModal").addEventListener("click", function (e) {
    if (e.target === this) closeNodeEditor();
  });
}

/* ---- adjustable orchestration rule ---- */
var ruleFieldMap = {
  name: "ruleName",
  version: "ruleVersion",
  complexityBase: "ruleComplexityBase",
  riskBase: "ruleRiskBase",
  topic3Threshold: "ruleTopic3Threshold",
  topic4Threshold: "ruleTopic4Threshold",
  autonomyBase: "ruleAutonomyBase",
  openEndedBonus: "ruleOpenEndedBonus",
  scriptMax: "ruleScriptMax",
  explorationMin: "ruleExplorationMin",
  highRiskPenalty: "ruleHighRiskPenalty",
  sopPenalty: "ruleSopPenalty",
  crossDomainBonus: "ruleCrossDomainBonus",
  attachmentPenalty: "ruleAttachmentPenalty",
  consultRisk: "ruleConsultRisk",
  consultTopics: "ruleConsultTopics",
  humanGateRisk: "ruleHumanGateRisk",
  humanGateSla: "ruleHumanGateSla",
  defaultInterventionMode: "ruleDefaultInterventionMode",
  humanGateTimeout: "ruleHumanGateTimeout",
  notes: "ruleNotes"
};
function fillRuleForm(rule) {
  rule = normalizeOrchestrationRule(rule);
  syncInterventionModeSelects();
  Object.keys(ruleFieldMap).forEach(function (key) {
    document.getElementById(ruleFieldMap[key]).value = rule[key];
  });
  document.getElementById("rulePreserveEdits").checked = rule.preserveEdits;
  document.getElementById("ruleHumanGateBeforeDelivery").checked = rule.humanGateBeforeDelivery;
}
function openRuleEditor() {
  fillRuleForm(getOrchestrationRule());
  document.getElementById("ruleEditorModal").hidden = false;
  setTimeout(function () {
    document.getElementById("ruleName").focus();
  }, 0);
}
function closeRuleEditor() {
  document.getElementById("ruleEditorModal").hidden = true;
}
function readRuleForm() {
  var draft = {};
  Object.keys(ruleFieldMap).forEach(function (key) {
    var el = document.getElementById(ruleFieldMap[key]);
    draft[key] = el.type === "number" ? Number(el.value) : el.value.trim();
  });
  draft.preserveEdits = document.getElementById("rulePreserveEdits").checked;
  draft.humanGateBeforeDelivery = document.getElementById("ruleHumanGateBeforeDelivery").checked;
  return normalizeOrchestrationRule(draft);
}
function validateRule(rule) {
  if (!rule.name) return "请填写规则名称。";
  if (rule.topic3Threshold >= rule.topic4Threshold)
    return "4 条专业线阈值必须高于 3 条专业线阈值。";
  if (rule.scriptMax >= rule.explorationMin) return "自主探索起点必须高于脚本主导上限。";
  if (rule.consultTopics < 2 || rule.consultTopics > 4) return "会诊专业议题数应在 2–4 之间。";
  if (rule.humanGateSla <= 0) return "人工介入时限必须大于 0 小时。";
  var bounded = [
    "complexityBase",
    "riskBase",
    "topic3Threshold",
    "topic4Threshold",
    "autonomyBase",
    "scriptMax",
    "explorationMin",
    "consultRisk",
    "humanGateRisk"
  ];
  if (
    bounded.some(function (key) {
      return rule[key] < 0 || rule[key] > 100;
    })
  )
    return "评分与阈值必须在 0–100 之间。";
  return "";
}
function saveRuleEditor() {
  var rule = readRuleForm(),
    error = validateRule(rule);
  if (error) {
    showToast(error);
    return;
  }
  appState.orchestrationRule = rule;
  saveState();
  closeRuleEditor();
  logEvent(
    "success",
    "RULESET",
    null,
    "编排规则已更新",
    rule.version +
      " · 脚本≤" +
      rule.scriptMax +
      " · 探索≥" +
      rule.explorationMin +
      " · 会诊风险≥" +
      rule.consultRisk +
      " · 人工介入风险≥" +
      rule.humanGateRisk +
      " · 默认方式 " +
      findInterventionMode(rule.defaultInterventionMode).name +
      (rule.humanGateBeforeDelivery ? " · 交付前强制签发" : " · 交付前不强制签发")
  );
  runOrchestration(document.getElementById("taskInput").value, false);
}
function initRuleEditor() {
  var modal = document.getElementById("ruleEditorModal");
  document.getElementById("openRuleEditorBtn").addEventListener("click", openRuleEditor);
  document.getElementById("closeRuleEditor").addEventListener("click", closeRuleEditor);
  document.getElementById("cancelRuleEditor").addEventListener("click", closeRuleEditor);
  document.getElementById("resetRuleEditor").addEventListener("click", function () {
    fillRuleForm(cloneDefaultRule());
    showToast("已载入默认规则，点击“保存并应用规则”后生效。");
  });
  document.getElementById("saveRuleEditor").addEventListener("click", saveRuleEditor);
  document
    .getElementById("ruleInterventionLibraryBtn")
    .addEventListener("click", openInterventionLibrary);
  modal.addEventListener("click", function (e) {
    if (e.target === modal) closeRuleEditor();
  });
}
