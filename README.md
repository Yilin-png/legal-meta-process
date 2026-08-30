# 法律元流程 · 工作台（Legal Meta-Process）

一个「由 AI 与专业律师协同驱动的法律流程制造机」的前端原型（MVP）。

系统从法律任务的自然语言描述与附件出发，按**可调整的显式规则**计算复杂度、风险与编排自主度，
在「固定脚本 ↔ 自主探索」光谱上装配一条由五类节点组成的处理链路：

| 节点类型 | 说明 |
| --- | --- |
| 规则自动化 `auto` | 显式规则、阈值和状态机；路径可解释、结果可复算 |
| 固定脚本 `script` | 版本化命令（MinerU / Docling / Pandoc 等）；相同输入产生相同输出 |
| AI 辅助 `ai` | 概率模型执行理解、匹配或起草；保留依据并设置人工门禁 |
| 专家审阅 `expert` | 具名律师承担专业判断与复核责任 |
| 专家会诊 `consult` | 多专业共同处理分歧，记录共识、保留意见与升级决策 |

流程图可编辑（拖拽布局、节点增删改、撤销、版本快照），运行留痕（审计日志、输入/输出快照），
成果可沉淀（AI 流程 → 候选模组 → 律师审定 → 正式模组库）。

> **纯前端原型**：所有数据仅保存在浏览器 `localStorage`，不发起任何外部 API 请求。
> 「AI 分析」由 `engine.js` 中的确定性规则引擎模拟，接入真实模型见下方《后端对接指南》。

## 运行方式

零依赖静态页面，两种方式任选：

```bash
# 方式一：直接用浏览器打开
open index.html

# 方式二：本地静态服务（推荐，与生产环境行为一致）
python3 -m http.server 8080
# 浏览器访问 http://localhost:8080/
```

## 目录结构

```
.
├── index.html              # 页面骨架（9 个 hash 路由视图 + 各弹窗）
├── assets/
│   ├── css/main.css        # 全局样式（设计令牌见 :root 变量）
│   └── js/                 # 按依赖顺序加载的经典脚本（见 index.html 注释）
│       ├── utils.js        # 通用工具（escapeHtml / clone / toast …）
│       ├── data.js         # 静态种子数据（场景、节点、默认规则与设置）
│       ├── equity-catalog.js # ★ 股权投融资精编目录：6 个完整模组 + 11 个完整 Skill
│       ├── scenario-catalogs.js # ★ 劳动争议 + 数据合规精编目录：8 个模组 + 11 个 Skill
│       ├── api.js          # ★ 数据访问层 LMPApi（后端接入的唯一改动点）
│       ├── engine.js       # 规则评分与流程装配引擎（可整体替换为服务端编排）
│       ├── store.js        # appState 状态、持久化装载与 schema 迁移
│       ├── canvas.js       # 流程画布：渲染、缩放、拖拽、子流程展开
│       ├── detail.js       # 右侧详情面板与编排概览
│       ├── workspace.js    # 工作台动作：编排、滑杆、无损项目切换、附件、导出、模拟运行
│       ├── projects.js     # 项目流程页：项目组合总览、全流程明细、版本恢复
│       ├── resources.js    # 模组/知识/脚本/专家资源库与候选库治理
│       ├── editor.js       # 节点编辑器、布局编辑、撤销栈、规则编辑器
│       ├── logs.js         # 运行日志监控
│       ├── settings.js     # 系统设置与脚本环境校验
│       ├── router.js       # hash 路由
│       └── app.js          # 启动入口（initMvp + 载入动画）
├── tests/smoke.mjs         # Playwright 冒烟测试（29 项交互走查）
├── package.json            # 开发工具链（prettier / playwright，页面本体零依赖）
├── wrangler.toml           # Cloudflare Workers 静态资源部署
├── worker/index.js        # 预留边缘入口（默认未启用；接入 /api 时打开）
└── scripts/prepare-dist.mjs # 打包公开静态资源到 dist/
```

**脚本模块化约定**：为保持「双击 index.html 即可运行」（`file://` 下 ES Module 会被 CORS
拦截），各模块以经典 `<script>` 按依赖顺序加载、共享顶层作用域；新增代码应仿照 `api.js`
使用 IIFE + 单一命名空间对象。引入构建工具后可平滑迁移为 ES Module。

## 核心概念

- **项目流程页与无损切换**：侧栏「项目流程」集中呈现全部项目——项目卡片（进度、
  节点类型构成、事项信息）、单项目全流程分阶段明细、流程版本历史与一键恢复。
  项目切换（含顶栏胶囊）为**无损软切换**：各项目的任务文本（`appState.tasks`）、
  流程图与节点状态独立保存（`syncGraphSnapshot()` 实时回写快照），随切随回；
  从未装配过的项目才用示例任务做首次编排。
- **精编资产目录（equity-catalog.js + scenario-catalogs.js）**：三个演示场景
  共配有手工撰写的完整示例——14 个流程模组（`MODULE_CATALOG`，逐阶段写明
  契约 / 调用 Skill / 升级门禁：股权投融资 6 个、劳动争议 4 个、数据合规 4 个）
  与 22 个 Skill（`SKILL_CATALOG`，含 System Prompt、执行步骤、输入输出 Schema、
  工具、知识引用与质检项）。专业议题通过 `topicCandidates` 的 `module` 字段
  显式绑定模组；`moduleDefinitionByName()` 优先采用目录定义，未命中时回退为
  `defaultModuleProfile()` 关键词画像；人工编辑纵深后目录 stages 自动让位。
- **Skill 目录**：流程模组库第三个页签，卡片列表 + 详情弹窗；画布子流程面板中
  每个阶段的 Skill 标签可点击直达详情。
- **链路模拟运行**：画布工具栏「▶ 模拟运行」按拓扑序逐节点推进状态，写入
  审计日志与输入 / 输出快照，可随时停止，跑完即完成「任务 → 编排 → 执行 →
  交付」的全流程演示。
- **场景（scenario）**：`inferScenario()` 按关键词把任务归入 `equity`（股权投融资）/
  `labor`（劳动争议）/ `data`（数据合规）/ `general` 四个内置场景，各有项目上下文、
  专业议题候选与资源种子。
- **编排规则（orchestrationRule）**：约 25 个可调参数（基础分、阈值、加减分），
  决定专业议题数量、脚本/混合/探索模式与是否触发会诊；可在工作台「调整规则」中编辑，
  保存后立即重新编排。
- **候选库治理**：AI 流程沉淀与手工/导入模组一律先进候选库，须由具名律师完成四项
  审定门禁并填写审定意见后才发布进正式模组库，才可被项目调用。
- **稳定节点编号（stableKey）**：重新编排时，人工对节点的修改按 stableKey 保留
  （规则中 `preserveEdits` 可关闭）。

## 数据模型（appState 概要）

整份工作台状态持久化于 `localStorage["legalMetaProcessMvp.v1"]`，结构版本号
`GRAPH_SCHEMA_VERSION`（不兼容升级时 +1，旧图缓存自动丢弃重建）。

```
appState
├── scenario / task / autonomy / analysis     # 当前场景、任务文本与评分画像
├── orchestrationRule                         # 可调编排规则
├── graphs[scenario]                          # 各场景装配好的流程图 {nodes, edges, analysis}
├── statuses / nodeOverrides / nodeRuns       # 节点状态、人工覆盖、运行快照
├── selected {modules,knowledge,scripts,experts}   # 本任务选用的资源
├── attachments[scenario]                     # 任务附件（仅元数据与文本摘要）
├── customModules / customKnowledge / customExperts # 用户自建资产（含候选库生命周期）
├── promptAssets / skillAssets                # Prompt / Skill 接口资产登记
├── assetEdits                                # 对内置资源条目的就地编辑
├── settings                                  # LLM 与文档工具链配置
├── flowVersions / undoStack / logs           # 版本快照、撤销栈、审计日志（上限 300 条）
└── updatedAt
```

## 后端对接指南

前端已把「数据持久化」与「编排计算」收敛到两个可替换点：

### 1. 持久化 —— 替换 `assets/js/api.js`

`LMPApi` 是全部读写的唯一入口，替换其实现即可切到服务端：

| 方法 | 建议端点 |
| --- | --- |
| `LMPApi.loadState()` | `GET /api/workspace/state` |
| `LMPApi.saveState(state)` | `PUT /api/workspace/state` |
| `LMPApi.clearState()` | `DELETE /api/workspace/state` |
| `LMPApi.downloadFile(...)` | 可改为服务端生成（如 Pandoc 渲染后返回文件流） |

### 2. 编排计算 —— 替换 `assets/js/engine.js`

`analyzeLegalTask()` 与 `assembleWorkflow()` 是纯函数（输入任务文本/附件/规则，
输出评分画像与 `{nodes, edges}` 图数据），可整体替换为：

```
POST /api/orchestrate
  body:    { task, attachments[], orchestrationRule, scenario? }
  returns: { analysis, graph: { nodes[], edges[] } }
```

节点与 Agent 的字段契约见 `data.js` 的 `NODES` 样例与 `engine.js` 的
`defaultAgent()`（含 systemPrompt / instructions / inputSchema / outputSchema /
tools / approvalPolicy 等，均已在节点编辑器中可视化编辑）。

模组与 Skill 目录（`equity-catalog.js` 的 `MODULE_CATALOG` / `SKILL_CATALOG`）
即是资产服务的数据契约样例，建议端点：

```
GET /api/modules        → MODULE_CATALOG 形状（含 stages 逐阶段契约）
GET /api/skills         → SKILL_CATALOG 形状（含 prompt / schema / 质检项）
```

### 3. 其余预留接口

- **附件解析**：`handleTaskAttachments()` 目前只登记元数据与文本摘要，
  上传与 MinerU / Docling 解析应走服务端。
- **脚本执行**：脚本库「校验运行环境」为本地模拟，需接 CLI 执行器。
- **设置页 API Key**：原型存于浏览器本地，生产必须改为服务端密钥托管
  （页面内已有提示文案）。
- **专家网络**：「邀请专家」目前写入本地档案，可对接律所人员目录与档期系统。

## 发布到 Cloudflare

选用 **Workers + Static Assets**，不用 Pages。

当前原型是纯静态页（hash 路由、数据在 `localStorage`），Workers 可以直接托管
`dist/`，静态资源请求不计费，和 Pages 一样。选 Workers 是因为仓库已经把后端收敛到
两个替换点（`LMPApi`、`analyzeLegalTask` / `assembleWorkflow`）：下一步把编排 API、
状态持久化、附件解析接到同一个 Worker 即可，不必再从 Pages 迁一次。Cloudflare 对新项目
也推荐从 Workers 起步；Pages 仍可用，但新能力优先落在 Workers。

```bash
npx wrangler login
npm run deploy                 # 打包 dist/ 并 wrangler deploy
# 本地预览边缘行为
npx wrangler@4 dev --assets dist
```

GitHub Actions（`.github/workflows/deploy.yml`）在 `main` 上自动发布。请在仓库
Settings → Secrets 添加：

| Secret | 说明 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | 权限含 `Account.Cloudflare Workers` 编辑 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 账号 ID |

首次发布后地址为 `https://legal-meta-process.<subdomain>.workers.dev`。也可在
Workers 控制台绑定自定义域名。

接入真实后端时：在 `wrangler.toml` 打开 `main`、`assets.binding` 与
`run_worker_first = ["/api/*"]`，在 `worker/index.js` 实现 README 中的端点。

## 开发

```bash
npm install          # 安装 prettier 与 playwright（仅开发用）
npm run format       # 统一代码格式
npm test             # 冒烟测试：需本地 8901 端口静态服务与 Chromium
npm run build:cf     # 生成 Cloudflare 发布目录 dist/
```

冒烟测试走查全部路由与核心交互（编排、滑杆重装配、撤销、规则编辑、导出下载、
专家邀请、模组候选库、Skill 目录与详情弹窗、子流程精编契约、链路模拟运行、
刷新持久化），并断言零 console 报错。

## 已知限制

- 数据仅存于当前浏览器，清除站点数据即丢失；多人协作需后端。
- 「AI 分析」为关键词规则模拟，评分与真实模型判断存在差距。
- 附件不上传内容，仅登记文件名/大小/哈希占位与文本摘要。
- 移动端仅做了基础响应式适配，主要面向桌面演示。

---

*本仓库最初为单文件原型 `legal-meta-process.html`（见 git 历史），
已重构为当前多文件结构。*
