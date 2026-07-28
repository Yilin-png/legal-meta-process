"use strict";

/**
 * detail.js —— 右侧详情面板：节点详情、运行参数、输入/输出快照、编排概览。
 */

/* ---- detail panels ---- */
var dTitle = document.getElementById("detailTitle");
var dKick = document.getElementById("detailKicker");
var dBody = document.getElementById("detail");

function phaseForNode(n) {
  return n.x < 288
    ? "任务解析"
    : n.x < 564
      ? "流程编排"
      : n.x < 840
        ? "专业审阅"
        : n.x < 1116
          ? "会诊整合"
          : "交付";
}
function ensureNodeParams(n) {
  if (!n.params)
    n.params = {
      priority: n.cat === "consult" || n.cat === "human" ? "P0" : n.cat === "expert" ? "P1" : "P2",
      autonomy:
        n.cat === "script" || n.cat === "auto" || n.cat === "human"
          ? 0
          : n.cat === "ai"
            ? 70
            : n.cat === "expert"
              ? 25
              : 10,
      riskThreshold:
        n.cat === "consult" ? "重大" : n.cat === "expert" || n.cat === "human" ? "高" : "中",
      hours:
        n.cat === "expert"
          ? 4
          : n.cat === "consult"
            ? 2
            : n.cat === "script"
              ? 0.5
              : n.cat === "human"
                ? 1
                : 1,
      reviewRequired: n.cat === "expert" || n.cat === "consult" || n.cat === "human"
    };
  return n.params;
}
function executionClassText(n) {
  return n.cat === "script"
    ? "确定性脚本：执行版本化程序，不进行法律判断；失败即停止并升级。"
    : n.cat === "auto"
      ? "规则自动化：仅按显式规则、阈值和状态机运行，保留可复算轨迹。"
      : n.cat === "ai"
        ? "AI 辅助：概率模型负责理解、匹配或起草，结论需来源追踪与人工门禁。"
        : n.cat === "expert"
          ? "专业判断：由具名律师或专家承担判断责任，可使用 AI 作为辅助工具。"
          : n.cat === "human"
            ? "人工介入：链路在此暂停，由具名责任人按既定介入方式作出放行、退回或升级决定并留痕，机器不得越过。"
            : "会诊决策：汇集多专业立场，记录共识、保留意见和升级决策。";
}
function nodeAutonomyControl(n, params) {
  return n.cat === "script" || n.cat === "auto" || n.cat === "human"
    ? '<div class="param-row"><label>执行确定性</label><span class="mono">' +
        (n.cat === "human"
          ? "0% · 人工决定"
          : "100% · " + (n.cat === "script" ? "版本锁定" : "规则锁定")) +
        "</span></div>"
    : '<div class="param-row"><label for="nodeAutonomy">AI 自主度</label><div class="param-range"><input id="nodeAutonomy" type="range" min="0" max="100" value="' +
        params.autonomy +
        '"><span id="nodeAutonomyValue">' +
        params.autonomy +
        "%</span></div></div>";
}

function nodeOriginText(n) {
  return n.origin === "script"
    ? "脚本库 · " + (n.originRef || "固定脚本")
    : n.origin === "human"
      ? "人工介入方式 · " + (n.originRef || "人工介入")
      : n.origin === "ai-generated"
        ? "AI 自动生成 · " + (n.generationReason || n.originRef)
        : "流程模组库 · " + (n.originRef || "未命名模组");
}
/** 节点详情中的人工介入区块：配置摘要 + 处理记录 + 处理入口。 */
function interventionPanelMarkup(n) {
  var config = typeof ensureNodeIntervention === "function" ? ensureNodeIntervention(n) : null;
  if (!config) return "";
  var records = interventionRecords(n),
    active = interventionActive(n);
  return (
    '<div class="intervention-panel' +
    (active ? " active" : "") +
    '"><div class="node-param-title"><b>人工介入</b><span>' +
    (config.enabled ? (active ? "本次生效" : "已配置 · 本次不拦截") : "已停用") +
    "</span></div>" +
    '<div class="ip-grid"><div><span>介入方式</span><b>' +
    escapeHtml(config.modeName) +
    "</b></div><div><span>责任人</span><b>" +
    escapeHtml(config.actor) +
    "</b></div><div><span>触发方式</span><b>" +
    escapeHtml(INTERVENTION_TRIGGERS[config.trigger]) +
    (config.trigger === "risk" ? "（≥ " + config.riskThreshold + "）" : "") +
    "</b></div><div><span>时限</span><b>" +
    config.slaHours +
    " 小时</b></div><div><span>超时处理</span><b>" +
    escapeHtml(INTERVENTION_TIMEOUTS[config.timeoutPolicy]) +
    "</b></div><div><span>是否阻断</span><b>" +
    (config.blocking ? "阻断链路" : "并行不阻断") +
    "</b></div></div>" +
    '<div class="ip-actions-line">可选动作：' +
    config.actions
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
    "</div>" +
    (config.note ? '<p class="ip-note">' + escapeHtml(config.note) + "</p>" : "") +
    (records.length
      ? '<div class="ip-records"><b>处理记录 · ' +
        records.length +
        " 条</b>" +
        records
          .slice(-3)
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
              "</span></div>"
            );
          })
          .join("") +
        "</div>"
      : '<div class="ip-records empty">尚无处理记录。</div>') +
    '<button class="btn primary ip-handle" id="handleInterventionBtn" type="button">处理人工介入</button></div>'
  );
}
function ensureNodeRun(n) {
  var scenario = appState.scenario,
    key = n.stableKey || n.code,
    bucket = appState.nodeRuns[scenario] || (appState.nodeRuns[scenario] = {}),
    incoming = EDGES.filter(function (edge) {
      return edge[1] === n.id;
    })
      .map(function (edge) {
        var source = byId[edge[0]];
        return source ? { node: source.code, label: source.label, output: source.output } : null;
      })
      .filter(Boolean),
    files = currentAttachments().map(function (file) {
      return { name: file.name, type: file.ext, size: file.size, status: file.status };
    }),
    params = ensureNodeParams(n),
    isPackage = n.origin === "script" && /Pandoc|成果转换/.test(n.label),
    isNormalize = n.origin === "script" && /附件|格式转换/.test(n.label),
    artifacts = isPackage
      ? ["final.docx", "final.pdf", "conversion.log", "sha256-manifest.json"]
      : isNormalize
        ? ["normalized.md", "document.json", "assets/", "sha256-manifest.json"]
        : [n.output.split(" · ")[0] + ".json", "node-trace.json"];
  var run = bucket[key] || {
    runId: "RUN-" + Date.now().toString(36).toUpperCase() + "-" + n.code.replace(/[^A-Z0-9]/gi, ""),
    startedAt: new Date().toISOString()
  };
  run.input = {
    summary: n.input,
    upstream: incoming,
    attachments: files,
    parameters: {
      priority: params.priority,
      autonomy: params.autonomy,
      riskThreshold: params.riskThreshold,
      reviewRequired: params.reviewRequired
    },
    payload: { scenario: scenario, task: appState.task, node: n.code, resources: n.res }
  };
  run.output = {
    summary: n.status === "todo" ? "预期产出：" + n.output : n.output,
    status: n.status === "done" ? "completed" : n.status === "active" ? "running" : "pending",
    artifacts: artifacts,
    payload: {
      node: n.code,
      result: n.output,
      citations: n.cat === "script" ? [] : ["知识库与上游材料引用待核验"],
      nextActions: n.status === "done" ? ["移交下游节点"] : ["等待执行或人工确认"]
    }
  };
  run.updatedAt = new Date().toISOString();
  bucket[key] = run;
  return run;
}
function ioPaneMarkup(kind, data) {
  var meta =
    kind === "input"
      ? ["上游 " + data.upstream.length + " 个", "附件 " + data.attachments.length + " 份"]
      : ["状态 " + data.status, "产物 " + data.artifacts.length + " 个"];
  return (
    '<div class="io-pane" data-io-pane="' +
    kind +
    '"' +
    (kind === "output" ? " hidden" : "") +
    '><div class="io-summary">' +
    escapeHtml(data.summary) +
    '</div><div class="io-meta">' +
    meta
      .map(function (item) {
        return "<span>" + escapeHtml(item) + "</span>";
      })
      .join("") +
    '</div><pre class="io-json">' +
    escapeHtml(JSON.stringify(data, null, 2)) +
    "</pre></div>"
  );
}
function ioViewerMarkup(run) {
  return (
    '<div class="io-viewer"><div class="io-head"><b>过程输入 / 输出</b><span>' +
    escapeHtml(run.runId) +
    ' · LIVE SNAPSHOT</span></div><div class="io-tabs"><button class="io-tab active" type="button" data-io-tab="input">INPUT 输入快照</button><button class="io-tab" type="button" data-io-tab="output">OUTPUT 过程产出</button></div>' +
    ioPaneMarkup("input", run.input) +
    ioPaneMarkup("output", run.output) +
    '<div class="io-actions"><button class="tool-btn" id="copyIoSnapshot" type="button">复制当前 JSON</button></div></div>'
  );
}
function bindIoViewer(run) {
  var tabs = dBody.querySelectorAll("[data-io-tab]"),
    panes = dBody.querySelectorAll("[data-io-pane]"),
    active = "input";
  tabs.forEach(function (tab) {
    tab.addEventListener("click", function (ev) {
      ev.stopPropagation();
      active = tab.dataset.ioTab;
      tabs.forEach(function (item) {
        item.classList.toggle("active", item === tab);
      });
      panes.forEach(function (pane) {
        pane.hidden = pane.dataset.ioPane !== active;
      });
    });
  });
  var copy = document.getElementById("copyIoSnapshot");
  if (copy)
    copy.addEventListener("click", function (ev) {
      ev.stopPropagation();
      var text = JSON.stringify(run[active], null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard
          .writeText(text)
          .then(function () {
            showToast("已复制 " + active.toUpperCase() + " 快照");
          })
          .catch(function () {
            showToast("浏览器未授权剪贴板，请在 JSON 预览中手工复制。");
          });
      else showToast("浏览器未授权剪贴板，请在 JSON 预览中手工复制。");
    });
}

function renderDetail(n) {
  var params = ensureNodeParams(n),
    phase = phaseForNode(n),
    agent = n.agent || (n.agent = defaultAgent(n, appState.analysis || {})),
    run = ensureNodeRun(n);
  dTitle.textContent = n.label;
  dKick.textContent = n.code + " · NODE";
  var st = STAT[n.status];
  var badges =
    '<span class="badge ' +
    n.cat +
    '"><span class="d" style="background:currentColor"></span>' +
    CAT[n.cat] +
    "</span>";
  if (n.spec) badges += '<span class="badge spec">' + n.spec + "线</span>";
  if (n.subflow) badges += '<span class="badge spec">N05 子流程</span>';
  badges +=
    '<span class="badge ' +
    (n.origin === "script"
      ? "origin-script"
      : n.origin === "human"
        ? "origin-human"
        : n.origin === "ai-generated"
          ? "origin-generated"
          : "origin-library") +
    '">' +
    (n.origin === "script"
      ? "脚本库调用"
      : n.origin === "human"
        ? "人工介入门禁"
        : n.origin === "ai-generated"
          ? "AI 自动生成"
          : "流程库复用") +
    "</span>";
  badges += '<span class="badge ' + st.c + '">' + st.t + "</span>";
  var res = n.res
    .map(function (r) {
      return "<li>" + escapeHtml(r) + "</li>";
    })
    .join("");
  var trig = n.trigger ? '<div class="trigger-note">' + escapeHtml(n.trigger) + "</div>" : "";
  var expandable = hasExpandableSubflow(n),
    depthModel = expandable ? subflowGraphModel(n) : null,
    depthInfo = expandable
      ? field(
          "内部子流程",
          depthModel.nodes.length +
            " 个节点 · " +
            ({ serial: "串行推进", parallel: "并行分支后汇合", mixed: "混合拓扑" }[
              depthModel.topology
            ] || "自定义拓扑") +
            " · 点击主流程图中的本节点展开"
        )
      : "";
  dBody.innerHTML =
    '<div class="badges">' +
    badges +
    "</div>" +
    '<div class="node-info-grid"><div class="node-info-chip"><div class="k">PHASE</div><div class="v">' +
    phase +
    '</div></div><div class="node-info-chip"><div class="k">NODE ID</div><div class="v">' +
    n.code +
    " · " +
    n.id.toUpperCase() +
    '</div></div><div class="node-info-chip"><div class="k">AGENT / MODEL</div><div class="v">' +
    escapeHtml(agent.model) +
    '</div></div><div class="node-info-chip"><div class="k">APPROVAL</div><div class="v">' +
    escapeHtml(agent.approvalPolicy) +
    "</div></div></div>" +
    (n.subflow && byId[n.parentId]
      ? field("上级流程", byId[n.parentId].code + " " + byId[n.parentId].label)
      : "") +
    field("流程来源", nodeOriginText(n)) +
    field("执行性质", executionClassText(n)) +
    depthInfo +
    field("节点目的", "将「" + n.input + "」转化为可供下一节点使用的「" + n.output + "」。") +
    field("执行方", n.exec) +
    ioViewerMarkup(run) +
    '<div class="dfield"><div class="dl">调用资源</div><ul class="res-list">' +
    res +
    "</ul></div>" +
    trig +
    '<div class="node-param-panel"><div class="node-param-title"><b>运行参数</b><span>LIVE CONFIG</span></div>' +
    '<div class="param-row"><label for="nodePriority">优先级</label><select id="nodePriority"><option value="P0"' +
    (params.priority === "P0" ? " selected" : "") +
    '>P0 · 紧急</option><option value="P1"' +
    (params.priority === "P1" ? " selected" : "") +
    '>P1 · 高</option><option value="P2"' +
    (params.priority === "P2" ? " selected" : "") +
    '>P2 · 中</option><option value="P3"' +
    (params.priority === "P3" ? " selected" : "") +
    ">P3 · 低</option></select></div>" +
    nodeAutonomyControl(n, params) +
    '<div class="param-row"><label for="nodeRiskThreshold">风险阈值</label><select id="nodeRiskThreshold"><option' +
    (params.riskThreshold === "低" ? " selected" : "") +
    ">低</option><option" +
    (params.riskThreshold === "中" ? " selected" : "") +
    ">中</option><option" +
    (params.riskThreshold === "高" ? " selected" : "") +
    ">高</option><option" +
    (params.riskThreshold === "重大" ? " selected" : "") +
    ">重大</option></select></div>" +
    '<div class="param-row"><label for="nodeHours">预计工时</label><input id="nodeHours" type="number" min="0.5" max="200" step="0.5" value="' +
    params.hours +
    '"></div>' +
    '<div class="param-row"><label>人工复核</label><label class="param-check"><input id="nodeReviewRequired" type="checkbox"' +
    (params.reviewRequired ? " checked" : "") +
    "> 必须经律师确认</label></div>" +
    "</div>" +
    interventionPanelMarkup(n) +
    '<div class="node-actions"><button class="btn primary" id="advanceNode" type="button">' +
    (n.status === "todo" ? "启动节点" : n.status === "active" ? "标记完成" : "重新打开") +
    '</button><button class="btn" id="editNodeBtn" type="button">编辑节点</button><button class="btn danger-btn" id="deleteNodeBtn" type="button">删除节点</button></div>' +
    '<div class="back-link" id="backLink">← 返回编排概览</div>';
  var bl = document.getElementById("backLink");
  if (bl)
    bl.addEventListener("click", function (ev) {
      ev.stopPropagation();
      clearSel();
    });
  var advance = document.getElementById("advanceNode");
  if (advance)
    advance.addEventListener("click", function (ev) {
      ev.stopPropagation();
      pushFlowUndo("更新 " + n.code + " 状态");
      n.status = n.status === "todo" ? "active" : n.status === "active" ? "done" : "active";
      appState.statuses[n.id] = n.status;
      saveNodeOverride(n);
      if (typeof syncGraphSnapshot === "function") syncGraphSnapshot();
      saveState();
      refreshNode(n);
      renderDetail(n);
      updateProgress();
      logEvent(
        n.status === "done" ? "success" : "info",
        "NODE",
        n.id,
        n.code + " 状态更新为「" + STAT[n.status].t + "」",
        n.label
      );
      showToast(n.code + " 已更新为「" + STAT[n.status].t + "」");
    });
  var editNode = document.getElementById("editNodeBtn");
  if (editNode)
    editNode.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openNodeEditor(n);
    });
  var handleIntervention = document.getElementById("handleInterventionBtn");
  if (handleIntervention)
    handleIntervention.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openInterventionAction(n);
    });
  var deleteNode = document.getElementById("deleteNodeBtn");
  if (deleteNode)
    deleteNode.addEventListener("click", function (ev) {
      ev.stopPropagation();
      deleteWorkflowNode(n.id);
    });
  bindIoViewer(run);
  function saveParam(key, value) {
    pushFlowUndo("调整 " + n.code + " 运行参数");
    params[key] = value;
    saveNodeOverride(n);
    saveState();
    updateUndoButton();
    logEvent("info", "CONFIG", n.id, "节点运行参数已调整", key + " = " + value);
  }
  document.getElementById("nodePriority").addEventListener("change", function () {
    saveParam("priority", this.value);
  });
  var nodeAutonomy = document.getElementById("nodeAutonomy");
  if (nodeAutonomy) {
    nodeAutonomy.addEventListener("input", function () {
      document.getElementById("nodeAutonomyValue").textContent = this.value + "%";
    });
    nodeAutonomy.addEventListener("change", function () {
      saveParam("autonomy", Number(this.value));
    });
  }
  document.getElementById("nodeRiskThreshold").addEventListener("change", function () {
    saveParam("riskThreshold", this.value);
  });
  document.getElementById("nodeHours").addEventListener("change", function () {
    saveParam("hours", Number(this.value));
  });
  document.getElementById("nodeReviewRequired").addEventListener("change", function () {
    saveParam("reviewRequired", this.checked);
  });
}
function field(l, v) {
  return (
    '<div class="dfield"><div class="dl">' +
    escapeHtml(l) +
    '</div><div class="dv">' +
    escapeHtml(v) +
    "</div></div>"
  );
}

function renderOverview() {
  var rule = getOrchestrationRule(),
    scenario = SCENARIOS[appState.scenario] || SCENARIOS.general,
    analysis = appState.analysis || analyzeLegalTask(appState.task, currentAttachments());
  var counts = { auto: 0, script: 0, ai: 0, expert: 0, consult: 0, human: 0 },
    origins = { library: 0, script: 0, generated: 0, human: 0 },
    parallelCount = 0,
    activeGates = 0;
  NODES.forEach(function (n) {
    counts[n.cat] = (counts[n.cat] || 0) + 1;
    if (n.professionalLine) parallelCount++;
    if (typeof interventionActive === "function" && interventionActive(n)) activeGates++;
    if (n.origin === "script") origins.script++;
    else if (n.origin === "human") origins.human++;
    else if (n.origin === "ai-generated") origins.generated++;
    else origins.library++;
  });
  var reasons = (analysis.complexityReasons || [])
    .concat(analysis.riskReasons || [])
    .sort(function (a, b) {
      return b.points - a.points;
    })
    .slice(0, 4)
    .map(function (item) {
      return (
        '<div class="analysis-reason"><b>+' +
        item.points +
        "</b><span>" +
        escapeHtml(item.reason) +
        "</span></div>"
      );
    })
    .join("");
  var autonomyReasons = (analysis.autonomyReasons || [])
    .slice()
    .sort(function (a, b) {
      return Math.abs(b.points) - Math.abs(a.points);
    })
    .slice(0, 4)
    .map(function (item) {
      return (
        '<div class="analysis-reason"><b>' +
        (item.points > 0 ? "+" : "") +
        item.points +
        "</b><span>" +
        escapeHtml(item.reason) +
        "</span></div>"
      );
    })
    .join("");
  dTitle.textContent = "编排概览";
  dKick.textContent = "ORCHESTRATION";
  dBody.innerHTML =
    '<div class="ov-stats">' +
    chip(NODES.length, "链路节点") +
    chip(parallelCount, "并行专业 Agent") +
    chip(appState.selected.experts.length || 5, "参与专家") +
    chip(counts.consult, "专家会诊") +
    chip(activeGates, "人工介入门禁") +
    chip(appState.selected.modules.length || 6, "流程模组") +
    chip(appState.selected.scripts.length || counts.script, "固定脚本") +
    chip(appState.selected.knowledge.length || 3, "知识库引用") +
    chip(analysis.hours + "h", "预计工时") +
    "</div>" +
    '<div class="analysis-box"><div class="ab-head"><span>智能判断依据</span><span>复杂度 ' +
    analysis.complexityScore +
    " / 风险 " +
    analysis.riskScore +
    "</span></div>" +
    reasons +
    '<div class="analysis-scale">0–34 低 · 35–54 中 · 55–74 中高 · 75–100 高</div></div>' +
    '<div class="analysis-box"><div class="ab-head"><span>编排自主度规则 · ' +
    escapeHtml(rule.version) +
    "</span><span>" +
    analysis.autonomy +
    "% · " +
    autonomyMode(analysis.autonomy) +
    "</span></div>" +
    autonomyReasons +
    '<div class="analysis-scale">0–' +
    rule.scriptMax +
    "：SOP + 偏差门禁 · " +
    (rule.scriptMax + 1) +
    "–" +
    (rule.explorationMin - 1) +
    "：模组/AI 混合 · " +
    rule.explorationMin +
    "–100：自主研究 + 动态子流程</div></div>" +
    '<p class="ov-lede">系统依据任务文本、附件数量、专业议题、争议与监管信号重新计算评分，并据此决定专业分支、固定脚本、会诊节点和质量门禁。本次装配复用 ' +
    origins.library +
    " 个模组节点，调用 " +
    origins.script +
    " 个固定脚本，AI 生成 " +
    origins.generated +
    " 个节点，设置 " +
    activeGates +
    " 处本次生效的人工介入门禁；点击任一节点可查看过程输入与输出。</p>" +
    '<div class="ov-legend">' +
    legRow("auto", "规则自动化", counts.auto) +
    legRow("script", "固定脚本", counts.script) +
    legRow("ai", "AI 辅助", counts.ai) +
    legRow("expert", "专家审阅", counts.expert) +
    legRow("consult", "专家会诊", counts.consult) +
    legRow("human", "人工介入", counts.human) +
    "</div>";
}
function chip(num, lab) {
  return (
    '<div class="ov-chip"><div class="num">' +
    num +
    '</div><div class="lab">' +
    lab +
    "</div></div>"
  );
}
function legRow(c, label, cnt) {
  return (
    '<div class="row"><span class="sw" style="background:var(--' +
    c +
    ')"></span><span>' +
    label +
    '</span><span class="cnt">' +
    cnt +
    " 节点</span></div>"
  );
}
