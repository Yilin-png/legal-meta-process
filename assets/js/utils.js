"use strict";

/**
 * utils.js —— 通用工具函数（无业务依赖）。
 */

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}
function scoreLevel(score) {
  return score >= 75 ? "高" : score >= 55 ? "中高" : score >= 35 ? "中" : "低";
}
function keywordCount(text, regex) {
  var matches = text.match(regex);
  return matches ? new Set(matches).size : 0;
}

function compactUnique(values) {
  return Array.from(
    new Set(
      (values || [])
        .map(function (value) {
          return String(value || "").trim();
        })
        .filter(Boolean)
    )
  );
}
function moduleLines(value) {
  return Array.isArray(value)
    ? value
        .map(function (item) {
          return String(item || "").trim();
        })
        .filter(Boolean)
    : String(value || "")
        .split(/\r?\n/)
        .map(function (item) {
          return item.trim();
        })
        .filter(Boolean);
}

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
  });
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value == null ? null : value));
}

function formatFileSize(size) {
  if (size < 1024) return size + " B";
  if (size < 1048576) return Math.ceil(size / 1024) + " KB";
  return (size / 1048576).toFixed(1) + " MB";
}

var toastTimer = null;
function showToast(message) {
  var toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove("show");
  }, 2600);
}
