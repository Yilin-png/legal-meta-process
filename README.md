# 法律元流程 · 工作台（Legal Meta-Process）

一个「由 AI 与专业律师协同驱动的法律流程制造机」的前端原型（MVP）。

系统从法律任务的自然语言描述与附件出发，按**可调整的显式规则**计算复杂度、风险与编排自主度，
在「固定脚本 ↔ 自主探索」光谱上装配一条由六类节点组成的处理链路：

| 节点类型 | 说明 |
| --- | --- |
| 规则自动化 `auto` | 显式规则、阈值和状态机；路径可解释、结果可复算 |
| 固定脚本 `script` | 版本化命令（MinerU / Docling / Pandoc 等）；相同输入产生相同输出 |
| AI 辅助 `ai` | 概率模型执行理解、匹配或起草；保留依据并设置人工门禁 |
| 专家审阅 `expert` | 具名律师承担专业判断与复核责任 |
| 专家会诊 `consult` | 多专业共同处理分歧，记录共识、保留意见与升级决策 |
| 人工介入 `human` | 链路在此暂停，由具名责任人按**可自定义的介入方式**放行、退回或升级并留痕 |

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
│       ├── intervention.js # ★ 人工介入：介入方式库、节点门禁配置、运行期处理台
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
└── .prettierrc.json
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
- **人工介入（human-in-the-loop）**：链路中可显式安放「人工介入」节点，也可给任一
  既有节点挂人工门禁。**介入方式可自定义**——内置审批放行、复核修改、材料补充、
  方案决策、签发确认、升级会诊六种，每种定义了责任人、可选动作、需人工填写的字段、
  通知渠道、处理时限与超时策略；用户可直接修改内置方式或新增自定义方式
  （画布工具栏「＋ 人工介入」→「管理介入方式」，或节点编辑器 / 规则编辑器同名入口）。
  动作效果由动作名推断：含「退回 / 驳回 / 终止」为退回，含「升级 / 会诊」为升级，
  其余为放行。详见下方《人工介入》。
- **链路模拟运行**：画布工具栏「▶ 模拟运行」按拓扑序逐节点推进状态，写入
  审计日志与输入 / 输出快照，可随时停止，跑完即完成「任务 → 编排 → 执行 →
  交付」的全流程演示。运行到生效的人工门禁时**链路会真的暂停**并弹出处理台，
  由人工选择动作后才继续（超时策略为「自动放行」的门禁则记录留痕后直接放行）。
- **场景（scenario）**：`inferScenario()` 按关键词把任务归入 `equity`（股权投融资）/
  `labor`（劳动争议）/ `data`（数据合规）/ `general` 四个内置场景，各有项目上下文、
  专业议题候选与资源种子。
- **编排规则（orchestrationRule）**：约 30 个可调参数（基础分、阈值、加减分），
  决定专业议题数量、脚本/混合/探索模式、是否触发会诊，以及人工介入门禁的
  自动插入阈值、默认方式、默认时限与超时策略；可在工作台「调整规则」中编辑，
  保存后立即重新编排。
- **候选库治理**：AI 流程沉淀与手工/导入模组一律先进候选库，须由具名律师完成四项
  审定门禁并填写审定意见后才发布进正式模组库，才可被项目调用。
- **稳定节点编号（stableKey）**：重新编排时，人工对节点的修改按 stableKey 保留
  （规则中 `preserveEdits` 可关闭）。

## 人工介入

「人工介入」分三层，实现集中在 `assets/js/intervention.js`：

### 1. 介入方式库（怎么介入）

一种介入方式回答「谁来处理、能做什么、要填什么、多久处理完、超时怎么办」：

| 字段 | 含义 |
| --- | --- |
| `name` / `summary` | 方式名称与适用说明 |
| `actor` | 默认责任人 / 角色 |
| `actions[]` | 可选动作；效果按动作名推断（退回 / 升级 / 放行） |
| `form[]` | 处理时必须人工填写的字段 |
| `channel` | 通知渠道 |
| `slaHours` | 处理时限（小时） |
| `timeoutPolicy` | `block` 阻断等待 / `auto-pass` 超时自动放行 / `escalate` 超时升级 |
| `blocking` | 是否阻断链路（关闭则只生成待办与留痕） |
| `evidence` | 留痕要求 |

内置 6 种（`DEFAULT_INTERVENTION_MODES`）可直接改写，自定义方式可增删；
全部保存在 `appState.interventionModes`，被节点引用中的自定义方式不允许删除。

### 2. 节点级门禁（在哪里介入）

任一节点都可挂 `node.intervention`；`cat === "human"` 的节点本身即介入节点，门禁不可关闭。
节点配置在方式模板之上再覆盖责任人、时限、超时策略、动作与表单，并额外定义**触发方式**：

- `always` 始终介入
- `risk` 风险阈值触发（与当前任务 `analysis.riskScore` 比较）
- `manual` 仅人工发起（不拦截自动运行）

三种加入方式：画布工具栏「＋ 人工介入」插入独立门禁节点（自动改接上下游连线）、
节点编辑器「人工介入」区给既有节点挂门禁、编排规则自动插入
（风险 ≥ `humanGateRisk` 时插高风险门禁；`humanGateBeforeDelivery` 开启时在成果生成与
Pandoc 转换之间插签发门禁）。

### 3. 运行期处理（介入发生了什么）

模拟运行遇到生效且阻断的门禁时暂停，弹出处理台展示待决产出、可选动作与留痕表单；
处理结果写入 `appState.interventions[scenario][stableKey]` 与审计日志，并在节点详情、
流程导出中回显。动作效果决定链路走向：

| 效果 | 行为 |
| --- | --- |
| 放行 | 节点置为「已完成」，链路继续 |
| 退回 | 节点回到「进行中」，上游已完成节点重新打开，运行停止 |
| 升级 | 节点保持「进行中」并记录升级，运行停止 |
| 挂起（关闭弹窗） | 保持待办，运行挂起，可再次运行或在详情面板补处理 |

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
├── interventionModes                          # 人工介入方式库（内置可改 + 自定义）
├── interventions[scenario][stableKey]         # 人工介入处理记录（动作、意见、表单、时间）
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

人工介入的方式库与处理记录同样是服务端契约的候选（形状见
`data.js` 的 `DEFAULT_INTERVENTION_MODES` 与 `intervention.js` 的
`normalizeInterventionConfig()`）：

```
GET  /api/intervention-modes                  → 介入方式库
PUT  /api/intervention-modes/{id}             → 新增 / 修改介入方式
POST /api/nodes/{nodeId}/interventions        → 提交一次人工处理（动作、意见、表单）
```

生产环境还需把「通知渠道」「处理时限」接到真实待办、消息与计时系统：
`timeoutPolicy` 的 `auto-pass` / `escalate` 在原型里由模拟运行即时判定，
线上应由服务端计时器在 SLA 到期时触发。

### 3. 其余预留接口

- **附件解析**：`handleTaskAttachments()` 目前只登记元数据与文本摘要，
  上传与 MinerU / Docling 解析应走服务端。
- **脚本执行**：脚本库「校验运行环境」为本地模拟，需接 CLI 执行器。
- **设置页 API Key**：原型存于浏览器本地，生产必须改为服务端密钥托管
  （页面内已有提示文案）。
- **专家网络**：「邀请专家」目前写入本地档案，可对接律所人员目录与档期系统。

## 开发

```bash
npm install          # 安装 prettier 与 playwright（仅开发用）
npm run format       # 统一代码格式
npm test             # 冒烟测试：需本地 8901 端口静态服务与 Chromium
```

冒烟测试走查全部路由与核心交互（编排、滑杆重装配、撤销、规则编辑、导出下载、
专家邀请、模组候选库、Skill 目录与详情弹窗、子流程精编契约、人工介入方式自定义与
门禁插入、链路模拟运行在门禁处暂停与留痕、刷新持久化），并断言零 console 报错。

## 已知限制

- 数据仅存于当前浏览器，清除站点数据即丢失；多人协作需后端。
- 「AI 分析」为关键词规则模拟，评分与真实模型判断存在差距。
- 附件不上传内容，仅登记文件名/大小/哈希占位与文本摘要。
- 移动端仅做了基础响应式适配，主要面向桌面演示。

---

*本仓库最初为单文件原型 `legal-meta-process.html`（见 git 历史），
已重构为当前多文件结构。*
