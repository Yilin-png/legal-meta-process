"use strict";

/**
 * canvas.js —— 流程装配图：几何计算、连线与节点渲染、泳道、子流程展开、
 * 缩放/全屏控制、节点选中与删除。
 */

var byId = {};
NODES.forEach(function (n) {
  byId[n.id] = n;
});

/* ---- geometry ---- */
function nodeWidth(n) {
  var el = typeof nodeEls !== "undefined" && n ? nodeEls[n.id] : null;
  return el ? el.offsetWidth : n && n.subflow ? 104 : W;
}
function nodeHeight(n) {
  var el = typeof nodeEls !== "undefined" && n ? nodeEls[n.id] : null;
  return el ? el.offsetHeight : n && n.subflow ? 58 : H;
}
function anchor(n, s) {
  var w = nodeWidth(n),
    h = nodeHeight(n);
  if (s === "r") return { x: n.x + w, y: n.y + h / 2 };
  if (s === "l") return { x: n.x, y: n.y + h / 2 };
  if (s === "t") return { x: n.x + w / 2, y: n.y };
  return { x: n.x + w / 2, y: n.y + h };
}
function path(a, b, fs, ts) {
  var p1 = anchor(a, fs),
    p2 = anchor(b, ts);
  var dx = Math.max(46, Math.abs(p2.x - p1.x) / 2);
  var dy = Math.max(38, Math.abs(p2.y - p1.y) / 2);
  var c1 = { x: p1.x, y: p1.y },
    c2 = { x: p2.x, y: p2.y };
  if (fs === "r") c1.x += dx;
  else if (fs === "l") c1.x -= dx;
  else if (fs === "b") c1.y += dy;
  else c1.y -= dy;
  if (ts === "r") c2.x += dx;
  else if (ts === "l") c2.x -= dx;
  else if (ts === "b") c2.y += dy;
  else c2.y -= dy;
  return (
    "M" +
    p1.x +
    "," +
    p1.y +
    " C" +
    c1.x +
    "," +
    c1.y +
    " " +
    c2.x +
    "," +
    c2.y +
    " " +
    p2.x +
    "," +
    p2.y
  );
}

/* ---- render edges ---- */
var svg = document.getElementById("edges");
var SVGNS = "http://www.w3.org/2000/svg";
var edgeEls = [];
function mainCanvasEdgeData() {
  var visible = EDGES.filter(function (edge) {
      return !byId[edge[0]].subflow && !byId[edge[1]].subflow;
    }).map(function (edge) {
      return edge.slice();
    }),
    keys = new Set(
      visible.map(function (edge) {
        return edge[0] + ">" + edge[1];
      })
    );
  EDGES.forEach(function (edge) {
    var source = byId[edge[0]],
      target = byId[edge[1]];
    if (
      source &&
      source.subflow &&
      target &&
      !target.subflow &&
      source.parentId &&
      byId[source.parentId]
    ) {
      var key = source.parentId + ">" + target.id;
      if (!keys.has(key)) {
        visible.push([source.parentId, target.id, "r", "l"]);
        keys.add(key);
      }
    }
  });
  return visible;
}
function renderMainCanvasEdges() {
  svg.innerHTML = "";
  edgeEls = [];
  mainCanvasEdgeData().forEach(function (e) {
    var el = document.createElementNS(SVGNS, "path");
    el.setAttribute("d", path(byId[e[0]], byId[e[1]], e[2], e[3]));
    el.setAttribute("class", "edge");
    el.setAttribute("data-from", e[0]);
    el.setAttribute("data-to", e[1]);
    el.setAttribute("data-from-side", e[2] || "r");
    el.setAttribute("data-to-side", e[3] || "l");
    svg.appendChild(el);
    edgeEls.push(el);
  });
}
renderMainCanvasEdges();
function redrawEdges() {
  edgeEls.forEach(function (el) {
    var from = byId[el.getAttribute("data-from")],
      to = byId[el.getAttribute("data-to")];
    if (from && to)
      el.setAttribute(
        "d",
        path(
          from,
          to,
          el.getAttribute("data-from-side") || "r",
          el.getAttribute("data-to-side") || "l"
        )
      );
  });
}

/* ---- render nodes ---- */
var canvas = document.getElementById("canvas");
var canvasScroll = document.getElementById("canvasScroll"),
  canvasPanel = document.querySelector(".canvas-panel"),
  lanesLayer = document.getElementById("lanesLayer"),
  canvasScale = 1,
  canvasFitMode = true;
var nodeEls = {};
function renderProfessionalLanes() {
  lanesLayer.innerHTML = "";
  var groups = {};
  NODES.filter(function (n) {
    return n.professionalLine && n.spec;
  }).forEach(function (n) {
    (groups[n.spec] || (groups[n.spec] = [])).push(n);
  });
  Object.keys(groups).forEach(function (spec) {
    var items = groups[spec],
      minX = Math.min.apply(
        null,
        items.map(function (n) {
          return n.x;
        })
      ),
      maxX = Math.max.apply(
        null,
        items.map(function (n) {
          return n.x + nodeWidth(n);
        })
      ),
      minY = Math.min.apply(
        null,
        items.map(function (n) {
          return n.y;
        })
      ),
      maxY = Math.max.apply(
        null,
        items.map(function (n) {
          return n.y + nodeHeight(n);
        })
      ),
      lane = document.createElement("div"),
      tag = document.createElement("span");
    lane.className = "lane";
    lane.dataset.spec = spec;
    lane.style.left = minX - 14 + "px";
    lane.style.top = minY - 20 + "px";
    lane.style.width = maxX - minX + 28 + "px";
    lane.style.height = maxY - minY + 28 + "px";
    tag.className = "tag";
    tag.textContent = spec + (/线$/.test(spec) ? "" : "专业线");
    lane.appendChild(tag);
    lanesLayer.appendChild(lane);
  });
}
function hasExpandableSubflow(n) {
  return !!(
    n &&
    (n.professionalLine ||
      NODES.some(function (child) {
        return child.parentId === n.id;
      }))
  );
}
function expandIndicatorMarkup(n) {
  if (!hasExpandableSubflow(n)) return "";
  var children = NODES.filter(function (child) {
      return child.parentId === n.id;
    }),
    count = children.length || (n.depthSteps || []).length || 4;
  return (
    '<span class="node-expand-mark">点击展开 · ' +
    count +
    (children.length ? " 节点" : " 层") +
    "</span>"
  );
}
function closePhase3Depth() {
  var panel = canvas.querySelector(".phase3-depth-panel");
  if (panel) panel.remove();
}
function subflowGraphModel(n) {
  var childNodes = NODES.filter(function (child) {
      return child.parentId === n.id;
    }),
    modelNodes = [],
    modelEdges = [],
    topology = n.subflowTopology || "serial";
  if (childNodes.length) {
    var ids = new Set(
      childNodes.map(function (child) {
        return child.id;
      })
    );
    modelNodes = childNodes.map(function (child) {
      return {
        id: child.id,
        level: child.code,
        title: child.label,
        contract: child.input + " → " + child.output,
        skill: (child.res || [])[0] || child.exec,
        cat: child.cat
      };
    });
    modelEdges = EDGES.filter(function (edge) {
      return ids.has(edge[0]) && ids.has(edge[1]);
    }).map(function (edge) {
      return [edge[0], edge[1]];
    });
    var roots = modelNodes.filter(function (item) {
      return !modelEdges.some(function (edge) {
        return edge[1] === item.id;
      });
    });
    topology =
      roots.length > 1 ||
      modelNodes.some(function (item) {
        return (
          modelEdges.filter(function (edge) {
            return edge[0] === item.id;
          }).length > 1
        );
      })
        ? "parallel"
        : "serial";
  } else {
    var steps =
      n.depthSteps && n.depthSteps.length
        ? n.depthSteps
        : buildNodeDepth(n, n.origin === "library" ? moduleDefinitionByName(n.originRef) : null);
    modelNodes = steps.map(function (step, index) {
      return {
        id: "depth-" + index,
        level: step.level,
        title: step.title,
        contract: step.contract,
        skill: step.skill,
        cat: n.cat
      };
    });
    if ((topology === "parallel" || topology === "mixed") && modelNodes.length >= 4) {
      modelEdges.push(
        [modelNodes[0].id, modelNodes[1].id],
        [modelNodes[0].id, modelNodes[2].id],
        [modelNodes[1].id, modelNodes[3].id],
        [modelNodes[2].id, modelNodes[3].id]
      );
      for (var i = 3; i < modelNodes.length - 1; i++)
        modelEdges.push([modelNodes[i].id, modelNodes[i + 1].id]);
    } else
      for (var j = 0; j < modelNodes.length - 1; j++)
        modelEdges.push([modelNodes[j].id, modelNodes[j + 1].id]);
  }
  var remaining = modelNodes.slice(),
    placed = new Set(),
    stages = [];
  while (remaining.length) {
    var stage = remaining.filter(function (item) {
      return modelEdges
        .filter(function (edge) {
          return edge[1] === item.id;
        })
        .every(function (edge) {
          return placed.has(edge[0]);
        });
    });
    if (!stage.length) stage = [remaining[0]];
    stages.push(stage);
    stage.forEach(function (item) {
      placed.add(item.id);
    });
    remaining = remaining.filter(function (item) {
      return !placed.has(item.id);
    });
  }
  return {
    nodes: modelNodes,
    edges: modelEdges,
    stages: stages,
    topology: topology,
    childGraph: !!childNodes.length
  };
}
function openPhase3Depth(n) {
  if (!n || !hasExpandableSubflow(n)) return;
  var existing = canvas.querySelector(".phase3-depth-panel");
  if (existing && existing.dataset.depthFor === n.id) {
    closePhase3Depth();
    return;
  }
  closePhase3Depth();
  var model = subflowGraphModel(n),
    panel = document.createElement("section"),
    source = model.childGraph
      ? "当前节点内含子流程"
      : n.origin === "library"
        ? "流程模组库 · " + n.originRef
        : "AI 根据任务画像生成并等待沉淀",
    gates = moduleLines(n.moduleGates || ""),
    topologyLabel =
      { serial: "串行推进", parallel: "并行分支后汇合", mixed: "混合拓扑（并行 + 串行）" }[
        model.topology
      ] || "自定义拓扑";
  panel.className = "phase3-depth-panel";
  panel.dataset.depthFor = n.id;
  panel.dataset.topology = model.topology;
  panel.style.left = Math.max(470, Math.min(820, n.x + 190)) + "px";
  panel.innerHTML =
    '<div class="depth-panel-head"><div><div class="k">CLICK-TO-EXPAND · SUBFLOW TOPOLOGY</div><h3>' +
    escapeHtml(n.code + " " + n.label) +
    '</h3></div><button class="depth-panel-close" type="button" aria-label="关闭子流程">×</button></div><div class="depth-source">' +
    escapeHtml(source) +
    " · " +
    model.nodes.length +
    ' 个内部节点 · 自动识别串并行关系</div><div class="subflow-mode"><span class="mode">拓扑：' +
    escapeHtml(topologyLabel) +
    '</span><span>点击主流程节点统一展开</span></div><div class="subflow-graph">' +
    model.stages
      .map(function (stage, index) {
        return (
          '<section class="subflow-stage"><div class="subflow-stage-head"><span>STAGE ' +
          String(index + 1).padStart(2, "0") +
          "</span>" +
          (stage.length > 1
            ? '<span class="parallel">PARALLEL × ' + stage.length + "</span>"
            : "") +
          "</div>" +
          stage
            .map(function (step) {
              return (
                '<article class="depth-step"' +
                (model.childGraph
                  ? ' data-subflow-node="' + escapeHtml(step.id) + '" role="button" tabindex="0"'
                  : "") +
                '><span class="depth-level">' +
                escapeHtml(step.level) +
                "</span><b>" +
                escapeHtml(step.title) +
                "</b><p>" +
                escapeHtml(step.contract) +
                '</p><span class="skill-link" data-skill-link="' +
                escapeHtml(step.skill) +
                '" role="button" tabindex="0" title="查看 Skill 完整定义">↗ ' +
                escapeHtml(step.skill) +
                "</span></article>"
              );
            })
            .join("") +
          "</section>"
        );
      })
      .join("") +
    '</div><div class="depth-gates"><b>阶段门禁</b><br>' +
    escapeHtml(
      (gates.length ? gates : ["关键输入不完整或达到风险阈值时进入人工门禁"]).join(" · ")
    ) +
    "</div>";
  panel.addEventListener("click", function (ev) {
    ev.stopPropagation();
  });
  panel.querySelector(".depth-panel-close").addEventListener("click", closePhase3Depth);
  panel.querySelectorAll("[data-skill-link]").forEach(function (link) {
    function inspectSkill(ev) {
      ev.stopPropagation();
      if (typeof openSkillDetail === "function") openSkillDetail(link.dataset.skillLink);
    }
    link.addEventListener("click", inspectSkill);
    link.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inspectSkill(event);
      }
    });
  });
  panel.querySelectorAll("[data-subflow-node]").forEach(function (card) {
    function inspect() {
      var child = byId[card.dataset.subflowNode];
      if (!child) return;
      current = child.id;
      panel.querySelectorAll("[data-subflow-node]").forEach(function (item) {
        item.classList.toggle("active", item === card);
      });
      renderDetail(child);
      logEvent(
        "info",
        "SUBFLOW_NODE",
        child.id,
        "查看展开子流程节点",
        child.code + " · " + child.label
      );
    }
    card.addEventListener("click", inspect);
    card.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inspect();
      }
    });
  });
  canvas.appendChild(panel);
  if (canvasScale < 0.82) setCanvasZoom(0.82, false);
  setTimeout(function () {
    canvasScroll.scrollTo({
      left: Math.max(0, (parseFloat(panel.style.left) - 30) * canvasScale),
      top: 0,
      behavior: "smooth"
    });
  }, 0);
  logEvent(
    "info",
    "SUBFLOW",
    n.id,
    "点击展开子流程拓扑",
    model.nodes.length + " nodes · " + topologyLabel
  );
}
function originMarkup(n) {
  var kind =
      n.origin === "script" ? "script" : n.origin === "ai-generated" ? "generated" : "library",
    label = kind === "script" ? "脚本" : kind === "generated" ? "AI生成" : "模组";
  return (
    '<span class="origin-mark ' +
    kind +
    '" title="' +
    escapeHtml(n.generationReason || n.originRef || "") +
    '">' +
    label +
    "</span>"
  );
}
function nodeDeleteMarkup(n) {
  return (
    '<button class="node-delete" type="button" aria-label="删除 ' +
    escapeHtml(n.code) +
    " " +
    escapeHtml(n.label) +
    '" title="删除此流程">×</button>'
  );
}
function bindNodeInteractions(el, n) {
  el.addEventListener("click", function (ev) {
    if (ev.target.closest(".node-delete")) return;
    ev.stopPropagation();
    if (editMode && dragMoved) return;
    select(n.id);
    if (hasExpandableSubflow(n)) openPhase3Depth(n);
    else closePhase3Depth();
  });
  el.addEventListener("keydown", function (ev) {
    if ((ev.key === "Enter" || ev.key === " ") && !ev.target.closest(".node-delete")) {
      ev.preventDefault();
      select(n.id);
      if (hasExpandableSubflow(n)) openPhase3Depth(n);
      else closePhase3Depth();
    }
  });
}
NODES.forEach(function (n) {
  if (n.subflow) return;
  var el = document.createElement("div");
  el.className = "node " + n.cat;
  el.style.left = n.x + "px";
  el.style.top = n.y + "px";
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.setAttribute("data-id", n.id);
  el.setAttribute("data-spec", n.spec || "");
  el.setAttribute("data-parent-id", n.parentId || "");
  el.setAttribute("data-professional-line", n.professionalLine ? "true" : "false");
  el.setAttribute("data-expandable", hasExpandableSubflow(n) ? "true" : "false");
  el.setAttribute(
    "aria-label",
    n.code + " " + n.label + " · " + CAT[n.cat] + " · " + STAT[n.status].t
  );
  var specHtml = n.spec
    ? '<span class="spec" style="color:var(--expert)">' + escapeHtml(n.spec) + "</span>"
    : "";
  el.innerHTML =
    '<div class="n-top"><span class="code">' +
    n.code +
    "</span>" +
    specHtml +
    originMarkup(n) +
    nodeDeleteMarkup(n) +
    "</div>" +
    '<div class="n-title">' +
    escapeHtml(n.label) +
    "</div>" +
    '<div class="n-exec"><span class="stat-dot ' +
    n.status +
    '"></span>' +
    escapeHtml(shortExec(n.exec)) +
    expandIndicatorMarkup(n) +
    "</div>";
  bindNodeInteractions(el, n);
  canvas.appendChild(el);
  nodeEls[n.id] = el;
});
renderProfessionalLanes();
redrawEdges();
function shortExec(s) {
  return s.split("(")[0].split("·")[0].trim();
}
function refreshNode(n) {
  var el = nodeEls[n.id];
  if (!el) return;
  el.style.left = n.x + "px";
  el.style.top = n.y + "px";
  el.setAttribute("data-spec", n.spec || "");
  el.setAttribute("data-parent-id", n.parentId || "");
  el.setAttribute("data-professional-line", n.professionalLine ? "true" : "false");
  el.setAttribute("data-expandable", hasExpandableSubflow(n) ? "true" : "false");
  var keepIn = el.classList.contains("in"),
    keepSel = el.classList.contains("sel"),
    keepDim = el.classList.contains("dim");
  el.className =
    "node " +
    n.cat +
    (n.subflow ? " subflow" : "") +
    (keepIn ? " in" : "") +
    (keepSel ? " sel" : "") +
    (keepDim ? " dim" : "");
  el.setAttribute(
    "aria-label",
    n.code + " " + n.label + " · " + CAT[n.cat] + " · " + STAT[n.status].t
  );
  var specHtml = n.spec
    ? '<span class="spec" style="color:var(--expert)">' + escapeHtml(n.spec) + "</span>"
    : "";
  el.innerHTML =
    '<div class="n-top"><span class="code">' +
    n.code +
    "</span>" +
    specHtml +
    originMarkup(n) +
    nodeDeleteMarkup(n) +
    "</div>" +
    '<div class="n-title">' +
    escapeHtml(n.label) +
    "</div>" +
    '<div class="n-exec"><span class="stat-dot ' +
    n.status +
    '"></span>' +
    escapeHtml(shortExec(n.exec)) +
    expandIndicatorMarkup(n) +
    "</div>";
}
function refreshAllNodes() {
  NODES.forEach(refreshNode);
  redrawEdges();
  updateProgress();
  if (current) renderDetail(byId[current]);
  else renderOverview();
}
function rebuildGraph(graph) {
  closePhase3Depth();
  canvas.querySelectorAll(".node").forEach(function (el) {
    el.remove();
  });
  svg.innerHTML = "";
  installGraphData(graph, false);
  byId = {};
  NODES.forEach(function (n) {
    byId[n.id] = n;
  });
  edgeEls = [];
  nodeEls = {};
  renderMainCanvasEdges();
  NODES.forEach(function (n) {
    if (n.subflow) return;
    var el = document.createElement("div");
    el.className = "node " + n.cat + " in";
    el.style.left = n.x + "px";
    el.style.top = n.y + "px";
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.setAttribute("data-id", n.id);
    el.setAttribute("data-spec", n.spec || "");
    el.setAttribute("data-parent-id", n.parentId || "");
    el.setAttribute("data-professional-line", n.professionalLine ? "true" : "false");
    el.setAttribute("data-expandable", hasExpandableSubflow(n) ? "true" : "false");
    el.setAttribute(
      "aria-label",
      n.code + " " + n.label + " · " + CAT[n.cat] + " · " + STAT[n.status].t
    );
    var specHtml = n.spec
      ? '<span class="spec" style="color:var(--expert)">' + escapeHtml(n.spec) + "</span>"
      : "";
    el.innerHTML =
      '<div class="n-top"><span class="code">' +
      n.code +
      "</span>" +
      specHtml +
      originMarkup(n) +
      nodeDeleteMarkup(n) +
      '</div><div class="n-title">' +
      escapeHtml(n.label) +
      '</div><div class="n-exec"><span class="stat-dot ' +
      n.status +
      '"></span>' +
      escapeHtml(shortExec(n.exec)) +
      expandIndicatorMarkup(n) +
      "</div>";
    bindNodeInteractions(el, n);
    canvas.appendChild(el);
    nodeEls[n.id] = el;
  });
  current = null;
  var phaseHeads = canvas.querySelectorAll(".phase-head .pl");
  if (phaseHeads[2]) phaseHeads[2].textContent = "专业 Agent 并行研判";
  renderProfessionalLanes();
  redrawEdges();
  updateProgress();
  renderOverview();
  setTimeout(function () {
    if (canvasFitMode) fitCanvas(false);
  }, 0);
}

function setCanvasZoom(value, keepFit) {
  canvasScale = Math.max(0.3, Math.min(1.4, Math.round(value * 100) / 100));
  canvas.style.zoom = String(canvasScale);
  document.getElementById("canvasZoomLabel").textContent = Math.round(canvasScale * 100) + "%";
  if (!keepFit) canvasFitMode = false;
}
function fitCanvas(notify) {
  if (!canvasScroll.clientWidth) return;
  var widthScale = (canvasScroll.clientWidth - 12) / 1360,
    heightScale = canvasPanel.classList.contains("canvas-fullscreen")
      ? (canvasScroll.clientHeight - 12) / 620
      : 1;
  canvasFitMode = true;
  setCanvasZoom(Math.min(1, widthScale, heightScale), true);
  canvasScroll.scrollTo({ left: 0, top: 0, behavior: "auto" });
  if (notify) showToast("已适配全图 · " + Math.round(canvasScale * 100) + "%");
}
function focusCanvasNode(n) {
  if (!n) return;
  if (canvasScale < 0.58) setCanvasZoom(0.65, false);
  var left = (n.x + nodeWidth(n) / 2) * canvasScale - canvasScroll.clientWidth / 2,
    top = (n.y + nodeHeight(n) / 2) * canvasScale - canvasScroll.clientHeight / 2;
  canvasScroll.scrollTo({ left: Math.max(0, left), top: Math.max(0, top) });
}
function toggleCanvasFullscreen(forceClose) {
  var open = forceClose ? false : !canvasPanel.classList.contains("canvas-fullscreen"),
    button = document.getElementById("canvasFullscreenBtn");
  canvasPanel.classList.toggle("canvas-fullscreen", open);
  document.body.classList.toggle("canvas-open", open);
  button.textContent = open ? "退出全屏" : "全屏查看";
  button.setAttribute("aria-pressed", open ? "true" : "false");
  setTimeout(function () {
    fitCanvas(false);
  }, 0);
}
function initCanvasControls() {
  document.getElementById("canvasZoomOut").addEventListener("click", function () {
    setCanvasZoom(canvasScale - 0.1, false);
  });
  document.getElementById("canvasZoomIn").addEventListener("click", function () {
    setCanvasZoom(canvasScale + 0.1, false);
  });
  document.getElementById("canvasFitBtn").addEventListener("click", function () {
    fitCanvas(true);
  });
  document.getElementById("canvasFullscreenBtn").addEventListener("click", function () {
    toggleCanvasFullscreen(false);
  });
  document.getElementById("canvasFullscreenExitBtn").addEventListener("click", function () {
    toggleCanvasFullscreen(true);
  });
  if (window.ResizeObserver)
    new ResizeObserver(function () {
      if (canvasFitMode)
        setTimeout(function () {
          fitCanvas(false);
        }, 0);
    }).observe(canvasScroll);
  else
    window.addEventListener("resize", function () {
      if (canvasFitMode) fitCanvas(false);
    });
  setTimeout(function () {
    fitCanvas(false);
  }, 0);
}

/* ---- selection ---- */
var current = null;
function select(id) {
  current = id;
  Object.keys(nodeEls).forEach(function (k) {
    nodeEls[k].classList.toggle("sel", k === id);
    nodeEls[k].classList.toggle("dim", k !== id);
  });
  edgeEls.forEach(function (el) {
    var on = el.getAttribute("data-from") === id || el.getAttribute("data-to") === id;
    el.classList.toggle("hl", on);
  });
  renderDetail(byId[id]);
  focusCanvasNode(byId[id]);
}
function clearSel() {
  current = null;
  closePhase3Depth();
  Object.keys(nodeEls).forEach(function (k) {
    nodeEls[k].classList.remove("sel", "dim");
  });
  edgeEls.forEach(function (el) {
    el.classList.remove("hl");
  });
  renderOverview();
}
function deleteWorkflowNode(id) {
  var target = byId[id];
  if (!target) return;
  var removeIds = new Set([id]),
    changed = true;
  while (changed) {
    changed = false;
    NODES.forEach(function (node) {
      if (node.parentId && removeIds.has(node.parentId) && !removeIds.has(node.id)) {
        removeIds.add(node.id);
        changed = true;
      }
    });
  }
  if (NODES.length - removeIds.size < 1) {
    showToast("流程至少需要保留一个节点。");
    return;
  }
  pushFlowUndo("删除 " + target.code + " " + target.label);
  var removed = NODES.filter(function (node) {
      return removeIds.has(node.id);
    }),
    incoming = EDGES.filter(function (edge) {
      return !removeIds.has(edge[0]) && removeIds.has(edge[1]);
    }),
    outgoing = EDGES.filter(function (edge) {
      return removeIds.has(edge[0]) && !removeIds.has(edge[1]);
    }),
    nextNodes = NODES.filter(function (node) {
      return !removeIds.has(node.id);
    }).map(function (node) {
      return JSON.parse(JSON.stringify(node));
    }),
    nextEdges = EDGES.filter(function (edge) {
      return !removeIds.has(edge[0]) && !removeIds.has(edge[1]);
    }).map(function (edge) {
      return edge.slice();
    }),
    rewired = 0;
  incoming.forEach(function (from) {
    outgoing.forEach(function (to) {
      if (from[0] === to[1]) return;
      var exists = nextEdges.some(function (edge) {
        return edge[0] === from[0] && edge[1] === to[1];
      });
      if (!exists) {
        nextEdges.push([from[0], to[1], "r", "l"]);
        rewired++;
      }
    });
  });
  removed.forEach(function (node) {
    var key = node.stableKey || node.code;
    delete (appState.nodeOverrides[appState.scenario] || {})[key];
    delete (appState.nodeRuns[appState.scenario] || {})[key];
    delete appState.statuses[node.id];
  });
  var graph = {
    nodes: nextNodes,
    edges: nextEdges,
    analysis: appState.analysis,
    createdAt: new Date().toISOString(),
    manuallyEdited: true
  };
  appState.graphs[appState.scenario] = JSON.parse(JSON.stringify(graph));
  rebuildGraph(graph);
  appState.statuses = {};
  NODES.forEach(function (node) {
    appState.statuses[node.id] = node.status;
  });
  saveState();
  logEvent(
    "warn",
    "FLOW_EDITOR",
    id,
    "流程节点已删除",
    removed
      .map(function (node) {
        return node.code + " " + node.label;
      })
      .join("；") +
      " · 自动重连 " +
      rewired +
      " 条"
  );
  showToast("已删除「" + target.label + "」并安全重连上下游。");
}
canvas.addEventListener("click", function (ev) {
  var control = ev.target.closest(".node-delete");
  if (control) {
    ev.stopPropagation();
    var node = control.closest(".node");
    if (node) deleteWorkflowNode(node.dataset.id);
    return;
  }
  closePhase3Depth();
  clearSel();
});
