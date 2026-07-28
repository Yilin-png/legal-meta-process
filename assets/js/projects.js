"use strict";

/**
 * projects.js —— 「项目流程」页：项目组合总览、单项目全流程明细、
 * 流程版本历史与恢复，以及到工作台的无损切换入口。
 */

var selectedProjectKey = null;

/** 取某项目的流程图数据：当前项目取画布实时数据，其余项目取持久化快照。 */
function projectGraphFor(key) {
  if (key === appState.scenario)
    return { nodes: NODES, edges: EDGES, analysis: appState.analysis, live: true };
  var graph = appState.graphs[key];
  return graph && graph.nodes && graph.nodes.length ? graph : null;
}

/** 纯数据版的阶段归属判断（与 detail.js 的 phaseForNode 同一坐标约定）。 */
var PROJECT_PHASES = ["任务解析", "流程编排", "专业审阅", "会诊整合", "交付"];
function projectPhaseName(node) {
  return node.x < 288
    ? PROJECT_PHASES[0]
    : node.x < 564
      ? PROJECT_PHASES[1]
      : node.x < 840
        ? PROJECT_PHASES[2]
        : node.x < 1116
          ? PROJECT_PHASES[3]
          : PROJECT_PHASES[4];
}

function projectKeys() {
  var keys = ["equity", "labor", "data"];
  if (projectGraphFor("general")) keys.push("general");
  return keys;
}

function projectStats(graph) {
  var counts = { auto: 0, script: 0, ai: 0, expert: 0, consult: 0 },
    done = 0,
    active = 0;
  (graph ? graph.nodes : []).forEach(function (node) {
    counts[node.cat] = (counts[node.cat] || 0) + 1;
    if (node.status === "done") done++;
    if (node.status === "active") active++;
  });
  return { total: graph ? graph.nodes.length : 0, done: done, active: active, counts: counts };
}

function projectStateTag(graph, stats) {
  if (!graph) return { text: "待启动", cls: "idle" };
  if (stats.total && stats.done === stats.total) return { text: "已完成", cls: "" };
  return { text: "进行中", cls: "draft" };
}

function catBarMarkup(counts, total) {
  if (!total) return "";
  var order = ["auto", "script", "ai", "expert", "consult"];
  return (
    '<div class="cat-bar" title="节点类型构成" aria-hidden="true">' +
    order
      .filter(function (cat) {
        return counts[cat];
      })
      .map(function (cat) {
        return (
          '<i style="width:' +
          Math.max(4, Math.round((counts[cat] / total) * 100)) +
          "%;background:var(--" +
          cat +
          ')"></i>'
        );
      })
      .join("") +
    "</div>"
  );
}

function projectCardMarkup(key) {
  var context = PROJECT_CONTEXTS[key] || PROJECT_CONTEXTS.general,
    scenario = SCENARIOS[key] || SCENARIOS.general,
    graph = projectGraphFor(key),
    stats = projectStats(graph),
    state = projectStateTag(graph, stats),
    pct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0,
    isCurrent = key === appState.scenario;
  var facts = [
    ["MATTER ID", context.code],
    ["客户", context.client],
    ["阶段", context.stage],
    ["负责人", context.lead],
    ["目标完成日", context.deadline]
  ]
    .map(function (fact) {
      return (
        '<div class="pf-fact"><span class="k">' +
        escapeHtml(fact[0]) +
        '</span><span class="v">' +
        escapeHtml(fact[1]) +
        "</span></div>"
      );
    })
    .join("");
  return (
    '<article class="project-card' +
    (selectedProjectKey === key ? " selected" : "") +
    '" data-project-flow-key="' +
    escapeHtml(key) +
    '">' +
    '<div class="project-card-head"><div><div class="eyebrow">' +
    escapeHtml(scenario.domain || "综合法律服务") +
    "</div><h3>" +
    escapeHtml(context.name) +
    "</h3></div>" +
    '<span class="status-tag ' +
    state.cls +
    '">' +
    state.text +
    (isCurrent ? " · 当前" : "") +
    "</span></div>" +
    '<div class="pf-facts">' +
    facts +
    "</div>" +
    (graph
      ? '<div class="project-progress"><span class="mono">' +
        stats.done +
        " / " +
        stats.total +
        ' 节点</span><span class="mini-progress"><i style="width:' +
        pct +
        '%"></i></span><span class="mono">' +
        pct +
        "%</span></div>" +
        catBarMarkup(stats.counts, stats.total)
      : '<div class="pf-empty">尚未装配流程。进入工作台后将以示例任务完成首次编排。</div>') +
    '<div class="project-card-actions">' +
    '<button class="btn primary" type="button" data-project-enter="' +
    escapeHtml(key) +
    '">进入工作台</button>' +
    (graph
      ? '<button class="btn" type="button" data-project-inspect="' +
        escapeHtml(key) +
        '">查看流程</button>'
      : "") +
    "</div></article>"
  );
}

function flowNodeRowMarkup(node) {
  var stat = STAT[node.status] || STAT.todo,
    originKind =
      node.origin === "script"
        ? "script"
        : node.origin === "ai-generated"
          ? "generated"
          : "library",
    originLabel = originKind === "script" ? "脚本" : originKind === "generated" ? "AI生成" : "模组";
  return (
    '<div class="flow-node-row' +
    (node.subflow ? " subflow" : "") +
    '"><span class="mono code">' +
    escapeHtml(node.code) +
    '</span><span class="badge ' +
    node.cat +
    '">' +
    (CAT[node.cat] || node.cat) +
    '</span><span class="fn-label">' +
    escapeHtml(node.label) +
    (node.spec ? ' <span class="fn-spec">' + escapeHtml(node.spec) + "</span>" : "") +
    '</span><span class="fn-exec">' +
    escapeHtml(node.exec || "") +
    '</span><span class="origin-mark ' +
    originKind +
    '">' +
    originLabel +
    '</span><span class="fn-status"><i class="stat-dot ' +
    node.status +
    '"></i>' +
    stat.t +
    "</span></div>"
  );
}

function projectVersionsMarkup(key) {
  var versions = (appState.flowVersions || [])
    .filter(function (version) {
      return version.scenario === key;
    })
    .slice()
    .reverse();
  if (!versions.length)
    return '<div class="pf-empty">暂无保存的流程版本。可在工作台画布工具栏「保存版本」创建。</div>';
  return versions
    .map(function (version) {
      var restorable = Array.isArray(version.edges) && version.edges.length;
      return (
        '<div class="version-row"><span class="mono vid">' +
        escapeHtml(version.id) +
        '</span><span class="vlabel">' +
        escapeHtml(version.label || version.nodes.length + " 节点快照") +
        '</span><span class="mono vtime">' +
        new Date(version.createdAt).toLocaleString("zh-CN", { hour12: false }) +
        "</span>" +
        (restorable
          ? '<button class="tool-btn" type="button" data-restore-version="' +
            escapeHtml(version.id) +
            '">恢复此版本</button>'
          : '<span class="vlegacy">仅节点快照 · 不可恢复</span>') +
        "</div>"
      );
    })
    .join("");
}

function projectDetailMarkup(key) {
  var context = PROJECT_CONTEXTS[key] || PROJECT_CONTEXTS.general,
    graph = projectGraphFor(key),
    stats = projectStats(graph);
  if (!graph) return "";
  // 主节点按画布坐标排序，子流程节点紧跟各自的父节点展示
  var sorted = graph.nodes.slice().sort(function (a, b) {
    return a.x - b.x || a.y - b.y;
  });
  var nodes = [];
  sorted
    .filter(function (node) {
      return !node.subflow;
    })
    .forEach(function (node) {
      nodes.push(node);
      sorted
        .filter(function (child) {
          return child.subflow && child.parentId === node.id;
        })
        .sort(function (a, b) {
          return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
        })
        .forEach(function (child) {
          nodes.push(child);
        });
    });
  var byNodeId = {};
  graph.nodes.forEach(function (node) {
    byNodeId[node.id] = node;
  });
  var groups = {};
  nodes.forEach(function (node) {
    // 子流程节点归入父节点所在阶段，避免因坐标偏移被拆散
    var anchorNode = node.subflow && byNodeId[node.parentId] ? byNodeId[node.parentId] : node;
    var phase = projectPhaseName(anchorNode);
    (groups[phase] || (groups[phase] = [])).push(node);
  });
  var phasesHtml = PROJECT_PHASES.filter(function (phase) {
    return groups[phase] && groups[phase].length;
  })
    .map(function (phase, index) {
      return (
        '<section class="flow-phase-group"><div class="flow-phase-head"><span class="mono">PHASE 0' +
        (index + 1) +
        "</span><b>" +
        escapeHtml(phase) +
        '</b><span class="mono cnt">' +
        groups[phase].length +
        " 节点</span></div>" +
        groups[phase].map(flowNodeRowMarkup).join("") +
        "</section>"
      );
    })
    .join("");
  return (
    '<div class="pfd-head"><div><div class="eyebrow">FULL FLOW · ' +
    escapeHtml(context.code) +
    "</div><h2>" +
    escapeHtml(context.name) +
    " · 全部流程</h2></div>" +
    '<div class="pfd-meta"><span class="mono">' +
    stats.done +
    " / " +
    stats.total +
    ' 已完成</span><button class="page-action" type="button" data-project-enter="' +
    escapeHtml(key) +
    '">进入该项目工作台</button></div></div>' +
    phasesHtml +
    '<div class="flow-phase-group versions"><div class="flow-phase-head"><span class="mono">VERSIONS</span><b>流程版本历史</b></div>' +
    projectVersionsMarkup(key) +
    "</div>"
  );
}

function restoreFlowVersion(id) {
  var version = (appState.flowVersions || []).find(function (item) {
    return item.id === id;
  });
  if (!version) return;
  if (!Array.isArray(version.edges) || !version.edges.length) {
    showToast("该版本为旧格式快照（缺少连线数据），无法恢复。");
    return;
  }
  var graph = {
    nodes: cloneValue(version.nodes),
    edges: version.edges.map(function (edge) {
      return edge.slice();
    }),
    analysis: cloneValue(version.analysis) || cloneValue(appState.analysis),
    createdAt: new Date().toISOString(),
    restoredFrom: version.id
  };
  if (version.scenario === appState.scenario) {
    pushFlowUndo("恢复版本 " + version.id);
    appState.graphs[version.scenario] = cloneValue(graph);
    rebuildGraph(graph);
    appState.statuses = {};
    NODES.forEach(function (node) {
      appState.statuses[node.id] = node.status;
    });
    appState.analysis = cloneValue(graph.analysis) || appState.analysis;
    applyStateToUi();
  } else {
    appState.graphs[version.scenario] = cloneValue(graph);
  }
  saveState();
  logEvent(
    "success",
    "VERSION",
    null,
    "流程版本已恢复",
    version.id + " · " + (SCENARIOS[version.scenario] || SCENARIOS.general).name
  );
  showToast("已恢复版本 " + version.id + "。");
  renderProjectsView();
}

function renderProjectsView() {
  var grid = document.getElementById("projectFlowGrid");
  if (!grid) return;
  if (!selectedProjectKey || !PROJECT_CONTEXTS[selectedProjectKey])
    selectedProjectKey = appState.scenario;
  var keys = projectKeys(),
    totalNodes = 0,
    doneNodes = 0,
    activeProjects = 0;
  keys.forEach(function (key) {
    var stats = projectStats(projectGraphFor(key));
    totalNodes += stats.total;
    doneNodes += stats.done;
    if (stats.total && stats.done < stats.total) activeProjects++;
  });
  document.getElementById("projectTotalMetric").textContent = keys.length;
  document.getElementById("projectActiveMetric").textContent = activeProjects;
  document.getElementById("projectNodeMetric").textContent = totalNodes
    ? Math.round((doneNodes / totalNodes) * 100) + "%"
    : "—";
  document.getElementById("projectVersionMetric").textContent = (
    appState.flowVersions || []
  ).length;
  grid.innerHTML = keys.map(projectCardMarkup).join("");
  var detail = document.getElementById("projectFlowDetail"),
    detailHtml = projectDetailMarkup(selectedProjectKey);
  detail.hidden = !detailHtml;
  detail.innerHTML = detailHtml;
  document.querySelectorAll("[data-project-enter]").forEach(function (button) {
    button.onclick = function () {
      switchProject(button.dataset.projectEnter);
    };
  });
  document.querySelectorAll("[data-project-inspect]").forEach(function (button) {
    button.onclick = function () {
      selectedProjectKey = button.dataset.projectInspect;
      renderProjectsView();
      var panel = document.getElementById("projectFlowDetail");
      if (panel && !panel.hidden) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      logEvent(
        "info",
        "PROJECT",
        null,
        "查看项目全部流程",
        (PROJECT_CONTEXTS[selectedProjectKey] || {}).name || selectedProjectKey
      );
    };
  });
  document.querySelectorAll("[data-restore-version]").forEach(function (button) {
    button.onclick = function () {
      restoreFlowVersion(button.dataset.restoreVersion);
    };
  });
}

function initProjectsView() {
  var newTask = document.getElementById("projectsNewTaskBtn");
  if (newTask)
    newTask.addEventListener("click", function () {
      document.getElementById("newTaskBtn").click();
    });
}
