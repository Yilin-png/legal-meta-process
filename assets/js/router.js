"use strict";

/**
 * router.js —— hash 路由与视图切换。
 */

/* ---- hash router / view switching ---- */
var ROUTES = {
  about: { title: "项目介绍", kicker: "LEGAL META-PROCESS" },
  workspace: { title: "项目工作台", kicker: "PROJECT WORKSPACE" },
  projects: { title: "项目流程", kicker: "PROJECT FLOWS" },
  modules: { title: "流程模组库", kicker: "PROCESS MODULES" },
  knowledge: { title: "知识库", kicker: "KNOWLEDGE BASE" },
  scripts: { title: "脚本库", kicker: "DETERMINISTIC SCRIPTS" },
  experts: { title: "专家网络", kicker: "EXPERT NETWORK" },
  logs: { title: "运行日志", kicker: "RUNTIME MONITOR" },
  settings: { title: "设置", kicker: "SYSTEM CONFIGURATION" }
};
var routeLinks = document.querySelectorAll("[data-route-link]");
var routeViews = document.querySelectorAll("[data-route-view]");
var routeKicker = document.getElementById("routeKicker");

function routeFromHash() {
  var route = window.location.hash.replace(/^#\/?/, "").split(/[?&]/)[0];
  return ROUTES[route] ? route : "workspace";
}
function applyRoute() {
  var route = routeFromHash();
  routeLinks.forEach(function (link) {
    var active = link.getAttribute("data-route-link") === route;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  routeViews.forEach(function (view) {
    view.hidden = view.getAttribute("data-route-view") !== route;
  });
  routeKicker.textContent = ROUTES[route].kicker;
  document.title = ROUTES[route].title + " · 法律元流程";
  if (route === "logs" && appState) renderLogs();
  if (route === "projects" && typeof renderProjectsView === "function") renderProjectsView();
  if (route === "workspace")
    setTimeout(function () {
      if (typeof fitCanvas === "function" && typeof canvasFitMode !== "undefined" && canvasFitMode)
        fitCanvas(false);
    }, 0);
}
if (!ROUTES[window.location.hash.replace(/^#\/?/, "").split(/[?&]/)[0]]) {
  history.replaceState(null, "", "#/workspace");
}
window.addEventListener("hashchange", function () {
  applyRoute();
  window.scrollTo(0, 0);
});
applyRoute();
