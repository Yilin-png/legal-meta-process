"use strict";

/**
 * api.js —— 数据访问层（Data Access Layer）。
 *
 * 当前 MVP 以浏览器 localStorage 作为存储后端，所有持久化与文件导出统一经由
 * 本层完成；上层业务代码不直接触碰 localStorage。接入真实后端时，只需把本
 * 文件内各方法的实现替换为 fetch 调用（建议端点见 README「后端对接指南」），
 * 其余模块无需改动。
 *
 * 端点映射建议：
 *   loadState()   → GET  /api/workspace/state
 *   saveState()   → PUT  /api/workspace/state
 *   clearState()  → DELETE /api/workspace/state
 *   （编排计算见 engine.js，可整体替换为 POST /api/orchestrate）
 */
var LMPApi = (function () {
  var STORAGE_KEY = "legalMetaProcessMvp.v1";

  return {
    STORAGE_KEY: STORAGE_KEY,

    /** 读取整份工作台状态；无数据或解析失败时返回 null。 */
    loadState: function () {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      } catch (error) {
        return null;
      }
    },

    /** 持久化整份工作台状态；返回是否成功（配额溢出等场景返回 false）。 */
    saveState: function (state) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        return true;
      } catch (error) {
        return false;
      }
    },

    /** 清空本地持久化数据（供调试与重置使用）。 */
    clearState: function () {
      try {
        localStorage.removeItem(STORAGE_KEY);
        return true;
      } catch (error) {
        return false;
      }
    },

    /**
     * 以浏览器下载的方式导出文本文件。
     * @param {string} filename 下载文件名
     * @param {string} content  文件内容
     * @param {string} mime     MIME 类型（如 "text/markdown;charset=utf-8"）
     */
    downloadFile: function (filename, content, mime) {
      var blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 500);
    }
  };
})();
