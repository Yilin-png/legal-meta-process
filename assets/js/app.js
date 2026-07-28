"use strict";

/**
 * app.js —— 启动入口：交互初始化与载入动画。
 */

function initMvp() {
  if (
    !appState.selected.modules.length &&
    !appState.selected.knowledge.length &&
    !appState.selected.experts.length
  )
    seedScenarioResources(appState.scenario);
  if (!appState.selected.scripts.length)
    appState.selected.scripts = [
      "MinerU PDF / 扫描件转 Markdown",
      "Docling Office / PDF 结构化转换",
      "Pandoc Markdown 转 Word"
    ];
  renderCustomAssets();
  applyResourceEdits();
  addResourceButtons();
  applyStateToUi();
  syncAllResourceButtons();
  initModuleLibrary();
  initSkillCatalog();
  initModuleReview();
  initAssetIngestion();
  initResourceEditor();
  initFlowToModule();
  initFlowEditor();
  initRuleEditor();
  initInterventions();
  initCanvasControls();
  initLogs();
  initProjectSwitcher();
  initProjectsView();
  initAttachments();
  initScriptLibrary();
  initSettings();
  var taskInput = document.getElementById("taskInput");
  taskInput.addEventListener("input", function () {
    document.getElementById("taskCharCount").textContent = taskInput.value.length + " / 500";
  });
  document.getElementById("orchestrateBtn").addEventListener("click", function () {
    runOrchestration(taskInput.value, false);
  });
  document.getElementById("exportBtn").addEventListener("click", exportWorkflow);
  document.getElementById("simulateRunBtn").addEventListener("click", simulateWorkflowRun);
  wireSearch("knowledgeSearch", ".knowledge-grid .resource-card");
  wireSearch("expertSearch", ".expert-grid .expert-card");
  var modal = document.getElementById("taskModal"),
    modalInput = document.getElementById("modalTaskInput");
  function openModal() {
    modal.hidden = false;
    modalInput.value = "";
    setTimeout(function () {
      modalInput.focus();
    }, 0);
  }
  function closeModal() {
    modal.hidden = true;
  }
  document.getElementById("newTaskBtn").addEventListener("click", openModal);
  document.getElementById("closeTaskModal").addEventListener("click", closeModal);
  document.getElementById("cancelTaskModal").addEventListener("click", closeModal);
  modal.addEventListener("click", function (e) {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!modal.hidden) closeModal();
      if (!document.getElementById("assetModal").hidden) closeAssetModal();
      if (!document.getElementById("nodeEditorModal").hidden) closeNodeEditor();
      if (!document.getElementById("resourceEditorModal").hidden) closeResourceEditor();
      if (!document.getElementById("flowToModuleModal").hidden) closeFlowToModule();
      if (!document.getElementById("moduleReviewModal").hidden) closeModuleReview();
      if (!document.getElementById("ruleEditorModal").hidden) closeRuleEditor();
      if (!document.getElementById("skillDetailModal").hidden) closeSkillDetail();
      if (!document.getElementById("interventionLibraryModal").hidden) closeInterventionLibrary();
      if (!document.getElementById("interventionInsertModal").hidden) closeInterventionInsert();
      if (!document.getElementById("interventionActionModal").hidden) closeInterventionAction();
      closePhase3Depth();
      if (canvasPanel.classList.contains("canvas-fullscreen")) toggleCanvasFullscreen(true);
    }
  });
  document.querySelectorAll("[data-example]").forEach(function (b) {
    b.addEventListener("click", function () {
      modalInput.value = TASK_EXAMPLES[b.dataset.example];
      modalInput.focus();
    });
  });
  document.getElementById("createTaskBtn").addEventListener("click", function () {
    runOrchestration(modalInput.value, false, function () {
      closeModal();
      location.hash = "#/workspace";
    });
  });
  var expertAction = document.querySelector('[data-route-view="experts"] .page-action');
  if (expertAction)
    expertAction.addEventListener("click", function () {
      openAssetModal("experts");
    });
}

/* ---- load animation ---- */
var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduce) {
  Object.keys(nodeEls).forEach(function (k) {
    nodeEls[k].classList.add("in");
  });
} else {
  // trace edges
  edgeEls.forEach(function (el, i) {
    var len = el.getTotalLength();
    el.style.strokeDasharray = len;
    el.style.strokeDashoffset = len;
    el.style.transition = "stroke-dashoffset .55s ease " + (0.18 * i + 0.25) + "s";
  });
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      edgeEls.forEach(function (el) {
        el.style.strokeDashoffset = 0;
      });
    });
  });
  // rise nodes (ordered by column then row)
  var order = NODES.slice().sort(function (a, b) {
    return a.x - b.x || a.y - b.y;
  });
  order.forEach(function (n, i) {
    setTimeout(
      function () {
        if (nodeEls[n.id]) nodeEls[n.id].classList.add("in");
      },
      90 * i + 120
    );
  });
}

initMvp();
renderOverview();
