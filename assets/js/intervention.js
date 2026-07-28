"use strict";

/**
 * intervention.js —— 人工介入（HUMAN-IN-THE-LOOP）。
 *
 * 三层能力：
 *   1. 介入方式库：内置 6 种方式可改，可自定义新增（appState.interventionModes）。
 *   2. 节点级介入配置：任一节点都能挂人工门禁；cat="human" 的节点本身即介入节点。
 *   3. 运行期处理：模拟运行遇到生效的门禁会暂停，由人工在处理台作出动作并留痕。
 */

/* ---- 介入方式库 ---- */

function interventionModeList() {
  if (typeof appState === "undefined") return cloneValue(DEFAULT_INTERVENTION_MODES);
  if (!Array.isArray(appState.interventionModes) || !appState.interventionModes.length)
    appState.interventionModes = cloneValue(DEFAULT_INTERVENTION_MODES);
  // 版本升级后补齐新增的内置方式，用户已有的修改不覆盖
  DEFAULT_INTERVENTION_MODES.forEach(function (preset) {
    if (
      !appState.interventionModes.some(function (mode) {
        return mode.id === preset.id;
      })
    )
      appState.interventionModes.push(cloneValue(preset));
  });
  return appState.interventionModes;
}
function normalizeInterventionMode(draft) {
  var mode = Object.assign({}, draft || {});
  mode.id = String(mode.id || "custom-" + Date.now().toString(36));
  mode.name = String(mode.name || "未命名介入方式").trim();
  mode.summary = String(mode.summary || "").trim();
  mode.actor = String(mode.actor || "项目负责人").trim();
  mode.channel = String(mode.channel || "工作台待办").trim();
  mode.evidence = String(mode.evidence || "处理人、时间与意见写入审计日志").trim();
  mode.actions = compactUnique(moduleLines(mode.actions));
  if (!mode.actions.length) mode.actions = ["通过并放行", "退回上一节点"];
  mode.form = compactUnique(moduleLines(mode.form));
  var sla = Number(mode.slaHours);
  mode.slaHours = Number.isFinite(sla) && sla > 0 ? sla : 4;
  mode.timeoutPolicy = INTERVENTION_TIMEOUTS[mode.timeoutPolicy] ? mode.timeoutPolicy : "block";
  mode.blocking = mode.blocking !== false;
  mode.builtin = !!mode.builtin;
  return mode;
}
function findInterventionMode(id) {
  var list = interventionModeList();
  return (
    list.find(function (mode) {
      return mode.id === id;
    }) ||
    list.find(function (mode) {
      return mode.id === "approve";
    }) ||
    list[0]
  );
}
function saveInterventionMode(draft) {
  var mode = normalizeInterventionMode(draft),
    list = interventionModeList(),
    index = list.findIndex(function (item) {
      return item.id === mode.id;
    });
  if (index >= 0) {
    mode.builtin = list[index].builtin;
    list[index] = mode;
  } else list.push(mode);
  saveState();
  logEvent(
    "success",
    "INTERVENTION",
    null,
    index >= 0 ? "人工介入方式已更新" : "人工介入方式已新增",
    mode.name + " · " + mode.actions.join(" / ")
  );
  return mode;
}
function deleteInterventionMode(id) {
  var list = interventionModeList(),
    index = list.findIndex(function (item) {
      return item.id === id;
    });
  if (index < 0) return false;
  if (list[index].builtin) {
    showToast("内置介入方式不可删除，可直接修改其内容。");
    return false;
  }
  var used = NODES.filter(function (node) {
    return node.intervention && node.intervention.modeId === id;
  });
  if (used.length) {
    showToast(
      "该方式仍被 " +
        used
          .map(function (node) {
            return node.code;
          })
          .join("、") +
        " 使用，请先改用其他方式。"
    );
    return false;
  }
  var removed = list.splice(index, 1)[0];
  saveState();
  logEvent("warn", "INTERVENTION", null, "人工介入方式已删除", removed.name);
  return true;
}

/* ---- 节点级介入配置 ---- */

/** 由动作名推断处理效果：退回类阻断链路，升级类转人工升级，其余放行。 */
function interventionActionEffect(action) {
  var text = String(action || "");
  if (/退回|驳回|终止|重做|拒绝|不通过/.test(text)) return "reject";
  if (/升级|会诊|上报|转交/.test(text)) return "escalate";
  return "pass";
}
function defaultInterventionConfig(modeId, overrides) {
  var rule = typeof getOrchestrationRule === "function" ? getOrchestrationRule() : null,
    mode = findInterventionMode(modeId || (rule && rule.defaultInterventionMode) || "approve");
  return Object.assign(
    {
      enabled: true,
      modeId: mode.id,
      modeName: mode.name,
      actor: mode.actor,
      trigger: "always",
      riskThreshold: rule ? rule.humanGateRisk : 70,
      slaHours: rule && rule.humanGateSla ? rule.humanGateSla : mode.slaHours,
      timeoutPolicy: (rule && rule.humanGateTimeout) || mode.timeoutPolicy,
      blocking: mode.blocking,
      actions: mode.actions.slice(),
      form: mode.form.slice(),
      channel: mode.channel,
      note: ""
    },
    overrides || {}
  );
}
function normalizeInterventionConfig(config) {
  var next = Object.assign({}, config || {});
  next.enabled = next.enabled !== false;
  next.modeId = String(next.modeId || "approve");
  next.modeName = String(next.modeName || findInterventionMode(next.modeId).name);
  next.actor = String(next.actor || "项目负责人").trim();
  next.trigger = INTERVENTION_TRIGGERS[next.trigger] ? next.trigger : "always";
  var threshold = Number(next.riskThreshold);
  next.riskThreshold = Number.isFinite(threshold) ? clampScore(threshold) : 70;
  var sla = Number(next.slaHours);
  next.slaHours = Number.isFinite(sla) && sla > 0 ? sla : 4;
  next.timeoutPolicy = INTERVENTION_TIMEOUTS[next.timeoutPolicy] ? next.timeoutPolicy : "block";
  next.blocking = next.blocking !== false;
  next.actions = compactUnique(moduleLines(next.actions));
  if (!next.actions.length) next.actions = ["通过并放行", "退回上一节点"];
  next.form = compactUnique(moduleLines(next.form));
  next.channel = String(next.channel || "工作台待办").trim();
  next.note = String(next.note || "");
  return next;
}
/** human 节点必然带介入配置；其余节点仅在人工挂了门禁时返回配置。 */
function ensureNodeIntervention(node) {
  if (!node) return null;
  if (node.intervention) {
    node.intervention = normalizeInterventionConfig(node.intervention);
    return node.intervention;
  }
  if (node.cat !== "human") return null;
  node.intervention = normalizeInterventionConfig(defaultInterventionConfig());
  return node.intervention;
}
/** 门禁本次是否真正生效：始终介入恒生效，风险触发按当前任务风险分比较。 */
function interventionActive(node) {
  var config = ensureNodeIntervention(node);
  if (!config || !config.enabled) return false;
  if (config.trigger === "manual") return false;
  if (config.trigger === "risk") {
    var risk =
      typeof appState !== "undefined" && appState.analysis ? appState.analysis.riskScore : 0;
    return Number(risk || 0) >= config.riskThreshold;
  }
  return true;
}
function interventionSummaryText(node) {
  var config = ensureNodeIntervention(node);
  if (!config) return "";
  return (
    config.modeName +
    " · " +
    config.actor +
    " · " +
    INTERVENTION_TRIGGERS[config.trigger] +
    (config.trigger === "risk" ? "（风险 ≥ " + config.riskThreshold + "）" : "") +
    " · 时限 " +
    config.slaHours +
    "h · " +
    INTERVENTION_TIMEOUTS[config.timeoutPolicy]
  );
}

/* ---- 处理记录 ---- */

function interventionRecords(node) {
  if (typeof appState === "undefined" || !node) return [];
  var bucket = appState.interventions || (appState.interventions = {}),
    scenario = bucket[appState.scenario] || (bucket[appState.scenario] = {});
  return scenario[node.stableKey || node.code] || [];
}
function recordIntervention(node, entry) {
  var bucket = appState.interventions || (appState.interventions = {}),
    scenario = bucket[appState.scenario] || (bucket[appState.scenario] = {}),
    key = node.stableKey || node.code,
    list = scenario[key] || (scenario[key] = []);
  list.push(entry);
  if (list.length > 30) list.splice(0, list.length - 30);
  saveState();
}

/* ---- 在链路中插入人工介入节点 ---- */

function nextInterventionCode() {
  var used = NODES.map(function (node) {
    return node.code;
  });
  for (var i = 1; i < 100; i++) {
    var code = "N-H" + i;
    if (used.indexOf(code) < 0) return code;
  }
  return "N-H" + Date.now().toString(36);
}
/**
 * 找一个不与现有节点重叠、且离理想位置最近的画布位置。
 * 同尺寸矩形相交的条件是横纵间距同时小于节点宽 / 高（这里各留 8px 视觉间隙）。
 */
function freeCanvasSlot(x, y) {
  var maxX = 1360 - W - 16,
    maxY = 620 - H - 18,
    ideal = { x: Math.max(16, Math.min(maxX, x)), y: Math.max(76, Math.min(maxY, y)) };
  function occupied(px, py) {
    return NODES.some(function (node) {
      return !node.subflow && Math.abs(node.x - px) < W + 8 && Math.abs(node.y - py) < H + 8;
    });
  }
  if (!occupied(ideal.x, ideal.y)) return ideal;
  var best = null,
    bestDistance = Infinity;
  for (var px = 16; px <= maxX; px += 40) {
    for (var py = 92; py <= maxY; py += 40) {
      if (occupied(px, py)) continue;
      var distance = Math.pow(px - ideal.x, 2) + Math.pow(py - ideal.y, 2);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x: px, y: py };
      }
    }
  }
  // 画布已排满时退回理想位置，由人工在「编辑布局」中拖开
  return best || ideal;
}
/**
 * 在 afterId 节点之后插入人工介入节点：原有下游连线改由介入节点转发，
 * 未指定下游时直接挂在末端。返回新节点。
 */
function insertInterventionNode(afterId, options) {
  var source = byId[afterId];
  if (!source) {
    showToast("请先在画布上选择一个节点，再插入人工介入。");
    return null;
  }
  options = options || {};
  var config = normalizeInterventionConfig(
      defaultInterventionConfig(options.modeId, options.config)
    ),
    mode = findInterventionMode(config.modeId),
    downstream = EDGES.filter(function (edge) {
      return edge[0] === source.id && byId[edge[1]] && !byId[edge[1]].subflow;
    }),
    target = downstream.length ? byId[downstream[0][1]] : null,
    slot = freeCanvasSlot(
      target ? Math.round((source.x + target.x) / 2) : source.x + 236,
      target ? Math.round((source.y + target.y) / 2) : source.y
    ),
    code = nextInterventionCode(),
    ids = NODES.map(function (node) {
      return Number(String(node.id).replace(/\D/g, "")) || 0;
    }),
    node = {
      id: "n" + (Math.max.apply(null, ids.concat([0])) + 1),
      code: code,
      stableKey: "human:" + code + ":" + config.modeId,
      label: options.label || config.modeName + "门禁",
      cat: "human",
      x: slot.x,
      y: slot.y,
      status: "todo",
      exec: config.actor,
      input: source.output || "上游节点产出",
      output: config.modeName + "结论 · 处理意见 · 责任人留痕",
      res: ["人工介入方式「" + config.modeName + "」", config.channel],
      spec: "人工门禁",
      origin: "human",
      originRef: config.modeName,
      generationReason: "人工在链路中插入的介入门禁：" + (mode.summary || config.modeName),
      subflow: false,
      parentId: "",
      professionalLine: false,
      intervention: config
    };
  node.agent = defaultAgent(node, appState.analysis || {});
  pushFlowUndo("插入人工介入 " + code);
  var nextNodes = NODES.map(function (item) {
      return cloneValue(item);
    }).concat([cloneValue(node)]),
    nextEdges = EDGES.filter(function (edge) {
      return !(edge[0] === source.id && byId[edge[1]] && !byId[edge[1]].subflow);
    }).map(function (edge) {
      return edge.slice();
    });
  nextEdges.push([source.id, node.id, "r", "l"]);
  downstream.forEach(function (edge) {
    nextEdges.push([node.id, edge[1], "r", "l"]);
  });
  var graph = {
    nodes: nextNodes,
    edges: nextEdges,
    analysis: appState.analysis,
    createdAt: new Date().toISOString(),
    manuallyEdited: true
  };
  appState.graphs[appState.scenario] = cloneValue(graph);
  rebuildGraph(graph);
  appState.statuses = {};
  NODES.forEach(function (item) {
    appState.statuses[item.id] = item.status;
  });
  var inserted = byId[node.id];
  if (inserted) saveNodeOverride(inserted);
  saveState();
  applyStateToUi();
  logEvent(
    "success",
    "INTERVENTION",
    node.id,
    "人工介入节点已插入链路",
    code + " · " + config.modeName + " · 置于 " + source.code + " 之后"
  );
  showToast("已在「" + source.label + "」之后插入" + config.modeName + "门禁。");
  return inserted;
}

/* ---- 介入方式库弹窗 ---- */

var editingInterventionModeId = null;

function interventionModeFormFill(mode) {
  editingInterventionModeId = mode ? mode.id : null;
  var blank = {
    name: "",
    summary: "",
    actor: "项目负责人",
    actions: ["通过并放行", "退回上一节点"],
    form: ["处理意见"],
    channel: "工作台待办",
    slaHours: 4,
    timeoutPolicy: "block",
    blocking: true,
    evidence: "处理人、时间与意见写入审计日志"
  };
  var data = mode || blank;
  document.getElementById("interventionModeName").value = data.name || "";
  document.getElementById("interventionModeSummary").value = data.summary || "";
  document.getElementById("interventionModeActor").value = data.actor || "";
  document.getElementById("interventionModeActions").value = (data.actions || []).join("\n");
  document.getElementById("interventionModeForm").value = (data.form || []).join("\n");
  document.getElementById("interventionModeChannel").value = data.channel || "";
  document.getElementById("interventionModeSla").value = data.slaHours || 4;
  document.getElementById("interventionModeTimeout").value = data.timeoutPolicy || "block";
  document.getElementById("interventionModeBlocking").checked = data.blocking !== false;
  document.getElementById("interventionModeEvidence").value = data.evidence || "";
  document.getElementById("interventionModeFormTitle").textContent = mode
    ? "编辑「" + mode.name + "」"
    : "新增自定义介入方式";
  document.getElementById("resetInterventionMode").textContent = mode ? "新建一个" : "清空";
}
function renderInterventionModeLibrary() {
  var list = document.getElementById("interventionModeList");
  if (!list) return;
  list.innerHTML = interventionModeList()
    .map(function (mode) {
      return (
        '<article class="intervention-mode-card' +
        (mode.id === editingInterventionModeId ? " active" : "") +
        '" data-intervention-mode="' +
        escapeHtml(mode.id) +
        '"><div class="im-head"><b>' +
        escapeHtml(mode.name) +
        "</b><span>" +
        (mode.builtin ? "内置" : "自定义") +
        '</span></div><p class="im-summary">' +
        escapeHtml(mode.summary || "（未填写说明）") +
        '</p><div class="im-meta"><span>责任人：' +
        escapeHtml(mode.actor) +
        "</span><span>时限 " +
        mode.slaHours +
        "h</span><span>" +
        escapeHtml(INTERVENTION_TIMEOUTS[mode.timeoutPolicy]) +
        "</span><span>" +
        (mode.blocking ? "阻断链路" : "并行不阻断") +
        '</span></div><div class="im-actions">' +
        mode.actions
          .map(function (action) {
            return (
              '<span class="im-action ' +
              interventionActionEffect(action) +
              '">' +
              escapeHtml(action) +
              "</span>"
            );
          })
          .join("") +
        '</div><div class="im-foot"><button class="tool-btn" type="button" data-edit-mode="' +
        escapeHtml(mode.id) +
        '">编辑</button>' +
        (mode.builtin
          ? ""
          : '<button class="tool-btn danger" type="button" data-delete-mode="' +
            escapeHtml(mode.id) +
            '">删除</button>') +
        "</div></article>"
      );
    })
    .join("");
  list.querySelectorAll("[data-edit-mode]").forEach(function (button) {
    button.addEventListener("click", function () {
      interventionModeFormFill(findInterventionMode(button.dataset.editMode));
      renderInterventionModeLibrary();
    });
  });
  list.querySelectorAll("[data-delete-mode]").forEach(function (button) {
    button.addEventListener("click", function () {
      if (deleteInterventionMode(button.dataset.deleteMode)) {
        if (editingInterventionModeId === button.dataset.deleteMode) interventionModeFormFill(null);
        renderInterventionModeLibrary();
        showToast("介入方式已删除。");
      }
    });
  });
}
function openInterventionLibrary() {
  interventionModeFormFill(null);
  renderInterventionModeLibrary();
  var modal = document.getElementById("interventionLibraryModal");
  // 从节点编辑器 / 插入弹窗 / 规则编辑器打开时需要叠在上层
  modal.classList.toggle(
    "stacked",
    Array.from(document.querySelectorAll(".modal-backdrop")).some(function (item) {
      return item !== modal && !item.hidden;
    })
  );
  modal.hidden = false;
}
function closeInterventionLibrary() {
  var modal = document.getElementById("interventionLibraryModal");
  modal.hidden = true;
  modal.classList.remove("stacked");
  editingInterventionModeId = null;
  syncInterventionModeSelects();
}
function readInterventionModeForm() {
  return normalizeInterventionMode({
    id: editingInterventionModeId || undefined,
    name: document.getElementById("interventionModeName").value.trim(),
    summary: document.getElementById("interventionModeSummary").value.trim(),
    actor: document.getElementById("interventionModeActor").value.trim(),
    actions: document.getElementById("interventionModeActions").value,
    form: document.getElementById("interventionModeForm").value,
    channel: document.getElementById("interventionModeChannel").value.trim(),
    slaHours: Number(document.getElementById("interventionModeSla").value),
    timeoutPolicy: document.getElementById("interventionModeTimeout").value,
    blocking: document.getElementById("interventionModeBlocking").checked,
    evidence: document.getElementById("interventionModeEvidence").value.trim()
  });
}
/** 把介入方式库的最新内容同步到所有 <select data-intervention-mode-select>。 */
function syncInterventionModeSelects() {
  var modes = interventionModeList();
  document.querySelectorAll("[data-intervention-mode-select]").forEach(function (select) {
    var keep = select.value;
    select.innerHTML = modes
      .map(function (mode) {
        return '<option value="' + escapeHtml(mode.id) + '">' + escapeHtml(mode.name) + "</option>";
      })
      .join("");
    if (
      modes.some(function (mode) {
        return mode.id === keep;
      })
    )
      select.value = keep;
  });
}

/* ---- 插入节点弹窗 ---- */

function openInterventionInsert(nodeId) {
  var select = document.getElementById("interventionInsertAfter");
  select.innerHTML = NODES.filter(function (node) {
    return !node.subflow;
  })
    .map(function (node) {
      return (
        '<option value="' +
        escapeHtml(node.id) +
        '">' +
        escapeHtml(node.code + " " + node.label) +
        "</option>"
      );
    })
    .join("");
  var preferred = nodeId || current || (NODES[0] && NODES[0].id);
  if (
    preferred &&
    Array.from(select.options).some(function (option) {
      return option.value === preferred;
    })
  )
    select.value = preferred;
  syncInterventionModeSelects();
  var rule = getOrchestrationRule(),
    mode = findInterventionMode(rule.defaultInterventionMode);
  document.getElementById("interventionInsertMode").value = mode.id;
  applyInterventionInsertMode();
  document.getElementById("interventionInsertModal").hidden = false;
}
function applyInterventionInsertMode() {
  var mode = findInterventionMode(document.getElementById("interventionInsertMode").value),
    rule = getOrchestrationRule();
  document.getElementById("interventionInsertLabel").value = mode.name + "门禁";
  document.getElementById("interventionInsertActor").value = mode.actor;
  document.getElementById("interventionInsertSla").value = rule.humanGateSla || mode.slaHours;
  document.getElementById("interventionInsertTimeout").value =
    rule.humanGateTimeout || mode.timeoutPolicy;
  document.getElementById("interventionInsertHint").textContent = mode.summary;
}
function closeInterventionInsert() {
  document.getElementById("interventionInsertModal").hidden = true;
}
function confirmInterventionInsert() {
  var afterId = document.getElementById("interventionInsertAfter").value,
    modeId = document.getElementById("interventionInsertMode").value,
    node = insertInterventionNode(afterId, {
      modeId: modeId,
      label: document.getElementById("interventionInsertLabel").value.trim(),
      config: {
        actor: document.getElementById("interventionInsertActor").value.trim(),
        trigger: document.getElementById("interventionInsertTrigger").value,
        riskThreshold: Number(document.getElementById("interventionInsertRisk").value),
        slaHours: Number(document.getElementById("interventionInsertSla").value),
        timeoutPolicy: document.getElementById("interventionInsertTimeout").value
      }
    });
  if (!node) return;
  closeInterventionInsert();
  select(node.id);
}

/* ---- 人工介入处理台 ---- */

var pendingIntervention = null;

function openInterventionAction(node, onResolved) {
  var config = ensureNodeIntervention(node);
  if (!config) {
    showToast("该节点未配置人工介入。可在「编辑节点 · 人工介入」中添加门禁。");
    return;
  }
  var mode = findInterventionMode(config.modeId),
    records = interventionRecords(node);
  pendingIntervention = { nodeId: node.id, onResolved: onResolved || null };
  document.getElementById("interventionActionKicker").textContent =
    node.code + " · HUMAN INTERVENTION";
  document.getElementById("interventionActionTitle").textContent = "人工介入：" + node.label;
  document.getElementById("interventionActionBody").innerHTML =
    '<div class="intervention-brief"><div class="ib-row"><span>介入方式</span><b>' +
    escapeHtml(config.modeName) +
    '</b></div><div class="ib-row"><span>责任人</span><b>' +
    escapeHtml(config.actor) +
    '</b></div><div class="ib-row"><span>触发</span><b>' +
    escapeHtml(INTERVENTION_TRIGGERS[config.trigger]) +
    (config.trigger === "risk" ? "（风险 ≥ " + config.riskThreshold + "）" : "") +
    '</b></div><div class="ib-row"><span>时限 / 超时</span><b>' +
    config.slaHours +
    "h · " +
    escapeHtml(INTERVENTION_TIMEOUTS[config.timeoutPolicy]) +
    '</b></div><div class="ib-row"><span>通知渠道</span><b>' +
    escapeHtml(config.channel) +
    "</b></div></div>" +
    (mode.summary ? '<p class="intervention-note">' + escapeHtml(mode.summary) + "</p>" : "") +
    '<div class="intervention-context"><b>待处理产出</b><p>' +
    escapeHtml(node.input || "（无上游说明）") +
    " → " +
    escapeHtml(node.output || "（无产出说明）") +
    "</p></div>" +
    '<div class="intervention-form">' +
    config.form
      .map(function (label, index) {
        return (
          '<div class="form-field full"><label for="interventionField' +
          index +
          '">' +
          escapeHtml(label) +
          '</label><textarea id="interventionField' +
          index +
          '" data-intervention-field="' +
          escapeHtml(label) +
          '"></textarea></div>'
        );
      })
      .join("") +
    '<div class="form-field full"><label for="interventionOpinion">处理意见（写入审计日志）</label><textarea id="interventionOpinion"></textarea></div></div>' +
    '<div class="intervention-actions">' +
    config.actions
      .map(function (action) {
        var effect = interventionActionEffect(action);
        return (
          '<button class="btn ' +
          (effect === "pass" ? "primary" : "") +
          '" type="button" data-intervention-action="' +
          escapeHtml(action) +
          '" data-effect="' +
          effect +
          '">' +
          escapeHtml(action) +
          '<span class="effect-tag ' +
          effect +
          '">' +
          escapeHtml(INTERVENTION_EFFECTS[effect].label) +
          "</span></button>"
        );
      })
      .join("") +
    "</div>" +
    (records.length
      ? '<div class="intervention-records"><b>历史处理记录</b>' +
        records
          .slice()
          .reverse()
          .map(function (item) {
            return (
              '<div class="ir-row"><span class="ir-time">' +
              escapeHtml(new Date(item.at).toLocaleString("zh-CN", { hour12: false })) +
              '</span><span class="im-action ' +
              item.effect +
              '">' +
              escapeHtml(item.action) +
              '</span><span class="ir-actor">' +
              escapeHtml(item.actor) +
              "</span><span>" +
              escapeHtml(item.opinion || "—") +
              "</span></div>"
            );
          })
          .join("") +
        "</div>"
      : "");
  document
    .getElementById("interventionActionBody")
    .querySelectorAll("[data-intervention-action]")
    .forEach(function (button) {
      button.addEventListener("click", function () {
        resolveIntervention(button.dataset.interventionAction, button.dataset.effect);
      });
    });
  document.getElementById("interventionActionModal").hidden = false;
}
function closeInterventionAction() {
  document.getElementById("interventionActionModal").hidden = true;
  var pending = pendingIntervention;
  pendingIntervention = null;
  // 运行中被关闭视为「挂起等待人工」，链路不再自动继续
  if (pending && pending.onResolved) pending.onResolved({ effect: "hold" });
}
function collectInterventionForm() {
  var values = {};
  document
    .getElementById("interventionActionBody")
    .querySelectorAll("[data-intervention-field]")
    .forEach(function (field) {
      values[field.dataset.interventionField] = field.value.trim();
    });
  return values;
}
function applyInterventionOutcome(node, entry) {
  recordIntervention(node, entry);
  if (entry.effect === "pass") {
    node.status = "done";
    appState.statuses[node.id] = "done";
  } else {
    node.status = "active";
    appState.statuses[node.id] = "active";
    if (entry.effect === "reject")
      EDGES.filter(function (edge) {
        return edge[1] === node.id;
      }).forEach(function (edge) {
        var upstream = byId[edge[0]];
        if (upstream && upstream.status === "done") {
          upstream.status = "active";
          appState.statuses[upstream.id] = "active";
          refreshNode(upstream);
        }
      });
  }
  saveNodeOverride(node);
  if (typeof syncGraphSnapshot === "function") syncGraphSnapshot();
  saveState();
  refreshNode(node);
  updateProgress();
  if (current === node.id) renderDetail(node);
  logEvent(
    entry.effect === "pass" ? "success" : "warn",
    "INTERVENTION",
    node.id,
    node.code + " 人工介入：" + entry.action,
    entry.actor + " · " + entry.modeName + (entry.opinion ? " · " + entry.opinion : "")
  );
}
function resolveIntervention(action, effect) {
  var pending = pendingIntervention;
  if (!pending) return;
  var node = byId[pending.nodeId];
  if (!node) {
    pendingIntervention = null;
    document.getElementById("interventionActionModal").hidden = true;
    return;
  }
  var config = ensureNodeIntervention(node),
    entry = {
      at: new Date().toISOString(),
      action: action,
      effect: effect || interventionActionEffect(action),
      modeName: config.modeName,
      actor: config.actor,
      opinion: (document.getElementById("interventionOpinion") || { value: "" }).value.trim(),
      fields: collectInterventionForm(),
      auto: false
    };
  applyInterventionOutcome(node, entry);
  pendingIntervention = null;
  document.getElementById("interventionActionModal").hidden = true;
  showToast(node.code + " 人工介入已记录：" + action);
  if (pending.onResolved) pending.onResolved(entry);
}
/** 超时自动放行策略：不弹窗，直接按策略记录并放行。 */
function autoResolveIntervention(node, reason) {
  var config = ensureNodeIntervention(node),
    entry = {
      at: new Date().toISOString(),
      action: "超时自动放行",
      effect: "pass",
      modeName: config.modeName,
      actor: config.actor,
      opinion: reason || "介入方式配置为超时自动放行，链路未阻断",
      fields: {},
      auto: true
    };
  applyInterventionOutcome(node, entry);
  return entry;
}

/* ---- 初始化 ---- */

function initInterventions() {
  interventionModeList();
  syncInterventionModeSelects();
  var libraryModal = document.getElementById("interventionLibraryModal"),
    insertModal = document.getElementById("interventionInsertModal"),
    actionModal = document.getElementById("interventionActionModal");
  document.getElementById("addInterventionBtn").addEventListener("click", function () {
    openInterventionInsert(current);
  });
  document
    .getElementById("closeInterventionLibrary")
    .addEventListener("click", closeInterventionLibrary);
  document
    .getElementById("doneInterventionLibrary")
    .addEventListener("click", closeInterventionLibrary);
  libraryModal.addEventListener("click", function (e) {
    if (e.target === libraryModal) closeInterventionLibrary();
  });
  document.getElementById("resetInterventionMode").addEventListener("click", function () {
    interventionModeFormFill(null);
    renderInterventionModeLibrary();
  });
  document.getElementById("saveInterventionMode").addEventListener("click", function () {
    var draft = readInterventionModeForm();
    if (!draft.name) {
      showToast("请填写介入方式名称。");
      return;
    }
    var saved = saveInterventionMode(draft);
    editingInterventionModeId = saved.id;
    renderInterventionModeLibrary();
    syncInterventionModeSelects();
    showToast("介入方式「" + saved.name + "」已保存。");
  });
  document
    .getElementById("closeInterventionInsert")
    .addEventListener("click", closeInterventionInsert);
  document
    .getElementById("cancelInterventionInsert")
    .addEventListener("click", closeInterventionInsert);
  document
    .getElementById("confirmInterventionInsert")
    .addEventListener("click", confirmInterventionInsert);
  document
    .getElementById("interventionInsertMode")
    .addEventListener("change", applyInterventionInsertMode);
  document
    .getElementById("interventionInsertLibraryBtn")
    .addEventListener("click", openInterventionLibrary);
  insertModal.addEventListener("click", function (e) {
    if (e.target === insertModal) closeInterventionInsert();
  });
  document
    .getElementById("closeInterventionAction")
    .addEventListener("click", closeInterventionAction);
  actionModal.addEventListener("click", function (e) {
    if (e.target === actionModal) closeInterventionAction();
  });
}
