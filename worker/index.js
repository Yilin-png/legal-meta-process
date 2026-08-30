/**
 * worker/index.js —— 可选的边缘入口（默认未接入 wrangler.toml 的 main）。
 *
 * 接入步骤：
 *   1. 在 wrangler.toml 取消注释 main / assets.binding / run_worker_first
 *   2. 把 LMPApi 与 engine.js 替换为对本 Worker 的 fetch
 *
 * 预留契约（与 README「后端对接指南」一致）：
 *   GET    /api/health
 *   GET    /api/workspace/state
 *   PUT    /api/workspace/state
 *   DELETE /api/workspace/state
 *   POST   /api/orchestrate
 */

const json = (body, status) =>
  new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({
        ok: true,
        service: "legal-meta-process",
        persistence: "localStorage",
        orchestration: "engine.js"
      });
    }

    if (url.pathname.startsWith("/api/")) {
      return json(
        {
          error: "not_implemented",
          path: url.pathname,
          message:
            "编排与状态仍由前端 engine.js / LMPApi 处理。把 wrangler.toml 的 main 打开后在此实现。"
        },
        501
      );
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  }
};
