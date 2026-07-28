import { chromium } from "playwright";

const BASE = "http://localhost:8901/index.html";
const errors = [];
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
);
const context = await browser.newContext();
const page = await context.newPage();
page.on("console", (m) => {
  if (m.type() === "error") errors.push("[console] " + m.text());
});
page.on("pageerror", (e) => errors.push("[pageerror] " + e.message));

await page.goto(BASE, { waitUntil: "networkidle" });
await page.waitForTimeout(1600);

const checks = [];
async function check(name, fn) {
  try {
    const ok = await fn();
    checks.push(`${ok ? "PASS" : "FAIL"}  ${name}`);
  } catch (e) {
    checks.push(`ERR   ${name}: ${e.message.split("\n")[0]}`);
  }
}

await check(
  "画布节点已渲染 (>=10)",
  async () => (await page.locator("#canvas .node").count()) >= 10
);
await check("连线已渲染", async () => (await page.locator("#edges path").count()) >= 8);
await check("编排概览已渲染", async () => (await page.locator("#detail .ov-chip").count()) >= 6);
await check("图例含人工介入", async () => (await page.locator(".legend .sw.human").count()) === 1);
await check(
  "装配链路含人工介入门禁节点",
  async () => (await page.locator("#canvas .node.human").count()) >= 1
);

// 节点详情 + IO 快照
await page.locator('#canvas .node[data-id="n1"]').click();
await page.waitForTimeout(300);
await check("节点详情打开", async () => (await page.locator("#detail .io-viewer").count()) === 1);
await page.locator('[data-io-tab="output"]').click();
await check("OUTPUT 快照可切换", async () => page.locator('[data-io-pane="output"]').isVisible());
await page.locator("#backLink").click();

// 路由切换
for (const route of [
  "modules",
  "knowledge",
  "scripts",
  "experts",
  "logs",
  "settings",
  "about",
  "workspace"
]) {
  await page.goto(`${BASE}#/${route}`);
  await page.waitForTimeout(250);
  await check(`路由 ${route} 可见`, async () =>
    page.locator(`[data-route-view="${route}"]`).isVisible()
  );
}

// 重新编排
await page.goto(BASE + "#/workspace");
await page.waitForTimeout(300);
await page.locator("#orchestrateBtn").click();
await page.waitForTimeout(1400);
await check("重新编排后节点仍存在", async () => (await page.locator("#canvas .node").count()) >= 8);

// 自主度滑杆重装配 + 撤销
await page.locator("#autoSlider").fill("90");
await page.locator("#autoSlider").dispatchEvent("change");
await page.waitForTimeout(600);
await check("滑杆重装配成功", async () => (await page.locator("#canvas .node").count()) >= 6);
await check("撤销按钮可用", async () => !(await page.locator("#undoFlowBtn").isDisabled()));
await page.locator("#undoFlowBtn").click();
await page.waitForTimeout(500);
await check("撤销后画布恢复", async () => (await page.locator("#canvas .node").count()) >= 8);

// 规则编辑器
await page.locator("#openRuleEditorBtn").click();
await check("规则编辑器打开", async () => page.locator("#ruleEditorModal").isVisible());
await check("规则编辑器含人工介入阈值", async () =>
  page.locator("#ruleHumanGateRisk").isVisible()
);
await check("规则编辑器含交付前强制签发开关", async () =>
  page.locator("#ruleHumanGateBeforeDelivery").isChecked()
);
await page.locator("#saveRuleEditor").click();
await page.waitForTimeout(1200);
await check(
  "规则保存后重新编排",
  async () => !(await page.locator("#ruleEditorModal").isVisible())
);

// 流程导出触发下载
const download = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
await page.locator("#exportBtn").click();
await check("流程方案可导出下载", async () => !!(await download));

// 专家邀请全流程
await page.goto(BASE + "#/experts");
await page.waitForTimeout(300);
const expertBefore = await page.locator(".expert-grid .expert-card").count();
await page.locator('[data-route-view="experts"] .page-action').click();
await check("邀请专家弹窗打开", async () => page.locator("#assetModal").isVisible());
await check(
  "专家弹窗仅保留手工录入页签",
  async () => !(await page.locator('[data-asset-tab="import"]').isVisible())
);
await page.locator("#assetName").fill("林一舟");
await page.locator("#assetDomain").fill("知识产权");
await page.locator("#assetVersion").fill("合伙人 · 14 年");
await page.locator("#assetTags").fill("专利诉讼，技术秘密");
await page.locator("#assetDescription").fill("知识产权合伙人，主攻专利与技术秘密争议");
await page.locator("#saveAssetBtn").click();
await page.waitForTimeout(400);
await check(
  "专家卡片已新增",
  async () => (await page.locator(".expert-grid .expert-card").count()) === expertBefore + 1
);
await check(
  "新专家卡片可加入任务",
  async () =>
    (await page.locator('.expert-card[data-custom-asset="expert"] .use-resource').count()) >= 1
);
const selBefore = await page.locator("#expertSelectedCount").textContent();
await page.locator('.expert-card[data-custom-asset="expert"] .use-resource').first().click();
await page.waitForTimeout(300);
await check(
  "加入任务后计数变化",
  async () => (await page.locator("#expertSelectedCount").textContent()) !== selBefore
);

// 模组手工录入 → 候选库
await page.goto(BASE + "#/modules");
await page.waitForTimeout(300);
await page.locator("#openModuleAssetBtn").click();
await page.locator("#assetName").fill("测试模组·数据保全清单");
await page.locator("#assetDescription").fill("用于验证候选库治理流程的测试模组");
await page.locator("#saveAssetBtn").click();
await page.waitForTimeout(400);
await check(
  "候选库出现新模组",
  async () => (await page.locator("#candidateModuleBody tr").count()) >= 1
);

// Skill 目录页签与详情弹窗
await page.locator('[data-module-shelf="skills"]').click();
await page.waitForTimeout(200);
await check("Skill 目录页签可见", async () =>
  page.locator('[data-module-shelf-view="skills"]').isVisible()
);
await check(
  "Skill 卡片 >= 22（三场景目录）",
  async () => (await page.locator(".skill-catalog-card").count()) >= 22
);
await check(
  "劳动场景 Skill 已登记",
  async () =>
    (await page.locator('.skill-catalog-card[data-skill-name="请求权基础识别 Skill"]').count()) ===
    1
);
await check(
  "数据场景 Skill 已登记",
  async () =>
    (await page.locator('.skill-catalog-card[data-skill-name="数据地图构建 Skill"]').count()) === 1
);
await page.locator('.skill-catalog-card[data-skill-name="对赌效力类案规则应用 Skill"]').click();
await page.waitForTimeout(200);
await check("Skill 详情弹窗打开", async () => page.locator("#skillDetailModal").isVisible());
await check("详情含 System Prompt 内容", async () =>
  (await page.locator("#skillDetailBody").textContent()).includes("类案规则应用助手")
);
await check(
  "详情含输入输出 Schema",
  async () => (await page.locator("#skillDetailBody .io-json").count()) >= 3
);
await page.locator("#closeSkillDetail").click();
await page.locator('[data-module-shelf="published"]').click();
await page.waitForTimeout(200);
await check("SOP 模组行显示 5 层纵深", async () =>
  (
    await page
      .locator('tr[data-resource-name="股权投融资协议审阅 SOP"] .module-depth-meta')
      .textContent()
  ).includes("5 层纵深")
);
await check("劳动模组行采用精编纵深", async () =>
  (
    await page
      .locator('tr[data-resource-name="诉讼请求与抗辩结构化"] .module-depth-meta')
      .textContent()
  ).includes("5 层纵深")
);

// 子流程展开显示精编阶段契约，skill 标签直达详情
await page.goto(BASE + "#/workspace");
await page.waitForTimeout(500);
await page.locator('#canvas .node[data-professional-line="true"]').first().click();
await page.waitForTimeout(400);
await check("专业节点子流程面板展开", async () => page.locator(".phase3-depth-panel").isVisible());
await check("子流程展示精编契约（非通用文案）", async () => {
  const text = await page.locator(".phase3-depth-panel").textContent();
  return !text.includes("承接上层结构化结果");
});
await page.locator(".phase3-depth-panel [data-skill-link]").first().click();
await page.waitForTimeout(200);
await check("子流程 skill 标签直达详情弹窗", async () =>
  page.locator("#skillDetailModal").isVisible()
);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// 人工介入：方式库自定义 + 插入门禁 + 节点编辑器配置
await page.locator("#addInterventionBtn").click();
await page.waitForTimeout(250);
await check("插入人工介入弹窗打开", async () =>
  page.locator("#interventionInsertModal").isVisible()
);
await check(
  "介入方式下拉含 6 种内置方式",
  async () => (await page.locator("#interventionInsertMode option").count()) >= 6
);
await page.locator("#interventionInsertLibraryBtn").click();
await page.waitForTimeout(250);
await check("人工介入方式库打开", async () =>
  page.locator("#interventionLibraryModal").isVisible()
);
const modeCardsBefore = await page.locator(".intervention-mode-card").count();
await check("内置介入方式卡片 >= 6", async () => modeCardsBefore >= 6);
await page.locator("#interventionModeName").fill("客户确认");
await page.locator("#interventionModeSummary").fill("对外方案需客户书面确认后方可继续推进");
await page.locator("#interventionModeActor").fill("客户对接人");
await page.locator("#interventionModeActions").fill("客户已确认\n退回修改后重发");
await page.locator("#interventionModeForm").fill("确认人\n确认渠道与时间");
await page.locator("#saveInterventionMode").click();
await page.waitForTimeout(300);
await check(
  "自定义介入方式已新增",
  async () => (await page.locator(".intervention-mode-card").count()) === modeCardsBefore + 1
);
await page.locator("#doneInterventionLibrary").click();
await page.waitForTimeout(250);
await check("新方式同步进介入方式下拉", async () =>
  (await page.locator("#interventionInsertMode option").allTextContents()).includes("客户确认")
);
await page.locator("#interventionInsertMode").selectOption({ label: "客户确认" });
await page.waitForTimeout(150);
await check(
  "选择方式后自动带出责任人模板",
  async () => (await page.locator("#interventionInsertActor").inputValue()) === "客户对接人"
);
const nodesBeforeGate = await page.locator("#canvas .node").count();
const humanBeforeGate = await page.locator("#canvas .node.human").count();
await page.locator("#confirmInterventionInsert").click();
await page.waitForTimeout(700);
await check(
  "人工介入节点已插入链路",
  async () => (await page.locator("#canvas .node").count()) === nodesBeforeGate + 1
);
await check(
  "人工介入节点数 +1",
  async () => (await page.locator("#canvas .node.human").count()) === humanBeforeGate + 1
);
await check(
  "详情面板显示人工介入区块",
  async () => (await page.locator("#detail .intervention-panel").count()) === 1
);
await page.locator("#editNodeBtn").click();
await page.waitForTimeout(250);
await check("节点编辑器含人工介入配置区", async () =>
  page.locator("#editInterventionSection").isVisible()
);
await check("人工介入节点的门禁不可关闭", async () =>
  page.locator("#editInterventionEnabled").isDisabled()
);
await check(
  "介入配置带出自定义动作",
  async () =>
    (await page.locator("#editInterventionActions").inputValue()).indexOf("客户已确认") >= 0
);
await page.locator("#cancelNodeEditor").click();
await page.waitForTimeout(200);

// 链路模拟运行（遇人工介入门禁应暂停并弹出处理台）
await page.locator("#simulateRunBtn").click();
await page.waitForTimeout(300);
await check("模拟运行进入停止态按钮", async () =>
  (await page.locator("#simulateRunBtn").textContent()).includes("停止")
);
let interventionPauses = 0;
const runDeadline = Date.now() + 60000;
while (Date.now() < runDeadline) {
  const finished = await page.evaluate(() => {
    const m = document.getElementById("progressText").textContent.match(/^(\d+) \/ (\d+) 已完成$/);
    return !!m && m[1] === m[2];
  });
  if (finished) break;
  if (await page.locator("#interventionActionModal").isVisible()) {
    interventionPauses++;
    await page.locator('#interventionActionBody [data-effect="pass"]').first().click();
    await page.waitForTimeout(300);
  } else await page.waitForTimeout(250);
}
await check("模拟运行在人工介入处暂停等待处理", async () => interventionPauses >= 2);
await check("模拟运行完成（进度 N / N）", async () => {
  const m = (await page.locator("#progressText").textContent()).match(/^(\d+) \/ (\d+) 已完成$/);
  return !!m && m[1] === m[2];
});
// 最后一个节点完成后，按钮在下一个调度周期（约 200ms）复位
await page
  .waitForFunction(
    () => document.getElementById("simulateRunBtn").textContent.includes("模拟运行"),
    null,
    { timeout: 5000 }
  )
  .catch(() => null);
await check("运行按钮恢复初始态", async () =>
  (await page.locator("#simulateRunBtn").textContent()).includes("模拟运行")
);
// 人工介入处理留痕
await page.locator("#canvas .node.human").first().click();
await page.waitForTimeout(350);
await check(
  "人工介入处理记录已留痕",
  async () => (await page.locator("#detail .ip-records .ir-row").count()) >= 1
);
await page.locator("#backLink").click();
await page.waitForTimeout(200);
const equityProgress = await page.locator("#progressText").textContent();

// 项目流程页：卡片、切换无损、全流程明细与版本恢复
await page.locator("#saveFlowVersionBtn").click();
await page.waitForTimeout(300);
await page.goto(BASE + "#/projects");
await page.waitForTimeout(400);
await check("项目流程页可见", async () => page.locator('[data-route-view="projects"]').isVisible());
await check("项目卡片 >= 3", async () => (await page.locator(".project-card").count()) >= 3);
await check("当前项目卡标记「已完成」", async () =>
  (
    await page.locator('.project-card[data-project-flow-key="equity"] .status-tag').textContent()
  ).includes("已完成")
);
await check(
  "版本历史指标 >= 1",
  async () => Number(await page.locator("#projectVersionMetric").textContent()) >= 1
);
// 切到劳动项目（首次编排）
await page.locator('.project-card[data-project-flow-key="labor"] [data-project-enter]').click();
await page.waitForTimeout(1600);
await check("切换后进入工作台且为劳动项目", async () => {
  const visible = await page.locator('[data-route-view="workspace"]').isVisible();
  const name = await page.locator("#projectName").textContent();
  return visible && name.includes("劳动");
});
// 切回股权项目：应无损恢复全部完成状态
await page.goto(BASE + "#/projects");
await page.waitForTimeout(400);
await page.locator('.project-card[data-project-flow-key="equity"] [data-project-enter]').click();
await page.waitForTimeout(600);
await check(
  "切回股权项目后进度无损",
  async () => (await page.locator("#progressText").textContent()) === equityProgress
);
await check("顶栏项目名同步为股权", async () =>
  (await page.locator("#projectName").textContent()).includes("股权")
);
// 全流程明细与版本恢复
await page.goto(BASE + "#/projects");
await page.waitForTimeout(400);
await page.locator('.project-card[data-project-flow-key="equity"] [data-project-inspect]').click();
await page.waitForTimeout(300);
await check("全流程明细面板展开", async () => page.locator("#projectFlowDetail").isVisible());
await check(
  "明细节点行 >= 10",
  async () => (await page.locator("#projectFlowDetail .flow-node-row").count()) >= 10
);
await check(
  "明细含分阶段分组",
  async () => (await page.locator("#projectFlowDetail .flow-phase-group").count()) >= 4
);
await check(
  "版本历史行存在且可恢复",
  async () => (await page.locator("#projectFlowDetail [data-restore-version]").count()) >= 1
);
await page.locator("#projectFlowDetail [data-restore-version]").first().click();
await page.waitForTimeout(500);
await check(
  "恢复版本后进度保持",
  async () => (await page.locator("#progressText").textContent()) === equityProgress
);

// 刷新后持久化验证
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1400);
await page.goto(BASE + "#/experts");
await page.waitForTimeout(300);
await check(
  "刷新后自定义专家仍在",
  async () => (await page.locator('.expert-card[data-custom-asset="expert"]').count()) >= 1
);

// 日志
await page.goto(BASE + "#/logs");
await page.waitForTimeout(300);
await check("日志表格有行", async () => (await page.locator("#logTableBody tr").count()) >= 1);
await check("状态已持久化", async () =>
  page.evaluate(() => !!localStorage.getItem("legalMetaProcessMvp.v1"))
);

console.log(checks.join("\n"));
console.log("---- console/page errors:", errors.length);
errors.slice(0, 20).forEach((e) => console.log(e));
await browser.close();
process.exit(errors.length || checks.some((c) => !c.startsWith("PASS")) ? 1 : 0);
