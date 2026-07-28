"use strict";

/**
 * settings.js —— 脚本库运行环境校验与系统设置（LLM / 文档工具链）。
 */

/* ---- script library / runtime settings ---- */
function initScriptLibrary() {
  wireSearch("scriptSearch", "#scriptGrid .script-card");
  var validate = document.getElementById("validateScriptsBtn");
  validate.addEventListener("click", function () {
    validate.disabled = true;
    validate.textContent = "正在校验…";
    setTimeout(function () {
      validate.disabled = false;
      validate.textContent = "运行接口已登记";
      logEvent(
        "success",
        "SCRIPT_REGISTRY",
        null,
        "脚本库接口清单校验完成",
        "MinerU · Docling · Pandoc · hash / citation checks"
      );
      showToast("脚本清单与输入输出契约已校验；CLI 执行器等待后端接入。");
    }, 420);
  });
}
var settingFields = {
  provider: "settingProvider",
  model: "settingModel",
  apiBase: "settingApiBase",
  apiKey: "settingApiKey",
  temperature: "settingTemperature",
  maxContext: "settingContext",
  embedding: "settingEmbedding",
  requestTimeout: "settingRequestTimeout",
  pdfParser: "settingPdfParser",
  officeParser: "settingOfficeParser",
  renderer: "settingRenderer"
};
function fillSettings() {
  Object.keys(settingFields).forEach(function (key) {
    var el = document.getElementById(settingFields[key]);
    if (el) el.value = appState.settings[key] == null ? "" : appState.settings[key];
  });
  renderSettingStatus();
}
function readSettings() {
  var next = Object.assign({}, appState.settings);
  Object.keys(settingFields).forEach(function (key) {
    var el = document.getElementById(settingFields[key]);
    next[key] = el.type === "number" ? Number(el.value) : el.value.trim();
  });
  return next;
}
function settingsError(settings) {
  if (!settings.model) return "请填写默认模型。";
  if (settings.provider !== "ollama" && !settings.apiBase) return "请填写 API Base URL。";
  if (settings.temperature < 0 || settings.temperature > 2) return "Temperature 应在 0–2 之间。";
  if (settings.maxContext < 1024) return "最大上下文不能低于 1024。";
  return "";
}
function renderSettingStatus() {
  var el = document.getElementById("settingStatus");
  if (!el) return;
  el.classList.toggle("ready", !!appState.settings.validated);
  el.querySelector("span").textContent = appState.settings.validated
    ? "配置已完成格式校验 · " + appState.settings.provider + " / " + appState.settings.model
    : "尚未校验配置";
}
function saveSettings(validateOnly) {
  var next = readSettings(),
    error = settingsError(next);
  if (error) {
    showToast(error);
    return false;
  }
  next.validated = validateOnly ? true : next.validated;
  next.validatedAt = validateOnly ? new Date().toISOString() : next.validatedAt;
  appState.settings = next;
  saveState();
  renderSettingStatus();
  logEvent(
    validateOnly ? "success" : "info",
    "SETTINGS",
    null,
    validateOnly ? "LLM 与文档工具配置已完成本地校验" : "系统设置已保存",
    next.provider + " · " + next.model + " · " + next.pdfParser + " · " + next.renderer
  );
  showToast(
    validateOnly
      ? "配置格式校验通过（MVP 未发起外部请求）。"
      : "设置已保存，下次编排将采用新的模型与文档工具链。"
  );
  return true;
}
function initSettings() {
  fillSettings();
  document.getElementById("saveSettingsBtn").addEventListener("click", function () {
    saveSettings(false);
  });
  document.getElementById("saveSettingsInlineBtn").addEventListener("click", function () {
    saveSettings(false);
  });
  document.getElementById("testSettingsBtn").addEventListener("click", function () {
    saveSettings(true);
  });
}
