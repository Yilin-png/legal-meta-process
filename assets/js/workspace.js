"use strict";

/**
 * workspace.js —— 工作台：自主度滑杆、重编排、UI 状态同步、项目切换、
 * 任务附件与流程导出。
 */

function setLevel(el, label) {
  if (!el) return;
  el.classList.remove("high", "midhigh", "mid", "low");
  if (label === "高") el.classList.add("high");
  else if (label === "中高") el.classList.add("midhigh");
  else if (label === "中") el.classList.add("mid");
  else el.classList.add("low");
  var text = el.querySelector(".level-text");
  if (text) text.textContent = label;
}
function updateAutonomy(value, persist) {
  var v = Math.max(0, Math.min(100, parseInt(value, 10) || 0));
  var mode = autonomyMode(v);
  slider.value = v;
  autoVal.textContent = v + " · " + mode;
  appState.autonomy = v;
  if (persist) saveState();
}
function reassembleForAutonomy(value) {
  var v = clampScore(value),
    analysis = JSON.parse(
      JSON.stringify(appState.analysis || analyzeLegalTask(appState.task, currentAttachments()))
    ),
    previous = analysis.autonomy;
  analysis.autonomy = v;
  analysis.autonomySource = "MANUAL_OVERRIDE";
  analysis.autonomyReasons = (analysis.autonomyReasons || []).filter(function (item) {
    return !item.manual;
  });
  analysis.autonomyReasons.unshift({
    points: v - Number(previous || 0),
    reason: "项目负责人将编排自主度从 " + Number(previous || 0) + "% 调整为 " + v + "%",
    manual: true
  });
  pushFlowUndo("调整编排自主度");
  var graph = assembleWorkflow(analysis, appState.task, currentAttachments()),
    rule = getOrchestrationRule();
  appState.analysis = analysis;
  appState.autonomy = v;
  if (!rule.preserveEdits) appState.nodeOverrides[appState.scenario] = {};
  appState.graphs[appState.scenario] = JSON.parse(JSON.stringify(graph));
  rebuildGraph(graph);
  appState.statuses = {};
  NODES.forEach(function (n) {
    appState.statuses[n.id] = n.status;
  });
  applyStateToUi();
  saveState();
  logEvent(
    "success",
    "ORCHESTRATOR",
    null,
    "自主度规则已触发流程重组",
    previous +
      "% → " +
      v +
      "% · " +
      NODES.length +
      " nodes · " +
      EDGES.length +
      " edges · " +
      (rule.preserveEdits ? "已保留人工调整" : "已按规则覆盖")
  );
  showToast(
    "已按 " + v + "% 自主度重新装配流程" + (rule.preserveEdits ? "，人工调整已保留。" : "。")
  );
}
function applyStateToUi() {
  var rule = getOrchestrationRule(),
    scenario = SCENARIOS[appState.scenario] || SCENARIOS.general,
    analysis = appState.analysis || analyzeLegalTask(appState.task, currentAttachments());
  var input = document.getElementById("taskInput");
  input.value = appState.task || "";
  document.getElementById("taskCharCount").textContent = input.value.length + " / 500";
  document.getElementById("domainVal").textContent = analysis.domain;
  document.getElementById("goalTypeVal").textContent = analysis.goal;
  setLevel(document.getElementById("complexityVal"), analysis.complexity);
  document.querySelector("#complexityVal .level-text").textContent =
    analysis.complexity + " · " + analysis.complexityScore;
  setLevel(document.getElementById("riskVal"), analysis.risk);
  document.querySelector("#riskVal .level-text").textContent =
    analysis.risk + " · " + analysis.riskScore;
  document.getElementById("hoursVal").textContent = analysis.hours + " h";
  document.getElementById("projectName").textContent = scenario.name + " · MVP";
  document.getElementById("workflowMeta").textContent =
    "ASSEMBLED WORKFLOW · " + NODES.length + " NODES";
  document.getElementById("engineSummary").textContent =
    "智能研判：复杂度 " +
    analysis.complexityScore +
    " · 风险 " +
    analysis.riskScore +
    " · 已装配 " +
    NODES.length +
    " 个节点";
  renderProjectContext(appState.scenario, analysis, rule);
  document.getElementById("activeRuleName").textContent = rule.name;
  updateAutonomy(appState.autonomy == null ? analysis.autonomy : appState.autonomy, false);
  updateResourceCounts();
  updateProgress();
  renderProjectSwitcher();
  renderAttachments();
  updateUndoButton();
}
function renderProjectContext(key, analysis, rule) {
  var context = PROJECT_CONTEXTS[key] || PROJECT_CONTEXTS.general,
    map = {
      projectMatterName: context.name,
      projectMatterCode: context.code,
      projectClient: context.client,
      projectCounterparty: context.counterparty,
      projectStage: context.stage,
      projectLead: context.lead,
      projectDeadline: context.deadline
    };
  Object.keys(map).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.textContent = map[id];
  });
  var parties = document.getElementById("projectParties");
  if (parties) {
    parties.innerHTML = "";
    context.parties.forEach(function (name) {
      var chip = document.createElement("span");
      chip.className = "party-chip";
      chip.textContent = name;
      parties.appendChild(chip);
    });
  }
  var strategy = document.getElementById("projectStrategy");
  if (strategy)
    strategy.textContent =
      "编排策略：" +
      (analysis.autonomy <= rule.scriptMax
        ? "标准 SOP 与规则门禁"
        : analysis.autonomy >= rule.explorationMin
          ? "专业 Agent 自主研究与动态会诊"
          : "流程模组 + 专业 Agent 并行 + 诉讼—非诉会诊") +
      " · " +
      rule.version +
      " · 风险 " +
      analysis.riskScore +
      "。";
}
function runOrchestration(description, silent, done) {
  description = (description || "").trim();
  if (description.length < 12) {
    showToast("请补充任务目标、关键背景与期望交付（至少 12 个字）。");
    return;
  }
  var button = document.getElementById("orchestrateBtn");
  button.disabled = true;
  button.textContent = "正在分析与编排…";
  logEvent("info", "ORCHESTRATOR", null, "收到新的法律任务编排请求", description.slice(0, 120));
  setTimeout(function () {
    var key = inferScenario(description),
      previousScenario = appState.scenario,
      scenario = SCENARIOS[key],
      attachments = appState.attachments[key] || [],
      analysis = analyzeLegalTask(description, attachments),
      graph = assembleWorkflow(analysis, description, attachments);
    var rule = getOrchestrationRule();
    appState.scenario = key;
    appState.task = description;
    appState.tasks[key] = description;
    appState.analysis = analysis;
    appState.autonomy = analysis.autonomy;
    if (!rule.preserveEdits) appState.nodeOverrides[key] = {};
    else if (!appState.nodeOverrides[key]) appState.nodeOverrides[key] = {};
    appState.graphs[key] = JSON.parse(JSON.stringify(graph));
    seedScenarioResources(key, key === previousScenario);
    rebuildGraph(graph);
    appState.statuses = {};
    NODES.forEach(function (n) {
      appState.statuses[n.id] = n.status;
    });
    applyStateToUi();
    saveState();
    syncAllResourceButtons();
    logEvent(
      "success",
      "AI",
      null,
      "复杂度与风险智能研判完成",
      "复杂度 " +
        analysis.complexityScore +
        "（" +
        analysis.complexity +
        "） · 风险 " +
        analysis.riskScore +
        "（" +
        analysis.risk +
        "）"
    );
    logEvent(
      "success",
      "ORCHESTRATOR",
      null,
      "处理链路已重新装配",
      NODES.length +
        " nodes · " +
        EDGES.length +
        " edges · autonomy " +
        analysis.autonomy +
        "% · " +
        (rule.preserveEdits ? "人工调整已保留" : "按规则覆盖")
    );
    logEvent(
      "info",
      "RESOURCE",
      null,
      "资源匹配完成",
      appState.selected.modules.length +
        " modules · " +
        appState.selected.scripts.length +
        " scripts · " +
        appState.selected.knowledge.length +
        " knowledge · " +
        appState.selected.experts.length +
        " experts"
    );
    button.disabled = false;
    button.textContent = "AI 分析并编排";
    if (!silent)
      showToast(
        "已重新编排：" +
          NODES.length +
          " 个节点 · " +
          EDGES.length +
          " 条连接 · 预计 " +
          analysis.hours +
          "h"
      );
    if (done) done();
  }, 650);
}
function seedScenarioResources(key, preserveExisting) {
  var selections = {
    equity: {
      modules: [
        "股权投融资协议审阅 SOP",
        "投资条款清单核对",
        "公司治理条款审阅",
        "争议解决条款与救济路径",
        "对赌回购与退出效力评估",
        "交易文件一致性校验",
        "四眼复核与引用核验",
        "交付报告模板"
      ],
      scripts: [
        "MinerU PDF / 扫描件转 Markdown",
        "Docling Office / PDF 结构化转换",
        "Pandoc Markdown 转 Word"
      ],
      knowledge: ["投融资风险图谱", "对赌及回购条款类案观点", "私募股权监管口径库"],
      experts: ["王昕", "李岚", "陈涛", "赵敏", "周衍"]
    },
    labor: {
      modules: [
        "诉前案件评估与立案策略",
        "诉讼请求与抗辩结构化",
        "证据目录与证明目的编排",
        "和解方案与损失测算",
        "四眼复核与引用核验"
      ],
      scripts: [
        "MinerU PDF / 扫描件转 Markdown",
        "Docling Office / PDF 结构化转换",
        "Pandoc Markdown 转 Word"
      ],
      knowledge: ["劳动法规库", "竞业限制类案观点"],
      experts: ["许闻", "陈涛", "赵敏", "周衍"]
    },
    data: {
      modules: ["数据处理活动盘点", "数据跨境合规模组", "数据合规整改路线图", "四眼复核与引用核验"],
      scripts: [
        "Docling Office / PDF 结构化转换",
        "附件哈希与命名规范化",
        "Pandoc Markdown 转 Word"
      ],
      knowledge: ["私募股权监管口径库"],
      experts: ["许闻", "王昕", "陈涛", "周衍"]
    },
    general: {
      modules: ["通用材料解析", "类案检索与裁判倾向分析", "四眼复核与引用核验", "通用法律报告"],
      scripts: [
        "MinerU PDF / 扫描件转 Markdown",
        "Docling Office / PDF 结构化转换",
        "Pandoc Markdown 转 Word"
      ],
      knowledge: ["投融资风险图谱"],
      experts: ["陈涛", "周衍"]
    }
  };
  var next = JSON.parse(JSON.stringify(selections[key] || selections.general));
  if (preserveExisting) {
    ["modules", "scripts", "knowledge", "experts"].forEach(function (kind) {
      next[kind] = Array.from(new Set(next[kind].concat(appState.selected[kind] || [])));
    });
  }
  appState.selected = next;
}
function updateProgress() {
  var done = NODES.filter(function (n) {
    return n.status === "done";
  }).length;
  document.getElementById("progressText").textContent = done + " / " + NODES.length + " 已完成";
  document.getElementById("progressBar").style.width =
    Math.round((done / NODES.length) * 100) + "%";
  if (done === NODES.length)
    document.getElementById("engineSummary").textContent = "全部节点已完成，可导出并签发项目成果";
}

function exportWorkflow() {
  var scenario = SCENARIOS[appState.scenario] || SCENARIOS.general,
    analysis = appState.analysis || analyzeLegalTask(appState.task, currentAttachments());
  var lines = [
    "# " + scenario.name,
    "",
    "> " + appState.task,
    "",
    "## AI 任务画像",
    "",
    "- 业务领域：" + analysis.domain,
    "- 目标类型：" + analysis.goal,
    "- 复杂度：" + analysis.complexity + "（" + analysis.complexityScore + "/100）",
    "- 风险等级：" + analysis.risk + "（" + analysis.riskScore + "/100）",
    "- 编排自主度：" + appState.autonomy + "%",
    "- 预计工时：" + analysis.hours + "h",
    "- 项目附件：" +
      currentAttachments()
        .map(function (a) {
          return a.name;
        })
        .join("；"),
    "",
    "## 处理链路",
    ""
  ];
  NODES.forEach(function (n) {
    var p = ensureNodeParams(n),
      gate = typeof ensureNodeIntervention === "function" ? ensureNodeIntervention(n) : null,
      records = gate ? interventionRecords(n) : [];
    lines.push(
      "### " + n.code + " " + n.label,
      "",
      "- 来源：" + nodeOriginText(n),
      "- 状态：" + STAT[n.status].t,
      "- 执行方：" + n.exec,
      "- 输入：" + n.input,
      "- 产出：" + n.output,
      "- 资源：" + n.res.join("；"),
      "- 参数：" +
        p.priority +
        " · AI 自主度 " +
        p.autonomy +
        "% · 风险阈值 " +
        p.riskThreshold +
        " · " +
        p.hours +
        "h · " +
        (p.reviewRequired ? "必须人工复核" : "无需强制复核"),
      ""
    );
    if (gate && gate.enabled) {
      lines.push(
        "- 人工介入：" + interventionSummaryText(n),
        "- 可选动作：" + gate.actions.join(" / "),
        "- 留痕字段：" + (gate.form.length ? gate.form.join("；") : "（无）")
      );
      if (records.length)
        lines.push(
          "- 处理记录：" +
            records
              .map(function (item) {
                return (
                  new Date(item.at).toLocaleString("zh-CN", { hour12: false }) +
                  " " +
                  item.actor +
                  " " +
                  item.action +
                  (item.opinion ? "（" + item.opinion + "）" : "")
                );
              })
              .join("；")
        );
      lines.push("");
    }
  });
  lines.push(
    "## 已选资源",
    "",
    "- 流程模组：" + appState.selected.modules.join("；"),
    "- 固定脚本：" + appState.selected.scripts.join("；"),
    "- 知识引用：" + appState.selected.knowledge.join("；"),
    "- 专家团队：" + appState.selected.experts.join("；"),
    "",
    "---",
    "由法律元流程 MVP 导出 · " + new Date().toLocaleString("zh-CN")
  );
  var filename = scenario.name + "-流程方案.md";
  LMPApi.downloadFile(filename, lines.join("\n"), "text/markdown;charset=utf-8");
  logEvent("success", "EXPORT", null, "流程方案已导出", filename);
  showToast("流程方案已导出为 Markdown 文件。");
}

/* ---- project switcher / task attachments ---- */
function renderProjectSwitcher() {
  document.querySelectorAll("[data-project-key]").forEach(function (button) {
    button.classList.toggle("active", button.dataset.projectKey === appState.scenario);
  });
}
function closeProjectMenu() {
  var menu = document.getElementById("projectMenu"),
    wrap = document.getElementById("projectSwitcher"),
    button = document.getElementById("projectSwitcherBtn");
  menu.hidden = true;
  wrap.classList.remove("open");
  button.setAttribute("aria-expanded", "false");
}
/** 把当前画布上的节点状态与布局回写进本项目的图快照，保证跨项目展示与切换数据新鲜。 */
function syncGraphSnapshot() {
  var graph = appState.graphs[appState.scenario];
  if (!graph || !graph.nodes) return;
  var live = {};
  NODES.forEach(function (node) {
    live[node.id] = node;
  });
  graph.nodes.forEach(function (node) {
    var source = live[node.id];
    if (!source) return;
    node.status = source.status;
    node.x = source.x;
    node.y = source.y;
  });
  graph.analysis = cloneValue(appState.analysis);
}

/**
 * 无损切换到指定项目：已有流程图的项目恢复其任务文本、流程与节点状态；
 * 从未装配过的项目才用示例任务做首次编排。
 */
function activateProject(key, done) {
  if (key === appState.scenario) {
    location.hash = "#/workspace";
    if (done) done();
    return;
  }
  var target = SCENARIOS[key] || SCENARIOS.general;
  syncGraphSnapshot();
  var graph = appState.graphs[key];
  if (graph && graph.nodes && graph.nodes.length) {
    appState.scenario = key;
    appState.task = appState.tasks[key] || TASK_EXAMPLES[key] || "";
    appState.analysis = cloneValue(graph.analysis) || appState.analysis;
    appState.autonomy = appState.analysis ? appState.analysis.autonomy : appState.autonomy;
    rebuildGraph(graph);
    appState.statuses = {};
    NODES.forEach(function (node) {
      appState.statuses[node.id] = node.status;
    });
    applyStateToUi();
    syncAllResourceButtons();
    saveState();
    logEvent("success", "PROJECT", null, "项目已切换（状态无损恢复）", target.name);
    showToast("已切换至「" + target.name + "」，流程状态已恢复。");
    if (done) done();
  } else {
    showToast("正在初始化「" + target.name + "」…");
    runOrchestration(TASK_EXAMPLES[key], true, function () {
      logEvent("success", "PROJECT", null, "项目已切换并完成首次编排", target.name);
      showToast("已切换至「" + target.name + "」");
      if (done) done();
    });
  }
}

function switchProject(key) {
  closeProjectMenu();
  activateProject(key, function () {
    renderProjectSwitcher();
    renderAttachments();
    location.hash = "#/workspace";
  });
}
function initProjectSwitcher() {
  var button = document.getElementById("projectSwitcherBtn"),
    menu = document.getElementById("projectMenu"),
    wrap = document.getElementById("projectSwitcher");
  button.addEventListener("click", function (e) {
    e.stopPropagation();
    var open = menu.hidden;
    menu.hidden = !open;
    wrap.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll("[data-project-key]").forEach(function (option) {
    option.addEventListener("click", function () {
      switchProject(option.dataset.projectKey);
    });
  });
  document.addEventListener("click", function (e) {
    if (!wrap.contains(e.target)) closeProjectMenu();
  });
  renderProjectSwitcher();
}
function currentAttachments() {
  if (!appState.attachments[appState.scenario]) appState.attachments[appState.scenario] = [];
  return appState.attachments[appState.scenario];
}
function formatFileSize(size) {
  if (size < 1024) return size + " B";
  if (size < 1048576) return Math.ceil(size / 1024) + " KB";
  return (size / 1048576).toFixed(1) + " MB";
}
function renderAttachments() {
  var list = document.getElementById("attachmentList"),
    items = currentAttachments();
  list.innerHTML = "";
  document.getElementById("attachmentCount").textContent = items.length;
  items.forEach(function (file) {
    var row = document.createElement("div");
    row.className = "attachment-item";
    var ext = document.createElement("span"),
      name = document.createElement("span"),
      size = document.createElement("span"),
      remove = document.createElement("button");
    ext.className = "file-ext";
    ext.textContent = (file.ext || "FILE").toUpperCase();
    name.className = "file-name";
    name.textContent = file.name;
    name.title = file.name;
    size.className = "file-size";
    size.textContent = formatFileSize(file.size);
    remove.className = "attachment-remove";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "移除 " + file.name);
    remove.addEventListener("click", function () {
      var index = currentAttachments().findIndex(function (item) {
        return item.id === file.id;
      });
      if (index >= 0) currentAttachments().splice(index, 1);
      saveState();
      renderAttachments();
      logEvent("info", "ATTACHMENT", null, "任务附件已移除", file.name);
    });
    row.append(ext, name, size, remove);
    list.appendChild(row);
  });
}
function handleTaskAttachments(files) {
  var list = currentAttachments();
  Array.from(files).forEach(function (file, index) {
    var ext = (file.name.split(".").pop() || "file").toLowerCase(),
      item = {
        id: "A-" + Date.now() + "-" + index,
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        ext: ext,
        status: "已登记",
        addedAt: new Date().toISOString()
      };
    if (
      !list.some(function (existing) {
        return existing.name === file.name && existing.size === file.size;
      })
    ) {
      list.push(item);
      logEvent(
        "success",
        "ATTACHMENT",
        null,
        "任务附件已上传",
        file.name + " · " + formatFileSize(file.size)
      );
      if (/^(txt|md|json|csv)$/.test(ext))
        file.text().then(function (text) {
          item.excerpt = text.slice(0, 1200);
          saveState();
        });
    }
  });
  saveState();
  renderAttachments();
  document.getElementById("engineSummary").textContent =
    "已读取任务目标并登记 " + list.length + " 份附件，等待重新编排";
  showToast("已登记 " + list.length + " 份项目附件");
}
function initAttachments() {
  var input = document.getElementById("taskAttachmentInput"),
    add = document.getElementById("attachmentAddBtn"),
    drop = document.getElementById("taskAttachmentDrop");
  add.addEventListener("click", function () {
    input.click();
  });
  drop.addEventListener("click", function () {
    input.click();
  });
  drop.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      input.click();
    }
  });
  input.addEventListener("change", function () {
    handleTaskAttachments(input.files);
    input.value = "";
  });
  ["dragenter", "dragover"].forEach(function (type) {
    drop.addEventListener(type, function (e) {
      e.preventDefault();
      drop.classList.add("drag");
    });
  });
  ["dragleave", "drop"].forEach(function (type) {
    drop.addEventListener(type, function (e) {
      e.preventDefault();
      drop.classList.remove("drag");
      if (type === "drop" && e.dataTransfer.files.length)
        handleTaskAttachments(e.dataTransfer.files);
    });
  });
  renderAttachments();
}

/* ---- autonomy slider ---- */
var slider = document.getElementById("autoSlider");
var autoVal = document.getElementById("autoVal");
slider.addEventListener("input", function () {
  updateAutonomy(slider.value, false);
});
slider.addEventListener("change", function () {
  reassembleForAutonomy(slider.value);
});

/* ---- 链路模拟运行（MVP 演示能力）---- */
var simulationTimer = null,
  simulationWaiting = false;

/** 按连线关系生成拓扑执行序（含 N-05.x 子流程节点；成环时按现有顺序兜底）。 */
function topologicalNodeOrder() {
  var indegree = {},
    queue = [],
    order = [];
  NODES.forEach(function (node) {
    indegree[node.id] = 0;
  });
  EDGES.forEach(function (edge) {
    if (indegree[edge[0]] != null && indegree[edge[1]] != null) indegree[edge[1]]++;
  });
  NODES.forEach(function (node) {
    if (!indegree[node.id]) queue.push(node);
  });
  while (queue.length) {
    var node = queue.shift();
    order.push(node);
    EDGES.forEach(function (edge) {
      if (edge[0] === node.id && indegree[edge[1]] != null) {
        indegree[edge[1]]--;
        if (!indegree[edge[1]]) queue.push(byId[edge[1]]);
      }
    });
  }
  NODES.forEach(function (node) {
    if (order.indexOf(node) < 0) order.push(node);
  });
  return order;
}

function stopSimulation(message) {
  if (simulationTimer) {
    clearTimeout(simulationTimer);
    simulationTimer = null;
  }
  simulationWaiting = false;
  var button = document.getElementById("simulateRunBtn");
  if (button) {
    button.textContent = "▶ 模拟运行";
    button.classList.remove("running", "waiting");
  }
  if (message) showToast(message);
}

function simulateWorkflowRun() {
  if (simulationTimer || simulationWaiting) {
    stopSimulation("模拟运行已停止，可随时继续。");
    saveState();
    logEvent("warn", "RUNTIME", null, "链路模拟运行被手动停止", "");
    return;
  }
  var pendingNodes = topologicalNodeOrder().filter(function (node) {
    return node.status !== "done";
  });
  if (!pendingNodes.length) {
    showToast("全部节点已完成。可导出成果，或撤销 / 重新编排后再次运行。");
    return;
  }
  pushFlowUndo("模拟运行");
  var button = document.getElementById("simulateRunBtn");
  button.textContent = "■ 停止模拟";
  button.classList.add("running");
  logEvent(
    "info",
    "RUNTIME",
    null,
    "链路模拟运行启动",
    pendingNodes.length +
      " 个待执行节点 · " +
      (SCENARIOS[appState.scenario] || SCENARIOS.general).name
  );
  var index = 0;
  function step() {
    if (index >= pendingNodes.length) {
      stopSimulation();
      syncGraphSnapshot();
      saveState();
      logEvent(
        "success",
        "RUNTIME",
        null,
        "链路模拟运行完成",
        NODES.length + " 个节点全部完成 · 可进入导出与签发"
      );
      showToast("模拟运行完成：全部节点已完成，可导出并签发项目成果。");
      return;
    }
    var node = pendingNodes[index];
    // 运行中若流程被重新编排（节点对象失效），安全终止
    if (byId[node.id] !== node) {
      stopSimulation("流程已变更，模拟运行终止。");
      syncGraphSnapshot();
      saveState();
      return;
    }
    node.status = "active";
    appState.statuses[node.id] = "active";
    refreshNode(node);
    updateProgress();
    if (current === node.id) renderDetail(node);
    logEvent("info", "RUNTIME", node.id, node.code + " 开始执行", node.exec);
    // 生效的人工介入门禁：链路在此暂停，等待责任人在处理台作出动作
    if (typeof interventionActive === "function" && interventionActive(node)) {
      var config = ensureNodeIntervention(node);
      if (config.timeoutPolicy === "auto-pass" || !config.blocking) {
        simulationTimer = setTimeout(function () {
          autoResolveIntervention(
            node,
            config.blocking
              ? "介入方式配置为超时自动放行，模拟运行未阻断链路"
              : "介入方式配置为并行不阻断，链路继续推进并留痕待办"
          );
          index++;
          simulationTimer = setTimeout(step, 200);
        }, 520);
        return;
      }
      simulationWaiting = true;
      simulationTimer = null;
      var waitButton = document.getElementById("simulateRunBtn");
      if (waitButton) {
        waitButton.textContent = "⏸ 等待人工介入";
        waitButton.classList.add("waiting");
      }
      logEvent(
        "warn",
        "INTERVENTION",
        node.id,
        node.code + " 链路暂停，等待人工介入",
        interventionSummaryText(node)
      );
      showToast("链路已暂停：" + node.label + " 需要人工介入。");
      openInterventionAction(node, function (result) {
        if (!simulationWaiting) return;
        simulationWaiting = false;
        if (waitButton) {
          waitButton.textContent = "■ 停止模拟";
          waitButton.classList.remove("waiting");
        }
        if (!result || result.effect !== "pass") {
          stopSimulation(
            result && result.effect === "hold"
              ? "人工介入尚未处理，模拟运行已挂起。"
              : "人工介入未放行，模拟运行已停止。"
          );
          syncGraphSnapshot();
          saveState();
          return;
        }
        index++;
        simulationTimer = setTimeout(step, 200);
      });
      return;
    }
    var humanNode = node.cat === "expert" || node.cat === "consult";
    simulationTimer = setTimeout(
      function () {
        node.status = "done";
        appState.statuses[node.id] = "done";
        ensureNodeRun(node);
        refreshNode(node);
        updateProgress();
        if (current === node.id) renderDetail(node);
        logEvent(
          "success",
          "RUNTIME",
          node.id,
          node.code + " 执行完成" + (humanNode ? " · 律师确认（模拟）" : ""),
          node.output
        );
        index++;
        simulationTimer = setTimeout(step, 200);
      },
      humanNode ? 760 : 460
    );
  }
  step();
}
