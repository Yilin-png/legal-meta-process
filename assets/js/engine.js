"use strict";

/**
 * engine.js —— 规则评分与流程装配引擎。
 * 纯前端的确定性规则实现；接入后端后可整体替换为 POST /api/orchestrate。
 */

function cloneDefaultRule() {
  return JSON.parse(JSON.stringify(DEFAULT_ORCHESTRATION_RULE));
}
function normalizeOrchestrationRule(input) {
  var rule = Object.assign(cloneDefaultRule(), input || {}),
    numeric = [
      "complexityBase",
      "riskBase",
      "topic3Threshold",
      "topic4Threshold",
      "autonomyBase",
      "scriptMax",
      "explorationMin",
      "highRiskThreshold",
      "midHighRiskThreshold",
      "midRiskThreshold",
      "highComplexityBonus",
      "midComplexityBonus",
      "lowComplexityPenalty",
      "openEndedBonus",
      "crossDomainBonus",
      "sopPenalty",
      "highRiskPenalty",
      "midHighRiskPenalty",
      "midRiskPenalty",
      "lowRiskBonus",
      "attachmentPenalty",
      "consultRisk",
      "consultTopics",
      "humanGateRisk",
      "humanGateSla"
    ];
  numeric.forEach(function (key) {
    var value = Number(rule[key]);
    rule[key] = Number.isFinite(value) ? value : DEFAULT_ORCHESTRATION_RULE[key];
  });
  rule.name = String(rule.name || DEFAULT_ORCHESTRATION_RULE.name);
  rule.version = String(rule.version || DEFAULT_ORCHESTRATION_RULE.version);
  rule.notes = String(rule.notes || "");
  rule.preserveEdits = rule.preserveEdits !== false;
  rule.humanGateBeforeDelivery = rule.humanGateBeforeDelivery !== false;
  rule.defaultInterventionMode = String(
    rule.defaultInterventionMode || DEFAULT_ORCHESTRATION_RULE.defaultInterventionMode
  );
  rule.humanGateTimeout = INTERVENTION_TIMEOUTS[rule.humanGateTimeout]
    ? rule.humanGateTimeout
    : DEFAULT_ORCHESTRATION_RULE.humanGateTimeout;
  return rule;
}
function getOrchestrationRule() {
  return normalizeOrchestrationRule(
    typeof appState !== "undefined" && appState.orchestrationRule
      ? appState.orchestrationRule
      : null
  );
}
function autonomyMode(value) {
  var rule = getOrchestrationRule();
  return value <= rule.scriptMax
    ? "脚本主导"
    : value >= rule.explorationMin
      ? "探索主导"
      : "混合链路";
}
function analyzeLegalTask(description, attachments) {
  var rule = getOrchestrationRule(),
    text = (description || "").trim(),
    scenario = inferScenario(text),
    complexity = rule.complexityBase,
    risk = rule.riskBase,
    complexityReasons = [],
    riskReasons = [],
    autonomyReasons = [];
  function addComplexity(points, reason) {
    complexity += points;
    complexityReasons.push({ points: points, reason: reason });
  }
  function addRisk(points, reason) {
    risk += points;
    riskReasons.push({ points: points, reason: reason });
  }
  if (text.length >= 70) addComplexity(8, "任务描述包含较完整的背景与交付要求");
  if (text.length >= 150) addComplexity(7, "任务描述较长，事实与约束条件较多");
  var attachmentCount = (attachments || []).length;
  if (attachmentCount) {
    addComplexity(Math.min(16, attachmentCount * 4), "需处理 " + attachmentCount + " 份项目附件");
    if (
      (attachments || []).some(function (a) {
        return /^(pdf|doc|docx|xls|xlsx)$/i.test(a.ext);
      })
    )
      addRisk(5, "包含正式合同或项目文件");
  }
  var docCount = (text.match(/《/g) || []).length;
  if (docCount > 1) addComplexity(Math.min(10, docCount * 3), "涉及多份法律文件交叉核对");
  var domainSignals = keywordCount(
    text,
    /股权|融资|治理|争议|仲裁|劳动|竞业|数据|隐私|跨境|监管|合同|合规/g
  );
  if (domainSignals >= 3)
    addComplexity(Math.min(18, domainSignals * 3), "跨越 " + domainSignals + " 个专业议题");
  if (/协作|团队|多方|股东|投资人|创始人|员工|监管机构|第三方/.test(text))
    addComplexity(8, "存在多角色协作或利益平衡");
  if (/方案|策略|路径|评估|研判|压力测试|谈判/.test(text))
    addComplexity(8, "目标包含开放式判断或方案比较");
  if (/争议|仲裁|诉讼|违约|解除|索赔|执行|救济/.test(text)) {
    addComplexity(10, "包含争议解决与证据判断");
    addRisk(18, "存在诉讼、仲裁或违约暴露");
  }
  if (/跨境|境外|外商|海外/.test(text)) {
    addComplexity(10, "包含跨境规则衔接");
    addRisk(15, "跨境场景存在监管与执行不确定性");
  }
  if (/个人信息|隐私|敏感信息|数据安全|网络安全/.test(text))
    addRisk(18, "涉及个人信息或数据安全监管");
  if (/估值|对赌|回购|控制权|一票否决|退出|担保/.test(text))
    addRisk(16, "涉及控制权、估值或责任承担核心条款");
  if (/亿|千万|百万|重大|核心|关键/.test(text)) addRisk(12, "可能涉及重大金额或核心商业利益");
  if (/监管|备案|许可|处罚|合规/.test(text)) addRisk(13, "涉及行政监管或合规义务");
  if (/紧急|立即|今日|限期|倒签/.test(text)) {
    addComplexity(5, "存在紧急时限");
    addRisk(8, "时间压力可能压缩复核空间");
  }
  if (!riskReasons.length)
    riskReasons.push({ points: 0, reason: "未识别到显著争议、监管或重大责任信号" });
  complexity = clampScore(complexity);
  risk = clampScore(risk);
  var autonomy = rule.autonomyBase;
  function addAutonomy(points, reason) {
    autonomy += points;
    autonomyReasons.push({ points: points, reason: reason });
  }
  if (complexity >= rule.topic4Threshold)
    addAutonomy(rule.highComplexityBonus, "复杂任务需要动态拆解与多路径比较");
  else if (complexity >= rule.topic3Threshold)
    addAutonomy(rule.midComplexityBonus, "多议题任务需要部分动态编排");
  else if (complexity < rule.midRiskThreshold)
    addAutonomy(-rule.lowComplexityPenalty, "任务边界较清晰，优先复用标准脚本");
  if (/方案|策略|路径|研判|压力测试|谈判|比较|探索|尽调/.test(text))
    addAutonomy(rule.openEndedBonus, "目标包含开放式研究、方案或策略判断");
  if (domainSignals >= 3)
    addAutonomy(rule.crossDomainBonus, "跨专业议题需要 AI 动态选择与组合节点");
  if (/清单|逐条|核对|标准|固定格式|模板|SOP|照表/.test(text))
    addAutonomy(-rule.sopPenalty, "明确要求清单、模板或标准 SOP 执行");
  if (risk >= rule.highRiskThreshold)
    addAutonomy(-rule.highRiskPenalty, "高风险任务压低自主空间并强化人工门禁");
  else if (risk >= rule.midHighRiskThreshold)
    addAutonomy(-rule.midHighRiskPenalty, "中高风险任务要求关键节点人工确认");
  else if (risk >= rule.midRiskThreshold)
    addAutonomy(-rule.midRiskPenalty, "中等风险限制未经复核的自主决策");
  else addAutonomy(rule.lowRiskBonus, "风险信号较低，可扩大机器自主处理范围");
  if (attachmentCount >= 3)
    addAutonomy(-rule.attachmentPenalty, "多份正式材料需要来源核验与交叉复核");
  autonomy = clampScore(autonomy);
  var topicCount =
      complexity >= rule.topic4Threshold ? 4 : complexity >= rule.topic3Threshold ? 3 : 2,
    hours = Math.max(
      8,
      Math.round(
        (8 + complexity * 0.28 + risk * 0.12 + attachmentCount * 1.5 + topicCount * 2) / 2
      ) * 2
    );
  return {
    scenario: scenario,
    domain: (SCENARIOS[scenario] || SCENARIOS.general).domain,
    goal: (SCENARIOS[scenario] || SCENARIOS.general).goal,
    complexityScore: complexity,
    riskScore: risk,
    complexity: scoreLevel(complexity),
    risk: scoreLevel(risk),
    hours: hours,
    autonomy: autonomy,
    autonomyReasons: autonomyReasons,
    autonomySource: "RULESET " + rule.version,
    ruleVersion: rule.version,
    topicCount: topicCount,
    attachmentCount: attachmentCount,
    complexityReasons: complexityReasons,
    riskReasons: riskReasons,
    analyzedAt: new Date().toISOString()
  };
}
function defaultAgent(node, analysis) {
  var automated = node.cat === "auto" || node.cat === "script" || node.cat === "ai",
    rule = getOrchestrationRule(),
    settings =
      typeof appState !== "undefined" && appState.settings ? appState.settings : DEFAULT_SETTINGS;
  var approval =
    node.cat === "human" ||
    (analysis && analysis.riskScore >= rule.highRiskThreshold) ||
    node.cat === "expert" ||
    node.cat === "consult"
      ? "必须人工确认"
      : analysis && analysis.autonomy <= rule.scriptMax
        ? "输出前复核"
        : node.cat === "auto"
          ? "风险阈值触发"
          : "输出前复核";
  var model =
      node.cat === "script"
        ? "deterministic-runtime"
        : node.cat === "auto"
          ? "rule-engine"
          : node.cat === "human"
            ? "human-in-the-loop"
            : automated
              ? settings.model || "gpt-5.2"
              : "human-expert",
    systemPrompt =
      node.cat === "script"
        ? "按已核验的固定命令执行；锁定工具版本、输入输出路径与校验和；脚本失败时停止并升级，不进行开放式法律判断。"
        : node.cat === "auto"
          ? "仅依据已发布规则、阈值和状态机执行；输出必须列出命中的规则编号、输入值和计算过程；不得进行规则之外的推断。"
          : node.cat === "human"
            ? "本节点为人工介入门禁：机器只负责归集待决事项、呈现上游产出与风险提示，不得代替人作出决定；必须等待具名责任人按既定介入方式选择动作并留痕后，链路才可继续。"
            : "你是法律元流程中的「" +
              node.label +
              "」Agent。严格依据输入材料、已授权知识库与节点目标工作；区分事实、规则和判断；对不确定内容明确标注并触发人工复核。",
    instructions =
      node.cat === "script"
        ? "1. 校验文件类型与哈希\n2. 按脚本版本执行\n3. 核验退出码与产物\n4. 记录日志并移交下一节点"
        : node.cat === "auto"
          ? "1. 校验结构化输入\n2. 执行显式规则与状态转换\n3. 输出命中依据和计算轨迹\n4. 例外情况停止并升级"
          : node.cat === "human"
            ? "1. 归集上游产出、风险提示与待决事项\n2. 按介入方式通知责任人并启动时限计时\n3. 等待责任人选择动作并填写留痕字段\n4. 放行、退回或升级，并将处理记录写入审计日志"
            : "1. 校验输入完整性\n2. 按节点规则执行分析\n3. 输出结构化结果与依据\n4. 超过风险阈值时停止并升级",
    tools =
      node.cat === "script"
        ? node.res.slice()
        : node.cat === "auto"
          ? ["规则评估器", "状态机", "审计记录器"]
          : node.cat === "human"
            ? ["人工待办工作台", "通知与时限计时器", "审计留痕记录器"]
            : automated
              ? ["文档解析器", "律所知识检索", "结构化输出器"]
              : ["批注工作台", "类案检索"];
  return {
    role: node.exec,
    purpose: node.output,
    model: model,
    temperature: node.cat === "ai" ? settings.temperature : 0,
    maxContext: settings.maxContext,
    systemPrompt: systemPrompt,
    instructions: instructions,
    tools: tools,
    skills:
      node.cat === "script"
        ? ["固定脚本执行器"]
        : node.cat === "auto"
          ? ["规则执行器"]
          : node.cat === "human"
            ? ["人工介入门禁"]
            : node.res.slice(),
    knowledge:
      node.cat === "script" || node.cat === "auto" || node.cat === "human" ? [] : node.res.slice(),
    inputSchema: "{ materials: File[], taskContext: object, upstreamOutputs: object[] }",
    outputSchema:
      "{ findings: object[], risks: object[], citations: string[], nextActions: string[] }",
    timeout:
      node.cat === "expert"
        ? 1440
        : node.cat === "human"
          ? Math.round((rule.humanGateSla || 4) * 60)
          : node.cat === "script"
            ? 10
            : 30,
    retries: automated ? 2 : 0,
    approvalPolicy: approval,
    stopConditions: "输入缺失；来源冲突；达到风险升级阈值",
    traceLevel: "完整"
  };
}
function topicCandidates(scenario, text) {
  var map = {
    equity: [
      {
        key: "structure",
        label: "交易结构与估值",
        spec: "非诉",
        role: "投融资合伙人",
        module: "投资条款清单核对",
        output: "交易结构、估值与反稀释专项意见",
        res: ["投资条款清单", "交易范本库"],
        match: /交易|估值|投资|融资|反稀释/
      },
      {
        key: "governance",
        label: "股权架构与治理",
        spec: "非诉",
        role: "公司治理合伙人",
        module: "公司治理条款审阅",
        output: "治理权利、董事会与股东权利审阅意见",
        res: ["公司治理条款模组", "章程范本库"],
        match: /治理|董事|表决|股东|控制权/
      },
      {
        key: "dispute",
        label: "争议解决与救济",
        spec: "诉讼",
        role: "争议解决合伙人",
        module: "争议解决条款与救济路径",
        output: "可执行性、违约责任与救济路径评估",
        res: ["争议条款类案库", "救济路径清单"],
        match: /争议|诉讼|仲裁|违约|救济/
      },
      {
        key: "exit",
        label: "对赌·回购·退出",
        spec: "诉讼",
        role: "投融资争议律师",
        module: "对赌回购与退出效力评估",
        output: "对赌效力、回购触发与退出压力测试",
        res: ["对赌效力评估模组", "监管口径库"],
        match: /对赌|回购|退出|补偿/
      },
      {
        key: "diligence",
        label: "法律尽调与披露核查",
        spec: "非诉",
        role: "交易尽调律师",
        module: "法律尽职调查全流程",
        output: "红旗问题、披露缺口与交易前提建议",
        res: ["法律尽职调查全流程", "披露清单"],
        match: /尽调|披露|红旗|目标公司/
      },
      {
        key: "closing",
        label: "交割条件与文件一致性",
        spec: "非诉",
        role: "交易执行律师",
        module: "交割条件与交割清单",
        output: "交割条件、签署文件与一致性核验结果",
        res: ["交割条件与交割清单", "交易文件一致性校验"],
        match: /交割|签署|备案|一致性/
      }
    ],
    labor: [
      {
        key: "facts",
        label: "用工关系与事实认定",
        spec: "劳动",
        role: "劳动业务合伙人",
        module: "诉前案件评估与立案策略",
        output: "劳动关系、履职事实与解除事实认定",
        res: ["劳动事实时间轴", "证据清单"],
        match: /劳动|员工|解除|岗位|考勤/
      },
      {
        key: "restrict",
        label: "竞业与保密义务",
        spec: "劳动",
        role: "劳动法资深律师",
        output: "竞业、保密与违约金效力意见",
        res: ["竞业限制类案库", "保密协议范本"],
        match: /竞业|保密|商业秘密/
      },
      {
        key: "arbitration",
        label: "仲裁请求与举证",
        module: "诉讼请求与抗辩结构化",
        spec: "诉讼",
        role: "劳动争议律师",
        output: "请求权、举证责任与程序策略",
        res: ["劳动仲裁请求权模组", "类案检索"],
        match: /仲裁|诉讼|举证|争议/
      },
      {
        key: "damages",
        label: "损失测算与谈判",
        module: "和解方案与损失测算",
        spec: "策略",
        role: "争议策略律师",
        output: "赔偿区间、谈判底线与和解方案",
        res: ["损失测算表", "谈判策略手册"],
        match: /赔偿|损失|谈判|和解/
      },
      {
        key: "evidence",
        label: "证据链与证明目的",
        module: "证据目录与证明目的编排",
        spec: "诉讼",
        role: "证据管理律师",
        output: "证据目录、证明目的与缺口补强计划",
        res: ["证据目录与证明目的编排"],
        match: /证据|证明|录音|邮件|材料/
      },
      {
        key: "procedure",
        label: "管辖、时效与保全",
        module: "管辖、时效与保全核查",
        spec: "诉讼",
        role: "程序策略律师",
        output: "管辖、时效、保全与程序节点意见",
        res: ["管辖、时效与保全核查"],
        match: /管辖|时效|保全|执行/
      }
    ],
    data: [
      {
        key: "mapping",
        label: "数据处理活动盘点",
        module: "数据处理活动盘点",
        spec: "合规",
        role: "数据合规顾问",
        output: "数据地图与处理活动记录",
        res: ["数据盘点模组", "个人信息清单"],
        match: /数据|平台|信息|处理/
      },
      {
        key: "consent",
        label: "合法基础与授权同意",
        module: "隐私政策条款审阅",
        spec: "合规",
        role: "隐私合规律师",
        output: "告知同意、用户权利与合法基础核查",
        res: ["隐私政策条款库", "同意机制清单"],
        match: /同意|授权|隐私|用户/
      },
      {
        key: "crossborder",
        label: "共享、委托与跨境",
        module: "数据跨境合规模组",
        spec: "专项",
        role: "科技业务合伙人",
        output: "第三方共享、委托与跨境路径意见",
        res: ["数据跨境模组", "第三方管理清单"],
        match: /跨境|共享|委托|第三方/
      },
      {
        key: "security",
        label: "安全事件与监管风险",
        module: "安全事件处置预案",
        spec: "争议",
        role: "监管争议合伙人",
        output: "安全义务、监管暴露与事件响应建议",
        res: ["安全事件预案", "执法案例库"],
        match: /安全|事件|监管|处罚/
      }
    ],
    general: [
      {
        key: "facts",
        label: "事实与法律关系",
        spec: "主办",
        role: "主办律师",
        output: "事实认定与法律关系分析",
        res: ["通用法律分析模组"],
        match: /事实|背景|关系/
      },
      {
        key: "research",
        label: "规则与案例检索",
        spec: "研究",
        role: "研究律师",
        output: "法规、案例与监管依据",
        res: ["律所知识库", "类案检索"],
        match: /法律|法规|案例|监管/
      },
      {
        key: "risk",
        label: "风险与争议路径",
        spec: "诉讼",
        role: "争议解决专家",
        output: "风险等级与救济路径评估",
        res: ["争议风险图谱"],
        match: /风险|争议|诉讼|违约/
      },
      {
        key: "strategy",
        label: "方案与边界测试",
        spec: "专项",
        role: "领域专家",
        output: "可选方案、边界条件与决策建议",
        res: ["专业流程模组库"],
        match: /方案|策略|建议|路径/
      }
    ]
  };
  var candidates = (map[scenario] || map.general).slice();
  candidates.sort(function (a, b) {
    return Number(b.match.test(text)) - Number(a.match.test(text));
  });
  return candidates;
}

function defaultModuleProfile(name, domain, description) {
  var text = [name, domain, description].join(" "),
    lit = /诉讼|仲裁|争议|抗辩|管辖|时效|保全|庭审|和解|回购|救济/.test(text),
    evidence = /证据|检索|引用|核验|质控|一致性/.test(text),
    diligence = /尽调|调查|访谈|红旗/.test(text),
    transaction = /股权|投资|融资|交易|协议|条款|交割|治理/.test(text),
    stages,
    skills,
    gates,
    inputContract,
    outputContract,
    subflowTopology = "serial";
  if (diligence) {
    stages = [
      "L1 调查目标、范围与重要性阈值",
      "L2 清单、材料、访谈与缺口追踪",
      "L3 异常事实、法律影响与红旗分级",
      "L4 报告、整改建议、引用核验与复用反馈"
    ];
    skills = ["尽调清单生成 Skill", "材料缺口识别 Skill", "红旗风险分级 Skill", "引用核验 Skill"];
    gates = [
      "材料覆盖率不足时停止出具结论",
      "重大红旗必须升级项目负责人",
      "事实与来源无法闭环时进入人工复核"
    ];
    inputContract = "项目范围、材料目录、访谈记录、重要性标准";
    outputContract = "事实底稿、缺口清单、红旗矩阵、尽调报告";
  } else if (evidence) {
    stages = [
      "L1 核验目标、对象与口径确认",
      "L2 事实—证据—规则或引用映射",
      "L3 冲突、缺口与证明力 / 一致性判断",
      "L4 质量门禁、修正建议与可审计交付"
    ];
    skills = ["证据映射 Skill", "引用抽取 Skill", "冲突检测 Skill", "交付核验 Skill"];
    gates = ["来源不可追溯时阻断下游", "关键事实无证据支撑时升级", "引用与原文不一致时退回修正"];
    inputContract = "待核验材料、事实清单、规则来源、交付标准";
    outputContract = "映射表、冲突清单、核验报告、修正记录";
  } else if (lit) {
    stages = [
      "L1 争议目标、程序位置与责任边界",
      "L2 请求权 / 抗辩要件与关键事实拆解",
      "L3 证据、程序动作、胜败区间与救济比较",
      "L4 诉讼策略、升级门禁、文书与复盘沉淀"
    ];
    skills = [
      "请求权基础识别 Skill",
      "要件事实拆解 Skill",
      "证据缺口分析 Skill",
      "诉讼策略评估 Skill"
    ];
    gates = [
      "管辖、时效或主体资格异常时升级",
      "关键要件事实证据不足时保留意见",
      "重大责任或不可逆程序动作必须人工确认"
    ];
    inputContract = "案件目标、事实时间线、合同与证据、程序状态";
    outputContract = "争点树、要件事实表、证据策略、救济与行动方案";
  } else if (transaction) {
    stages = [
      "L1 交易目标、结构与风险偏好确认",
      "L2 文件、条款、事实与商业约束拆解",
      "L3 法律效果、情景压力与谈判方案比较",
      "L4 一致性门禁、签发交付与经验沉淀"
    ];
    skills = ["交易结构识别 Skill", "条款拆解 Skill", "风险矩阵 Skill", "文件一致性核验 Skill"];
    gates = [
      "控制权、责任或退出机制达到重大风险时升级",
      "跨文件定义、金额或日期冲突时阻断签发",
      "偏离客户授权边界时必须人工确认"
    ];
    inputContract = "交易目标、项目背景、交易文件、客户风险偏好";
    outputContract = "结构图、条款风险矩阵、修改稿、谈判与签发清单";
  } else {
    stages = [
      "L1 目标、范围与交付标准确认",
      "L2 事实、材料与适用规则结构化",
      "L3 专业判断、方案比较与风险分级",
      "L4 人工门禁、成果交付与复用反馈"
    ];
    skills = ["任务拆解 Skill", "材料结构化 Skill", "法律分析 Skill", "质量核验 Skill"];
    gates = [
      "输入不完整时暂停并补充材料",
      "重大风险或来源冲突时升级",
      "交付前必须完成引用和人工复核"
    ];
    inputContract = "任务目标、背景材料、适用边界、交付要求";
    outputContract = "结构化分析、风险清单、行动建议、可复用成果";
  }
  subflowTopology = lit || evidence ? "parallel" : diligence || transaction ? "mixed" : "serial";
  return {
    verticalDepth: stages.join("\n"),
    inputContract: inputContract,
    outputContract: outputContract,
    gates: gates.join("\n"),
    skills: skills,
    skillPolicy: "PREPARE → ANALYZE → VERIFY → HUMAN GATE → HANDOFF",
    subflowTopology: subflowTopology
  };
}
function moduleDefinitionByName(name) {
  var rows = Array.from(document.querySelectorAll(".catalog-table tbody tr")),
    row = rows.find(function (item) {
      var label = item.querySelector(".catalog-name");
      return label && (label.textContent.trim() === name || item.dataset.resourceName === name);
    }),
    key = row ? row.dataset.editKey || "base:" + name : "base:" + name,
    edit =
      typeof appState !== "undefined" && appState.assetEdits && appState.assetEdits.modules
        ? appState.assetEdits.modules[key]
        : null,
    custom =
      typeof appState !== "undefined"
        ? (appState.customModules || []).find(function (item) {
            return item.id === key || item.name === name;
          })
        : null,
    displayName = (edit && edit.name) || (custom && custom.name) || name,
    domain =
      (edit && edit.domain) ||
      (custom && custom.domain) ||
      (row && row.children[1] ? row.children[1].textContent.trim() : "综合"),
    description =
      (edit && edit.description) ||
      (custom && custom.description) ||
      (row && row.querySelector(".catalog-sub")
        ? row.querySelector(".catalog-sub").textContent.trim()
        : ""),
    // 精编目录（equity-catalog.js）优先于关键词启发式画像
    curated =
      typeof MODULE_CATALOG !== "undefined"
        ? MODULE_CATALOG[name] || MODULE_CATALOG[displayName]
        : null,
    profile = curated
      ? cloneValue(curated)
      : defaultModuleProfile(displayName, domain, description);
  var definition = Object.assign(profile, custom || {}, edit || {}, {
    key: key,
    name: displayName,
    domain: domain,
    description: description,
    skills: compactUnique((edit && edit.skills) || (custom && custom.skills) || profile.skills)
  });
  // 人工编辑过纵深层级时，目录预设的逐阶段契约不再适用，回退为按行生成
  if (definition.stages && ((edit && edit.verticalDepth) || (custom && custom.verticalDepth)))
    delete definition.stages;
  return definition;
}
function buildNodeDepth(node, definition) {
  // 精编目录提供了逐阶段契约（stages）时直接采用，不再套用通用文案
  if (definition && Array.isArray(definition.stages) && definition.stages.length >= 3)
    return definition.stages.map(function (stage, index) {
      return {
        level: stage.level || "L" + (index + 1),
        title: stage.title,
        contract: stage.contract,
        skill: stage.skill || "律师专业判断",
        gate: stage.gate || "达到风险阈值时进入人工门禁"
      };
    });
  var profile = definition || defaultModuleProfile(node.label, node.spec || "专业", node.output),
    lines = moduleLines(profile.verticalDepth),
    skills = compactUnique(profile.skills),
    gates = moduleLines(profile.gates);
  if (lines.length < 3)
    lines = moduleLines(
      defaultModuleProfile(node.label, node.spec || "专业", node.output).verticalDepth
    );
  return lines.map(function (line, index) {
    var title = line.replace(/^L\d+[.、\s-]*/i, "");
    return {
      level: "L" + (index + 1),
      title: title,
      contract:
        index === 0
          ? profile.inputContract || node.input
          : index === lines.length - 1
            ? profile.outputContract || node.output
            : "承接上层结构化结果，形成可核验的阶段产出",
      skill: skills[index % Math.max(1, skills.length)] || "律师专业判断",
      gate: gates[index % Math.max(1, gates.length)] || "达到风险阈值时进入人工门禁"
    };
  });
}
function applyModuleDefinitionToNode(node, definition) {
  if (!node || !definition) return node;
  node.moduleDepth = definition.verticalDepth;
  node.moduleGates = definition.gates;
  node.moduleInputContract = definition.inputContract;
  node.moduleOutputContract = definition.outputContract;
  node.moduleSkills = compactUnique(definition.skills);
  node.skillPolicy = definition.skillPolicy;
  node.subflowTopology = definition.subflowTopology || "serial";
  node.depthSteps = buildNodeDepth(node, definition);
  if (node.agent)
    node.agent.skills = compactUnique((node.agent.skills || []).concat(node.moduleSkills));
  return node;
}

function availableModuleNames(scenario) {
  var builtins = {
      equity: [
        "股权投融资协议审阅 SOP",
        "法律尽职调查全流程",
        "投资条款清单核对",
        "股权转让协议审阅",
        "公司治理条款审阅",
        "交割条件与交割清单",
        "交易文件一致性校验",
        "争议解决条款与救济路径",
        "对赌回购与退出效力评估",
        "证据目录与证明目的编排",
        "四眼复核与引用核验"
      ],
      labor: [
        "诉前案件评估与立案策略",
        "诉讼请求与抗辩结构化",
        "管辖、时效与保全核查",
        "仲裁程序与节点管理",
        "庭审提纲与质证意见",
        "和解方案与损失测算",
        "证据目录与证明目的编排",
        "四眼复核与引用核验"
      ],
      data: [
        "数据处理活动盘点",
        "隐私政策条款审阅",
        "数据跨境合规模组",
        "安全事件处置预案",
        "合规整改路线图",
        "四眼复核与引用核验"
      ],
      general: [
        "通用材料解析",
        "类案检索与裁判倾向分析",
        "争议风险评估",
        "证据目录与证明目的编排",
        "四眼复核与引用核验",
        "通用法律报告"
      ]
    },
    names = (builtins[scenario] || builtins.general).slice();
  if (typeof appState !== "undefined") {
    names = names.concat((appState.selected && appState.selected.modules) || []).concat(
      (appState.customModules || [])
        .filter(function (item) {
          return item.lifecycle === "published";
        })
        .map(function (item) {
          return item.name;
        })
    );
  }
  return Array.from(new Set(names));
}
function resolveTopicOrigin(topic, scenario) {
  var modules = availableModuleNames(scenario),
    haystack = [topic.label].concat(topic.res || []).join(" "),
    keywords = [
      "股权",
      "投资",
      "治理",
      "对赌",
      "回购",
      "争议",
      "救济",
      "诉讼",
      "仲裁",
      "证据",
      "保全",
      "时效",
      "尽调",
      "披露",
      "交割",
      "签署",
      "一致性",
      "劳动",
      "竞业",
      "损失",
      "数据",
      "隐私",
      "跨境",
      "安全",
      "事实",
      "研究",
      "案例",
      "风险",
      "方案"
    ],
    match =
      topic.module && modules.indexOf(topic.module) >= 0
        ? topic.module
        : modules.find(function (name) {
            return (
              haystack.indexOf(name) >= 0 ||
              name.indexOf(topic.label) >= 0 ||
              keywords.some(function (word) {
                return word.length >= 2 && name.indexOf(word) >= 0 && haystack.indexOf(word) >= 0;
              })
            );
          });
  return match
    ? {
        origin: "library",
        originRef: match,
        generationReason: "语义命中流程模组库「" + match + "」"
      }
    : {
        origin: "ai-generated",
        originRef: "AI-COMPOSED",
        generationReason: "库内无完整匹配模组，AI 依据目标、风险与上下游契约生成"
      };
}
function assembleWorkflow(analysis, description, attachments) {
  var rule = getOrchestrationRule(),
    nodes = [],
    edges = [],
    counter = 0,
    text = description || "",
    specialists = topicCandidates(analysis.scenario, text).slice(0, analysis.topicCount),
    autonomy = Number(analysis.autonomy || 0),
    scriptMode = autonomy <= rule.scriptMax,
    explorationMode = autonomy >= rule.explorationMin;
  var specOrder = [];
  specialists.forEach(function (topic) {
    if (specOrder.indexOf(topic.spec) < 0) specOrder.push(topic.spec);
  });
  specialists.sort(function (a, b) {
    return specOrder.indexOf(a.spec) - specOrder.indexOf(b.spec);
  });
  function add(label, cat, x, y, exec, input, output, res, spec, meta) {
    counter++;
    meta = meta || {};
    var code = meta.code || "N-" + String(counter).padStart(2, "0"),
      node = {
        id: "n" + counter,
        code: code,
        stableKey: meta.stableKey || code,
        label: label,
        cat: cat,
        x: x,
        y: y,
        status: "todo",
        exec: exec,
        input: input,
        output: output,
        res: res || [],
        spec: spec || "",
        origin: meta.origin || "ai-generated",
        originRef: meta.originRef || "AI-COMPOSED",
        generationReason: meta.generationReason || "AI 依据任务画像动态生成",
        subflow: !!meta.subflow,
        parentId: meta.parentId || "",
        professionalLine: !!meta.professionalLine
      };
    node.agent = defaultAgent(node, analysis);
    var definition = node.origin === "library" ? moduleDefinitionByName(node.originRef) : null;
    if (definition) applyModuleDefinitionToNode(node, definition);
    else if (node.professionalLine)
      applyModuleDefinitionToNode(
        node,
        defaultModuleProfile(node.label, node.spec || "专业", node.output)
      );
    nodes.push(node);
    return node;
  }
  function connect(a, b, from, to) {
    edges.push([a.id, b.id, from || "r", to || "l"]);
  }
  var lib = function (ref) {
      return {
        origin: "library",
        originRef: ref,
        generationReason: "复用流程模组库「" + ref + "」"
      };
    },
    script = function (ref, reason) {
      return {
        origin: "script",
        originRef: ref,
        generationReason: reason || "调用脚本库中已版本化的固定脚本"
      };
    },
    gen = function (reason) {
      return { origin: "ai-generated", originRef: "AI-COMPOSED", generationReason: reason };
    };
  var intentMeta = gen("由语言模型理解自然语言目标并形成结构化任务契约");
  intentMeta.code = "N-01";
  var riskMeta = lib("法律任务复杂度与风险评分规则");
  riskMeta.code = "N-02";
  riskMeta.generationReason = "按可调整 RULESET 的显式权重与阈值计算复杂度、风险和自主度";
  var intent = add(
      "任务拆解与目标提取",
      "ai",
      40,
      125,
      "任务理解 Agent",
      "自然语言任务描述",
      "结构化任务树 · 目标与交付物",
      ["任务意图识别 Prompt", "结构化输出器"],
      "",
      intentMeta
    ),
    risk = add(
      "复杂度、风险与自主度研判",
      "auto",
      40,
      255,
      "规则评分引擎",
      "任务树 · 项目背景",
      "三项评分、判断依据与升级阈值",
      ["法律任务复杂度与风险评分规则"],
      "",
      riskMeta
    ),
    inputs = [intent, risk];
  if ((attachments || []).length) {
    var toolSettings =
        typeof appState !== "undefined" && appState.settings ? appState.settings : DEFAULT_SETTINGS,
      parsers = [],
      hasPdf = (attachments || []).some(function (a) {
        return /^(pdf|jpg|jpeg|png)$/i.test(a.ext);
      }),
      hasOffice = (attachments || []).some(function (a) {
        return /^(doc|docx|xls|xlsx|ppt|pptx)$/i.test(a.ext);
      });
    if (hasPdf)
      parsers.push(
        toolSettings.pdfParser === "docling"
          ? "Docling Office / PDF 结构化转换"
          : "MinerU PDF / 扫描件转 Markdown"
      );
    if (hasOffice)
      parsers.push(
        toolSettings.officeParser === "pandoc"
          ? "Pandoc Office 转 Markdown"
          : "Docling Office / PDF 结构化转换"
      );
    parsers.push("附件哈希与命名规范化");
    parsers = Array.from(new Set(parsers));
    var attachmentMeta = script(
      parsers.join(" + "),
      "依据附件格式与系统设置选择 MinerU / Docling / Pandoc，并生成可追溯的统一 Markdown 与附件清单"
    );
    attachmentMeta.code = "N-02A";
    attachmentMeta.stableKey = "stage:attachment-normalize";
    inputs.push(
      add(
        "附件标准化与格式转换",
        "script",
        40,
        385,
        "固定脚本运行器 · " + parsers.slice(0, 2).join(" / "),
        (attachments || [])
          .map(function (a) {
            return a.name;
          })
          .join(" · "),
        "统一 Markdown · 结构化 JSON · 页码锚点 · 文件哈希",
        parsers,
        "",
        attachmentMeta
      )
    );
  }
  var matcherMeta = scriptMode
    ? lib("标准法律任务 SOP")
    : gen("AI 综合目标、可用模组与节点契约生成候选链路");
  matcherMeta.code = "N-03";
  var matcher = add(
    scriptMode
      ? "标准 SOP 与清单装载"
      : explorationMode
        ? "AI 候选链路生成"
        : "流程模组、脚本与知识匹配",
    scriptMode ? "auto" : "ai",
    316,
    72,
    "流程编排 Agent",
    "任务画像 · 风险评分",
    scriptMode ? "锁定 SOP、固定脚本、检查清单与参数" : "候选模组、脚本、知识与处理链路",
    ["流程模组库", "脚本库", "律所知识库"],
    "",
    matcherMeta
  );
  inputs.forEach(function (n) {
    connect(n, matcher);
  });
  var stageMeta = scriptMode
    ? lib("SOP 偏差检查清单")
    : gen(
        explorationMode
          ? "开放式目标允许生成研究假设与动态子任务"
          : "按任务边界组合标准模组与自主判断节点"
      );
  stageMeta.code = "N-04";
  var stage = add(
    scriptMode
      ? "脚本偏差校验门禁"
      : explorationMode
        ? "AI 自主研究与假设验证"
        : "模组组合与边界确认",
    scriptMode ? "expert" : "ai",
    316,
    162,
    scriptMode ? "项目律师 + 规则引擎" : "研究编排 Agent",
    scriptMode ? "标准 SOP · 当前材料" : "候选链路 · 待验证问题",
    scriptMode ? "偏差项、例外授权与继续条件" : "研究假设、处理边界与推荐链路",
    scriptMode ? ["SOP 偏差检查清单"] : ["律所知识检索", "类案检索", "假设验证 Skill"],
    scriptMode ? "门禁" : "探索",
    stageMeta
  );
  connect(matcher, stage, "b", "t");
  var teamMeta = gen("按专业议题、利益冲突、档期和复核关系动态组建团队");
  teamMeta.code = "N-05";
  var team = add(
    "专家团队与 Agent 分工",
    "ai",
    316,
    252,
    "能力匹配 Agent",
    "推荐链路 · 专业标签",
    "候选团队、复核关系与任务分工",
    ["专家网络", "档期与匹配度"],
    "",
    teamMeta
  );
  connect(stage, team, "b", "t");
  var capabilityMeta = gen("按专业标签和经验画像计算匹配度");
  capabilityMeta.code = "N-05.1";
  capabilityMeta.subflow = true;
  capabilityMeta.parentId = team.id;
  var capability = add(
    "专业能力匹配",
    "ai",
    310,
    365,
    "匹配 Agent",
    "专业标签",
    "候选专家",
    ["专家能力画像"],
    "",
    capabilityMeta
  );
  var conflictMeta = lib("利益冲突与档期核验清单");
  conflictMeta.code = "N-05.2";
  conflictMeta.subflow = true;
  conflictMeta.parentId = team.id;
  var conflict = add(
    "利冲与档期核验",
    "auto",
    414,
    365,
    "核验引擎",
    "候选专家",
    "可用名单",
    ["利冲库", "档期系统"],
    "",
    conflictMeta
  );
  var assignmentMeta = gen("综合匹配度、冲突核验和项目负责人确认结果生成派单");
  assignmentMeta.code = "N-05.3";
  assignmentMeta.subflow = true;
  assignmentMeta.parentId = team.id;
  var assignment = add(
    "分工确认与派单",
    "ai",
    362,
    470,
    "项目负责人 + 分工 Agent",
    "候选专家 · 可用名单",
    "正式分工与复核关系",
    ["项目组织规则"],
    "",
    assignmentMeta
  );
  connect(team, capability, "b", "t");
  connect(team, conflict, "b", "t");
  connect(capability, assignment, "b", "t");
  connect(conflict, assignment, "b", "t");
  var groups = {};
  specialists.forEach(function (topic) {
    (groups[topic.spec] || (groups[topic.spec] = [])).push(topic);
  });
  var groupGap = 46,
    intraGap = 26,
    totalHeight = 0;
  specOrder.forEach(function (spec, index) {
    var count = groups[spec].length;
    totalHeight += count * H + Math.max(0, count - 1) * intraGap;
    if (index) totalHeight += groupGap;
  });
  var nextY = Math.max(82, Math.round((620 - totalHeight) / 2) + 18),
    specialistNodes = [],
    specialistCode = 6;
  specOrder.forEach(function (spec, specIndex) {
    groups[spec].forEach(function (topic, index) {
      var source = resolveTopicOrigin(topic, analysis.scenario);
      source.code = "N-" + String(specialistCode++).padStart(2, "0");
      source.stableKey = "topic:" + analysis.scenario + ":" + topic.key;
      source.professionalLine = true;
      var n = add(
        topic.label,
        "expert",
        592,
        nextY,
        topic.role,
        "任务材料 · 上游结构化结果",
        topic.output,
        topic.res,
        topic.spec,
        source
      );
      specialistNodes.push(n);
      connect(assignment, n, "r", "l");
      nextY += H + (index < groups[spec].length - 1 ? intraGap : 0);
    });
    if (specIndex < specOrder.length - 1) nextY += groupGap;
  });
  var consult = null,
    consultPrep = null,
    professionalDomains = Array.from(
      new Set(
        specialists.map(function (topic) {
          return topic.spec;
        })
      )
    ),
    crossLineConsult =
      professionalDomains.length >= 2 &&
      /协作|争议|诉讼|仲裁|分歧|救济|对赌|回购|控制权/.test(text),
    consultRequired =
      analysis.riskScore >= rule.consultRisk ||
      specialists.length >= rule.consultTopics ||
      crossLineConsult;
  if (consultRequired) {
    var triggerReason =
        analysis.riskScore >= rule.consultRisk
          ? "风险评分 " + analysis.riskScore + " 达到会诊阈值 " + rule.consultRisk
          : specialists.length >= rule.consultTopics
            ? "并行专业议题达到 " + specialists.length + " 个"
            : "诉讼与非诉专业线同时命中交叉风险",
      prepMeta = gen("归集各专业 Agent 的结论、证据和冲突，形成可供专家会议决策的议题矩阵");
    prepMeta.stableKey = "stage:consult-prep";
    consultPrep = add(
      "分歧与升级议题归集",
      "ai",
      868,
      105,
      "会诊准备 Agent",
      "各专业 Agent 意见 · 引用依据 · 风险分级",
      "议题矩阵 · 立场差异 · 待决策事项",
      ["会诊议题归集 Prompt", "证据引用核验"],
      "会诊准备",
      prepMeta
    );
    var consultMeta = lib("诉讼—非诉专家会诊机制");
    consultMeta.stableKey = "stage:consult";
    consult = add(
      "诉讼 × 非诉专家会诊",
      "consult",
      868,
      230,
      "项目负责人 + 诉讼/非诉专家",
      "议题矩阵 · 专业立场 · 交易与争议约束",
      "共识意见 · 保留意见 · 升级决策 · 责任人",
      ["诉讼—非诉专家会诊机制", "会诊纪要模板"],
      "会诊",
      consultMeta
    );
    consult.trigger = "触发原因：" + triggerReason;
    specialistNodes.forEach(function (n) {
      connect(n, consultPrep);
    });
    connect(consultPrep, consult, "b", "t");
  }
  var qaMeta = lib("四眼复核与引用核验");
  qaMeta.stableKey = "stage:quality-gate";
  var qa = add(
    consult ? "会诊结论整合与质量门禁" : "交叉复核与质量门禁",
    "expert",
    868,
    consult ? 360 : 240,
    "项目负责人 + 复核律师 + 质量 Agent",
    consult ? "共识意见 · 保留意见 · 升级决策" : "各专业线意见",
    consult ? "统一结论 · 保留意见披露 · 引用校验 · 签发条件" : "遗漏回扫 · 引用校验 · 签发条件",
    ["四眼复核与引用核验", "Markdown 引用与链接核验", "会诊结论整合清单"],
    "质控",
    qaMeta
  );
  if (consult) connect(consult, qa, "b", "t");
  else
    specialistNodes.forEach(function (n) {
      connect(n, qa);
    });
  /** 按编排规则装配人工介入门禁节点：机器只做归集，决定权留给具名责任人。 */
  function addInterventionGate(label, x, y, modeId, overrides, meta) {
    var config = normalizeInterventionConfig(defaultInterventionConfig(modeId, overrides)),
      mode = findInterventionMode(config.modeId),
      gateMeta = Object.assign(
        {
          origin: "human",
          originRef: config.modeName,
          generationReason: "编排规则要求在此设置人工介入门禁：" + (mode.summary || config.modeName)
        },
        meta || {}
      ),
      gate = add(
        label,
        "human",
        x,
        y,
        config.actor,
        "上游节点产出 · 风险提示 · 待决事项",
        config.modeName + "结论 · 处理意见 · 责任人与时间留痕",
        ["人工介入方式「" + config.modeName + "」", config.channel],
        "人工门禁",
        gateMeta
      );
    gate.intervention = config;
    return gate;
  }
  var riskGate = null,
    signGate = null,
    deliveryY = 170,
    packageY = 315;
  if (analysis.riskScore >= rule.humanGateRisk)
    riskGate = addInterventionGate(
      "高风险人工介入门禁",
      868,
      consult ? 478 : 358,
      rule.defaultInterventionMode,
      {
        trigger: "risk",
        riskThreshold: rule.humanGateRisk,
        note:
          "风险评分 " +
          analysis.riskScore +
          " 达到人工介入阈值 " +
          rule.humanGateRisk +
          "，链路暂停等待人工决定"
      },
      { stableKey: "stage:human-risk-gate" }
    );
  if (rule.humanGateBeforeDelivery) {
    deliveryY = 140;
    packageY = 430;
  }
  var draftMeta = lib("交付报告模板");
  draftMeta.stableKey = "stage:markdown-draft";
  var deliver = add(
    (SCENARIOS[analysis.scenario] || SCENARIOS.general).name.indexOf("审阅") >= 0
      ? "审阅意见生成 Markdown"
      : "项目成果生成 Markdown",
    "ai",
    1144,
    deliveryY,
    "成果生成 Agent + 项目负责人",
    "复核通过的专业意见",
    "final.md · 风险矩阵 · 行动清单",
    ["交付报告模板", "Markdown 引用与链接核验"],
    "",
    draftMeta
  );
  if (riskGate) {
    riskGate.trigger =
      "触发原因：风险评分 " + analysis.riskScore + " ≥ 人工介入阈值 " + rule.humanGateRisk;
    connect(qa, riskGate, "b", "t");
    connect(riskGate, deliver);
  } else connect(qa, deliver);
  var renderer =
      typeof appState !== "undefined" &&
      appState.settings &&
      appState.settings.renderer === "pandoc-both"
        ? "Pandoc Markdown 转 Word + PDF"
        : typeof appState !== "undefined" &&
            appState.settings &&
            appState.settings.renderer === "markdown-only"
          ? "Markdown 成果归档"
          : "Pandoc Markdown 转 Word",
    packageMeta = script(
      renderer,
      "最终 Markdown 经人工签发后，由 Pandoc 套用律所模板生成 Word / PDF 成果"
    );
  packageMeta.stableKey = "stage:document-package";
  if (rule.humanGateBeforeDelivery) {
    signGate = addInterventionGate(
      "交付前签发门禁",
      1144,
      285,
      "sign",
      { trigger: "always", note: "对外交付物必须经授权签字人签发后才允许转换归档" },
      { stableKey: "stage:human-sign-off" }
    );
    signGate.trigger = "触发原因：编排规则要求交付前必须完成人工签发";
    connect(deliver, signGate, "b", "t");
  }
  var packageNode = add(
    "Pandoc 成果转换与归档",
    "script",
    1144,
    packageY,
    "固定脚本运行器 · Pandoc",
    "已签发 final.md · reference.docx",
    "可交付 Word / PDF · 转换日志 · 成果哈希",
    [renderer, "附件哈希与命名规范化"],
    "交付",
    packageMeta
  );
  if (signGate) connect(signGate, packageNode, "b", "t");
  else connect(deliver, packageNode, "b", "t");
  nodes.forEach(function (n, index) {
    n.status = index < 2 ? "done" : index === 2 ? "active" : "todo";
  });
  return { nodes: nodes, edges: edges, analysis: analysis, createdAt: new Date().toISOString() };
}

function inferScenario(text) {
  var scores = {
      equity: keywordCount(text, /股权|投资|融资|股东|估值|对赌|回购|增资|董事会|控制权/g),
      labor: keywordCount(text, /劳动|员工|竞业|工伤|解除|加班|工资|社保|用工/g),
      data: keywordCount(text, /数据|个人信息|隐私|跨境传输|网安|算法|会员平台|数据安全/g)
    },
    winner = "general",
    max = 0;
  Object.keys(scores).forEach(function (key) {
    if (scores[key] > max) {
      max = scores[key];
      winner = key;
    }
  });
  return winner;
}
