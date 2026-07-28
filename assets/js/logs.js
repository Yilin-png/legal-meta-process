"use strict";

/**
 * logs.js —— 运行日志：事件记录、筛选渲染与导出。
 */

/* ---- runtime log monitor ---- */
var logsPaused = false;
function logEvent(level, source, node, message, detail) {
  if (!appState || !appState.logs) return;
  appState.logs.push({
    id: "L-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
    time: new Date().toISOString(),
    level: level || "info",
    source: source || "SYSTEM",
    node: node || "—",
    message: message || "",
    detail: detail || ""
  });
  if (appState.logs.length > 300) appState.logs.splice(0, appState.logs.length - 300);
  saveState();
  if (!logsPaused) renderLogs();
}
function renderLogs() {
  if (!appState || !document.getElementById("logTableBody")) return;
  var q = document.getElementById("logSearch").value.trim().toLowerCase(),
    level = document.getElementById("logLevelFilter").value,
    body = document.getElementById("logTableBody");
  body.innerHTML = "";
  var filtered = appState.logs
    .filter(function (log) {
      return (
        (level === "all" || log.level === level) &&
        (!q ||
          (log.message + " " + log.detail + " " + log.source + " " + log.node)
            .toLowerCase()
            .indexOf(q) >= 0)
      );
    })
    .slice()
    .reverse();
  filtered.forEach(function (log) {
    var tr = document.createElement("tr"),
      time = document.createElement("td"),
      lvl = document.createElement("td"),
      source = document.createElement("td"),
      node = document.createElement("td"),
      event = document.createElement("td"),
      badge = document.createElement("span"),
      message = document.createElement("div"),
      detail = document.createElement("div");
    time.className = "log-time";
    time.textContent = new Date(log.time).toLocaleString("zh-CN", { hour12: false });
    badge.className = "log-level " + log.level;
    badge.textContent = log.level.toUpperCase();
    lvl.appendChild(badge);
    source.className = "log-source";
    source.textContent = log.source;
    node.className = "log-source";
    node.textContent = log.node;
    message.textContent = log.message;
    detail.className = "log-detail";
    detail.textContent = log.detail;
    event.append(message, detail);
    tr.append(time, lvl, source, node, event);
    body.appendChild(tr);
  });
  document.getElementById("logEmpty").style.display = filtered.length ? "none" : "block";
  document.getElementById("logTotalMetric").textContent = appState.logs.length;
  document.getElementById("logSuccessMetric").textContent = appState.logs.filter(function (l) {
    return l.level === "success";
  }).length;
  document.getElementById("logWarnMetric").textContent = appState.logs.filter(function (l) {
    return l.level === "warn" || l.level === "error";
  }).length;
  document.getElementById("logNodesMetric").textContent = new Set(
    appState.logs
      .map(function (l) {
        return l.node;
      })
      .filter(function (n) {
        return n && n !== "—";
      })
  ).size;
}
function exportLogs() {
  var payload = JSON.stringify(
    {
      project: (SCENARIOS[appState.scenario] || SCENARIOS.general).name,
      exportedAt: new Date().toISOString(),
      logs: appState.logs
    },
    null,
    2
  );
  LMPApi.downloadFile("法律元流程-运行日志.json", payload, "application/json;charset=utf-8");
  showToast("运行日志已导出。");
}
function initLogs() {
  if (!appState.logs.length)
    logEvent("success", "SYSTEM", null, "法律元流程运行时已启动", "本地 MVP · 日志监控已连接");
  document.getElementById("logSearch").addEventListener("input", renderLogs);
  document.getElementById("logLevelFilter").addEventListener("change", renderLogs);
  document.getElementById("exportLogsBtn").addEventListener("click", exportLogs);
  document.getElementById("clearLogsBtn").addEventListener("click", function () {
    appState.logs = [];
    saveState();
    renderLogs();
    showToast("运行日志已清空。");
  });
  document.getElementById("pauseLogsBtn").addEventListener("click", function () {
    logsPaused = !logsPaused;
    this.textContent = logsPaused ? "继续刷新" : "暂停刷新";
    document.getElementById("liveLogState").classList.toggle("paused", logsPaused);
    document.getElementById("liveLogState").querySelector("span").textContent = logsPaused
      ? "PAUSED"
      : "LIVE";
    if (!logsPaused) renderLogs();
  });
  renderLogs();
}
