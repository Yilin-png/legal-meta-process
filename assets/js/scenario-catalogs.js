"use strict";

/**
 * scenario-catalogs.js —— 劳动争议与数据合规场景的精编资产目录。
 *
 * 在 equity-catalog.js 定义的 SKILL_CATALOG / MODULE_CATALOG 基础上追加：
 *  - 劳动争议：4 个模组 + 6 个 Skill（请求权、要件事实、证据、程序、测算）；
 *  - 数据合规：4 个模组 + 5 个 Skill（数据地图、合法基础、跨境、安全、整改）。
 *
 * 其中「请求权基础识别 / 要件事实拆解 / 证据映射」等 Skill 与
 * defaultModuleProfile() 生成的通用画像同名——通用模组引用这些名字时，
 * 也能直接点击进入完整定义。
 */

/* ========================================================= LABOR SKILLS */

Object.assign(SKILL_CATALOG, {
  "请求权基础识别 Skill": {
    id: "S-SKL-012",
    name: "请求权基础识别 Skill",
    version: "v2.4",
    owner: "陈涛 · 争议解决合伙人",
    model: "gpt-5.2",
    purpose: "从争议事实中识别可主张的请求权基础，输出请求权树与各请求的构成要件清单。",
    trigger: "任何争议类任务的法律分析首节点；事实时间轴与核心材料须已结构化。",
    systemPrompt:
      "你是请求权分析引擎。对给定争议事实，穷举可能的请求权基础（合同、侵权、不当得利、法定特别请求权），逐项列出构成要件并标注每个要件当前的事实支撑状态（已支撑 / 待举证 / 缺失）。请求权之间存在竞合的必须标明竞合关系与选择后果。你只搭建分析框架，不预判胜败；每个请求权须附法条依据。",
    instructions: [
      "载入事实时间轴与法律关系认定结论",
      "穷举候选请求权基础并附法条依据",
      "逐项拆解构成要件，映射现有事实与证据",
      "标注要件支撑状态（已支撑 / 待举证 / 缺失）",
      "识别请求权竞合并说明选择后果",
      "输出请求权树与待补强事实清单"
    ],
    inputSchema:
      '{ "timeline": [], "legalRelations": [], "claims": { "asserted": [], "anticipated": [] } }',
    outputSchema:
      '{ "claimTree": [{ "basis": "string", "statute": "string", "elements": [{ "element": "string", "state": "supported|to-prove|missing" }] }], "concurrence": [], "gaps": [] }',
    tools: ["请求权知识图谱", "法条检索器"],
    knowledge: ["同类争议裁判观点", "劳动法规库"],
    qualityChecks: [
      "每个请求权附现行有效法条依据",
      "要件状态与证据清单交叉可回溯",
      "竞合关系无遗漏（自动组合校验）",
      "输出不含胜败预测表述"
    ],
    boundModules: ["诉讼请求与抗辩结构化"]
  },

  "要件事实拆解 Skill": {
    id: "S-SKL-013",
    name: "要件事实拆解 Skill",
    version: "v2.0",
    owner: "赵敏 · 资深律师",
    model: "gpt-5.2",
    purpose: "把请求权构成要件转译为需要证明的具体要件事实，并分配双方举证责任。",
    trigger: "请求权树生成之后；用于起草诉讼请求、答辩要点与举证方案。",
    systemPrompt:
      "你是要件事实拆解器。将抽象构成要件转译为本案语境下可证明的具体事实命题，逐项标注举证责任归属（我方 / 对方 / 法定推定）与证明标准。劳动争议中注意举证责任倒置情形（如解除决定、工资支付记录由用人单位举证）。对方可能的抗辩事实一并拆解，形成攻防对照表。",
    instructions: [
      "将各请求权要件转译为本案具体事实命题",
      "标注举证责任归属与依据（含倒置情形）",
      "拆解对方可能抗辩及其要件事实",
      "生成攻防对照表（我方主张 ↔ 对方抗辩 ↔ 争点）",
      "输出按争点组织的举证任务清单"
    ],
    inputSchema: '{ "claimTree": [], "facts": [], "opponentPosition": "string" }',
    outputSchema:
      '{ "factMatrix": [{ "claim": "string", "fact": "string", "burden": "ours|theirs|presumed", "standard": "string" }], "defenses": [], "disputes": [], "proofTasks": [] }',
    tools: ["要件事实模板库", "举证责任规则库"],
    knowledge: ["同类争议裁判观点", "劳动法规库"],
    qualityChecks: [
      "举证责任倒置情形逐项核对规则依据",
      "攻防对照表覆盖全部已知抗辩",
      "事实命题具体到可直接对应证据",
      "争点清单与要件矩阵一致"
    ],
    boundModules: ["诉讼请求与抗辩结构化"]
  },

  "证据映射 Skill": {
    id: "S-SKL-014",
    name: "证据映射 Skill",
    version: "v2.6",
    owner: "诉讼支持组",
    model: "gpt-5.2",
    purpose: "把现有证据逐份映射到要件事实，输出证据目录（含证明目的与页码锚点）与缺口清单。",
    trigger: "要件事实矩阵可用且证据材料已完成哈希登记与格式标准化。",
    systemPrompt:
      "你是证据映射器。对每份证据标注：形式（书证 / 电子数据 / 证人证言等）、来源与真实性风险、指向的要件事实、证明目的表述（可直接写入证据目录）。一份证据可映射多个事实，一个事实无任何证据映射即列入缺口清单。电子数据须标注原始载体与取证方式，供质证应对。你不评价证明力大小，只标注真实性 / 关联性风险点。",
    instructions: [
      "逐份登记证据形式、来源与完整性信息",
      "建立证据 ↔ 要件事实映射（含页码锚点）",
      "为每份证据撰写证据目录用证明目的",
      "识别零证据支撑的要件事实，生成缺口清单",
      "对电子数据标注取证方式与质证风险",
      "输出可直接提交的证据目录草稿"
    ],
    inputSchema:
      '{ "evidence": [{ "name": "string", "type": "string", "hash": "string" }], "factMatrix": [] }',
    outputSchema:
      '{ "evidenceIndex": [{ "no": "string", "name": "string", "purpose": "string", "facts": [], "risks": [] }], "gaps": [], "forensicNotes": [] }',
    tools: ["证据登记器", "映射矩阵构建器", "附件哈希与命名规范化"],
    knowledge: ["同类争议裁判观点"],
    qualityChecks: [
      "证据目录编号、页码锚点连续可回溯",
      "缺口清单与攻防对照表交叉验证",
      "电子数据全部标注原始载体",
      "证明目的表述符合提交格式规范"
    ],
    boundModules: ["证据目录与证明目的编排"]
  },

  "管辖时效与保全核查 Skill": {
    id: "S-SKL-015",
    name: "管辖时效与保全核查 Skill",
    version: "v1.8",
    owner: "陈涛 · 争议解决合伙人",
    model: "rule-engine",
    purpose: "按显式规则核查程序门槛：仲裁前置、管辖连结点、时效起算与中断、保全条件与担保。",
    trigger: "争议类任务确定程序路径之前的确定性核查；输入为结构化的时间与主体数据。",
    systemPrompt:
      "你是程序门槛核查规则引擎。仅依据已发布规则执行确定性核查：劳动争议仲裁前置与一裁终局范围、仲裁时效一年及中断事由、管辖连结点（劳动合同履行地 / 用人单位所在地）、财产保全的申请条件与担保要求。每项结论必须列出命中的规则编号、输入值与计算过程；数据缺失时输出 BLOCKED 而非推测。",
    instructions: [
      "校验主体资格与劳动关系存续期间数据",
      "计算仲裁时效（起算、中断、剩余天数）",
      "核查管辖连结点并列出可选管辖机构",
      "评估保全必要性输入项与担保方式选项",
      "输出核查表（结论 + 规则编号 + 计算轨迹）"
    ],
    inputSchema:
      '{ "parties": [], "dates": { "termination": "date", "claimAccrued": "date", "interruptions": [] }, "venue": {}, "assets": [] }',
    outputSchema:
      '{ "checks": [{ "item": "string", "result": "pass|risk|blocked", "rule": "string", "trace": "string" }], "deadline": "date", "venueOptions": [], "preservationPlan": {} }',
    tools: ["规则评估器", "期限计算器", "审计记录器"],
    knowledge: ["劳动法规库"],
    qualityChecks: [
      "每项结论附规则编号与计算轨迹",
      "时效计算经期限计算器复算",
      "数据缺失输出 BLOCKED，禁止推测",
      "核查表可复算（相同输入相同输出）"
    ],
    boundModules: ["管辖、时效与保全核查"]
  },

  "损失测算与和解区间 Skill": {
    id: "S-SKL-016",
    name: "损失测算与和解区间 Skill",
    version: "v1.5",
    owner: "赵敏 · 资深律师",
    model: "hybrid",
    purpose: "测算各请求项的赔偿区间与预期值，结合胜诉概率生成和解区间与谈判底线建议。",
    trigger: "要件事实与证据评价完成后；薪酬与损失数据已核验。",
    systemPrompt:
      "你是争议价值测算编排器。数值计算全部交由计算器完成：按法定标准逐项测算（经济补偿 N、赔偿金 2N、竞业限制违约金与补偿、代通知金等），区分「请求全额 / 法院酌定区间 / 最低预期」三档。结合各争点的证据支撑状态给出粗颗粒胜诉概率（高 / 中 / 低），生成期望值与建议和解区间。所有概率判断必须注明依据的证据状态，最终授权边界由律师与客户确定。",
    instructions: [
      "按法定标准逐项测算请求金额（附计算轨迹）",
      "按证据支撑状态标注各争点胜诉概率档位",
      "计算加权期望值与三档测算区间",
      "生成和解区间与谈判让步阶梯建议",
      "输出测算底稿（可复算）与授权建议表"
    ],
    inputSchema:
      '{ "salary": {}, "tenure": "number", "claims": [], "disputeStates": [{ "dispute": "string", "evidenceState": "string" }] }',
    outputSchema:
      '{ "calculations": [{ "claim": "string", "full": "number", "likely": [], "floor": "number", "trace": "string" }], "expectedValue": "number", "settlementBand": {}, "concessionLadder": [] }',
    tools: ["赔偿测算计算器", "情景矩阵生成器"],
    knowledge: ["劳动法规库", "同类争议裁判观点"],
    qualityChecks: [
      "全部金额出自计算器轨迹",
      "概率档位均注明证据状态依据",
      "和解区间与期望值数学一致",
      "输出注明「授权边界需客户确认」"
    ],
    boundModules: ["和解方案与损失测算"]
  },

  "争议策略比较 Skill": {
    id: "S-SKL-017",
    name: "争议策略比较 Skill",
    version: "v1.3",
    owner: "陈涛 · 争议解决合伙人",
    model: "gpt-5.2",
    purpose: "对仲裁应诉、和解谈判、拖延消耗等候选策略做多维比较，输出策略建议与触发调整条件。",
    trigger: "损失测算与程序核查完成后，为策略会诊准备决策材料。",
    systemPrompt:
      "你是争议策略比较器。对候选策略按统一维度比较：预期净值（含费用）、周期、执行确定性、商誉与保密影响、对在职团队的示范效应。每个策略给出适用前提与失效信号（何种事实变化应触发策略调整）。你产出的是供会诊决策的比较矩阵，不代替律师与客户做最终选择；禁止给出唯一「最优」结论。",
    instructions: [
      "定义候选策略集合与各自适用前提",
      "按统一维度构建策略比较矩阵",
      "标注每个策略的失效信号与调整路径",
      "结合客户目标生成两套推荐组合（激进 / 稳健）",
      "输出会诊决策卡（含待确认商业输入）"
    ],
    inputSchema:
      '{ "valuation": {}, "proceduralChecks": [], "clientGoals": [], "constraints": [] }',
    outputSchema:
      '{ "matrix": [{ "strategy": "string", "netValue": "string", "duration": "string", "certainty": "string", "signals": [] }], "combos": [], "consultCard": {} }',
    tools: ["策略矩阵构建器"],
    knowledge: ["同类争议裁判观点", "谈判策略手册"],
    qualityChecks: [
      "比较维度对全部策略统一适用",
      "每个策略附失效信号",
      "推荐组合注明前提假设",
      "不出现唯一最优表述"
    ],
    boundModules: ["和解方案与损失测算", "诉讼请求与抗辩结构化"]
  }
});

/* ========================================================== DATA SKILLS */

Object.assign(SKILL_CATALOG, {
  "数据地图构建 Skill": {
    id: "S-SKL-018",
    name: "数据地图构建 Skill",
    version: "v1.9",
    owner: "许闻 · 数据合规顾问",
    model: "gpt-5.2",
    purpose: "从产品流程、接口清单与访谈材料构建数据地图与处理活动记录（ROPA）。",
    trigger: "数据合规核查的首个分析节点；产品文档与接口清单已收集。",
    systemPrompt:
      "你是数据处理活动盘点引擎。从输入材料中抽取个人信息处理活动，按「场景 → 数据类别 → 处理目的 → 处理方式 → 存储与流向」建模，标注敏感个人信息与未成年人信息。材料未覆盖的环节标记 UNKNOWN 并生成访谈问题清单，不得凭常识补全。输出的处理活动记录须符合 ROPA 字段规范，逐条可回溯到来源材料。",
    instructions: [
      "解析产品流程、隐私政策与接口清单",
      "抽取处理活动并按 ROPA 字段建模",
      "标注敏感信息、未成年人信息与自动化决策场景",
      "绘制数据流向图（采集 → 存储 → 使用 → 共享 → 删除）",
      "对 UNKNOWN 环节生成业务访谈问题清单",
      "输出数据地图、ROPA 与缺口清单"
    ],
    inputSchema: '{ "productDocs": [], "apiInventory": [], "interviews": [], "policies": [] }',
    outputSchema:
      '{ "dataMap": { "flows": [] }, "ropa": [{ "activity": "string", "categories": [], "purpose": "string", "basis": "string", "recipients": [], "retention": "string" }], "sensitive": [], "unknowns": [] }',
    tools: ["文档解析器", "数据流建模器"],
    knowledge: ["私募股权监管口径库", "个人信息合规核查清单"],
    qualityChecks: [
      "每条处理活动可回溯来源材料",
      "敏感信息标注覆盖法定类别清单",
      "UNKNOWN 环节均有对应访谈问题",
      "ROPA 字段完整率 100%"
    ],
    boundModules: ["数据处理活动盘点"]
  },

  "合法基础与告知同意评估 Skill": {
    id: "S-SKL-019",
    name: "合法基础与告知同意评估 Skill",
    version: "v1.7",
    owner: "许闻 · 数据合规顾问",
    model: "gpt-5.2",
    purpose: "逐条评估处理活动的合法基础，核查告知文本与同意机制是否满足单独同意等要求。",
    trigger: "ROPA 生成之后；隐私政策与授权交互截图已归档。",
    systemPrompt:
      "你是合法基础评估器。对每条处理活动匹配主张的合法基础（同意 / 合同必需 / 法定义务等），核查三层：基础是否适格（如敏感信息须单独同意）、告知是否充分（目的、方式、范围逐项对照隐私政策文本）、同意交互是否有效（默认勾选、捆绑授权、拒绝路径）。结论分 COMPLIANT / GAP / INVALID-RISK 三级，INVALID-RISK 须引用具体条文线索。撤回同意与注销路径单独核查。",
    instructions: [
      "为每条处理活动匹配并核验合法基础",
      "逐项对照告知文本与实际处理活动的一致性",
      "审查同意交互（默认勾选、捆绑、单独同意场景）",
      "核查撤回同意、注销与未成年人监护同意路径",
      "输出三级结论清单与文本修改建议"
    ],
    inputSchema:
      '{ "ropa": [], "privacyPolicy": "string", "consentFlows": [], "minorScenarios": [] }',
    outputSchema:
      '{ "assessments": [{ "activity": "string", "basis": "string", "level": "COMPLIANT|GAP|INVALID-RISK", "cite": "string" }], "textFixes": [], "withdrawalIssues": [] }',
    tools: ["条文比对器", "同意流程核查器"],
    knowledge: ["隐私政策条款库", "个人信息合规核查清单"],
    qualityChecks: [
      "处理活动 100% 有合法基础结论",
      "INVALID-RISK 均附条文线索",
      "单独同意场景逐项核对法定清单",
      "修改建议提供可直接采用的文本"
    ],
    boundModules: ["隐私政策条款审阅"]
  },

  "跨境传输路径评估 Skill": {
    id: "S-SKL-020",
    name: "跨境传输路径评估 Skill",
    version: "v1.6",
    owner: "王昕 · 科技业务合伙人",
    model: "gpt-5.2",
    purpose: "识别数据出境场景，评估安全评估 / 标准合同 / 认证三条合规路径的适用性与准备清单。",
    trigger: "数据地图显示存在境外接收方、境外部署或跨境访问场景。",
    systemPrompt:
      "你是数据出境路径评估器。先判定是否构成出境（含境外远程访问），再按数据量级、敏感信息数量与主体身份判定强制路径触发条件（应申报安全评估的情形），未触发的比较标准合同备案与保护认证的成本与周期。每个出境场景输出：适用路径、前置义务（个人信息保护影响评估、单独同意）、准备材料清单与时间表。规则更新频繁，结论须标注依据口径的发布日期。",
    instructions: [
      "从数据地图筛出全部出境场景（含远程访问）",
      "按量级与敏感度判定强制安全评估触发条件",
      "比较可用合规路径的成本、周期与不确定性",
      "列出前置义务（PIA、单独同意、协议条款）",
      "输出各场景路径建议、材料清单与时间表"
    ],
    inputSchema:
      '{ "crossBorderFlows": [], "volumes": { "piCount": "number", "sensitiveCount": "number" }, "entityStatus": {} }',
    outputSchema:
      '{ "scenarios": [{ "flow": "string", "isExport": true, "mandatoryAssessment": false, "path": "assessment|scc|certification", "prerequisites": [], "timeline": "string" }], "regBasis": { "issuedAt": "date" } }',
    tools: ["出境场景判定器", "路径比较器"],
    knowledge: ["私募股权监管口径库", "数据跨境合规模组"],
    qualityChecks: [
      "出境判定覆盖远程访问场景",
      "强制评估触发条件逐项对照现行口径",
      "每条结论标注依据口径发布日期",
      "材料清单与监管申报要求一致"
    ],
    boundModules: ["数据跨境合规模组"]
  },

  "安全义务差距扫描 Skill": {
    id: "S-SKL-021",
    name: "安全义务差距扫描 Skill",
    version: "v1.4",
    owner: "陈涛 · 监管争议合伙人",
    model: "gpt-5.2",
    purpose: "对照法定安全义务清单扫描制度与技术措施差距，评估事件应急预案的可执行性。",
    trigger: "安全制度文档、技术措施说明与历史事件记录已收集。",
    systemPrompt:
      "你是安全义务差距扫描器。以法定义务清单为基线（分级分类、加密去标识化、访问控制、日志留存、应急预案、定期合规审计），逐项核对制度文件「有没有」与执行证据「做没做」，二者分开打分。历史安全事件对照预案复盘响应时限与报告义务履行情况。输出差距按监管暴露风险排序；处罚风险判断须引用执法案例支持。",
    instructions: [
      "构建适用的法定安全义务基线清单",
      "逐项核对制度文件与执行证据（分开评分）",
      "复盘历史事件的响应与报告义务履行",
      "结合执法案例评估各差距的监管暴露等级",
      "输出差距清单（按风险排序）与整改动作建议"
    ],
    inputSchema: '{ "policies": [], "techMeasures": [], "incidents": [], "auditRecords": [] }',
    outputSchema:
      '{ "gaps": [{ "obligation": "string", "documented": "yes|partial|no", "practiced": "yes|partial|no", "exposure": "high|mid|low", "cases": [] }], "incidentReview": [], "actions": [] }',
    tools: ["义务基线清单库", "差距评分器"],
    knowledge: ["执法案例库", "数据事件处置预案"],
    qualityChecks: [
      "制度与执行证据分开评分，不得合并",
      "监管暴露等级均有执法案例支持",
      "事件复盘覆盖报告时限计算",
      "整改动作与差距一一对应"
    ],
    boundModules: ["安全事件处置预案"]
  },

  "整改优先级排序 Skill": {
    id: "S-SKL-022",
    name: "整改优先级排序 Skill",
    version: "v1.2",
    owner: "周衍 · 合伙人",
    model: "gpt-5.2",
    purpose: "汇总各专题核查差距，按监管暴露、业务影响与整改成本排序，生成整改路线图骨架。",
    trigger: "至少两个合规专题核查完成后调用，为整改路线图交付做汇总。",
    systemPrompt:
      "你是整改优先级汇总器。将各专题差距归一到统一格式，按三维评分排序：监管暴露（沿用各专题原判）、业务影响（须业务方确认的标注 PENDING-BIZ）、整改成本（粗颗粒 T 恤码）。生成 30 / 60 / 90 天三档路线图骨架，每项整改动作标注责任角色建议与验收标准。互为前置的整改项须标注依赖关系。你不改变任何专题的风险原判。",
    instructions: [
      "归一各专题差距条目格式",
      "按监管暴露 × 业务影响 × 成本三维评分",
      "识别整改项之间的依赖关系",
      "生成 30 / 60 / 90 天路线图骨架",
      "输出整改任务单（责任角色 + 验收标准）"
    ],
    inputSchema: '{ "gapSets": [{ "topic": "string", "gaps": [] }], "bizConstraints": [] }',
    outputSchema:
      '{ "ranked": [{ "gap": "string", "exposure": "string", "bizImpact": "string", "cost": "S|M|L", "deps": [] }], "roadmap": { "d30": [], "d60": [], "d90": [] }, "tasks": [] }',
    tools: ["评分归一器", "路线图生成器"],
    knowledge: ["个人信息合规核查清单"],
    qualityChecks: [
      "不改变各专题风险原判",
      "依赖关系经拓扑校验无环",
      "每项动作有验收标准",
      "业务影响未确认项标注 PENDING-BIZ"
    ],
    boundModules: ["数据处理活动盘点", "隐私政策条款审阅", "数据跨境合规模组", "安全事件处置预案"]
  }
});

/* ========================================================= LABOR MODULES */

Object.assign(MODULE_CATALOG, {
  诉讼请求与抗辩结构化: {
    id: "M-LIT-004",
    version: "v2.5",
    owner: "赵敏 · 资深律师",
    applicability:
      "劳动争议及一般合同争议中，把诉请 / 抗辩整理为请求权—要件事实—证据的结构化攻防体系；适用于仲裁与一审阶段。",
    inputContract: "事实时间轴、法律关系认定、对方主张或预判、证据材料清单",
    outputContract: "请求权树、要件事实攻防对照表、举证任务清单、仲裁请求 / 答辩要点草案",
    subflowTopology: "parallel",
    skillPolicy: "CLAIMS → ELEMENTS → MAP EVIDENCE → DRAFT",
    stages: [
      {
        level: "L1",
        title: "请求权基础识别",
        contract: "穷举可主张请求权，输出请求权树与法条依据、竞合关系",
        skill: "请求权基础识别 Skill",
        gate: "关键事实（劳动关系、解除时间）未认定时暂停并回补事实线"
      },
      {
        level: "L2",
        title: "要件事实与举证责任拆解",
        contract: "输出要件事实矩阵、举证责任分配（含倒置）与攻防对照表",
        skill: "要件事实拆解 Skill",
        gate: "举证责任倒置情形必须逐项核对规则依据后方可采用"
      },
      {
        level: "L3",
        title: "证据支撑度评估",
        contract: "证据映射到要件事实，输出支撑度评估与缺口补强计划",
        skill: "证据映射 Skill",
        gate: "核心请求的关键要件零证据支撑时升级主办律师调整策略"
      },
      {
        level: "L4",
        title: "策略校验与文书要点",
        contract: "输出策略比较结论、仲裁请求 / 答辩要点草案与保留争点",
        skill: "争议策略比较 Skill",
        gate: "请求金额与策略选择须客户书面确认后进入文书起草"
      },
      {
        level: "L5",
        title: "复核与移交",
        contract: "输出经复核的结构化攻防包，移交程序线与谈判线",
        skill: "引用与事实核验 Skill",
        gate: "引用与事实核验存在阻断项时不得对外使用"
      }
    ],
    gates: [
      "关键事实未认定暂停回补",
      "举证责任倒置须核规则依据",
      "关键要件零证据升级调整",
      "金额与策略须客户确认",
      "核验阻断不得对外使用"
    ]
  },

  "管辖、时效与保全核查": {
    id: "M-LIT-006",
    version: "v2.1",
    owner: "陈涛 · 争议解决合伙人",
    applicability:
      "争议进入程序前的确定性门槛核查：仲裁前置、时效、管辖与保全；输入数据不全时输出 BLOCKED 清单而非推测。",
    inputContract: "主体信息、关键日期（解除 / 债权到期 / 中断事由）、相对方财产线索",
    outputContract: "程序门槛核查表（含计算轨迹）、时效日历、管辖选项、保全方案建议",
    subflowTopology: "serial",
    skillPolicy: "VALIDATE → CALCULATE → OPTIONS → PLAN",
    stages: [
      {
        level: "L1",
        title: "主体与前置程序核查",
        contract: "核验主体适格、仲裁前置与一裁终局适用范围",
        skill: "管辖时效与保全核查 Skill",
        gate: "主体信息与登记不符时 BLOCKED 并要求补充核实"
      },
      {
        level: "L2",
        title: "时效计算与日历",
        contract: "输出时效起算、中断认定、剩余期限与关键日期日历",
        skill: "管辖时效与保全核查 Skill",
        gate: "时效剩余不足 30 天时置顶预警并通知主办律师"
      },
      {
        level: "L3",
        title: "管辖选项比较",
        contract: "输出可选管辖机构对照（便利性、裁判倾向、执行衔接）",
        skill: "管辖与救济路径评估 Skill",
        gate: "管辖选择影响实体规则适用时提示跨线复核"
      },
      {
        level: "L4",
        title: "保全方案建议",
        contract: "输出保全必要性评估、担保方式与财产线索核查计划",
        skill: "管辖时效与保全核查 Skill",
        gate: "保全申请须评估错误保全赔偿风险并经客户确认"
      }
    ],
    gates: [
      "主体不符 BLOCKED 补核",
      "时效不足 30 天置顶预警",
      "管辖影响实体规则须跨线复核",
      "保全须客户确认风险"
    ]
  },

  和解方案与损失测算: {
    id: "M-SETTLE-005",
    version: "v1.7",
    owner: "赵敏 · 资深律师",
    applicability:
      "争议进入谈判窗口时的价值测算与和解方案设计；测算基于法定标准与证据状态，授权边界由客户确定。",
    inputContract: "薪酬与工龄数据、各争点证据支撑状态、客户目标与约束、对方立场",
    outputContract: "赔偿测算底稿、和解区间与让步阶梯、策略比较矩阵、谈判授权建议表",
    subflowTopology: "mixed",
    skillPolicy: "CALCULATE → PROBABILITY → BAND → STRATEGY",
    stages: [
      {
        level: "L1",
        title: "请求项测算",
        contract: "按法定标准逐项测算三档金额，输出可复算底稿",
        skill: "损失测算与和解区间 Skill",
        gate: "薪酬基数与工龄数据未经核验不得进入测算"
      },
      {
        level: "L2",
        title: "胜诉概率与期望值",
        contract: "按证据状态标注争点概率档位，计算加权期望值",
        skill: "损失测算与和解区间 Skill",
        gate: "概率档位与证据评价冲突时退回证据线复核"
      },
      {
        level: "L3",
        title: "和解区间与让步阶梯",
        contract: "输出和解区间、让步阶梯与交换条件设计",
        skill: "损失测算与和解区间 Skill",
        gate: "低于测算底线的方案必须客户书面授权"
      },
      {
        level: "L4",
        title: "策略比较与会诊卡",
        contract: "输出策略比较矩阵与供会诊决策的授权建议表",
        skill: "争议策略比较 Skill",
        gate: "商业影响项未经业务方确认标注 PENDING 并保留"
      }
    ],
    gates: [
      "数据未核验不得测算",
      "概率与证据冲突退回复核",
      "低于底线须书面授权",
      "商业影响未确认标注 PENDING"
    ]
  },

  证据目录与证明目的编排: {
    id: "M-EVD-002",
    version: "v2.9",
    owner: "诉讼支持组",
    applicability:
      "各类争议案件的证据整理与提交准备：登记、映射、目录编排与质证预案；证据材料须先经哈希登记与格式标准化。",
    inputContract: "证据材料（已哈希登记）、要件事实矩阵、程序阶段与提交格式要求",
    outputContract: "证据目录（证明目的 + 页码锚点）、缺口补强计划、质证风险预案",
    subflowTopology: "parallel",
    skillPolicy: "REGISTER → MAP → INDEX → DEFEND",
    stages: [
      {
        level: "L1",
        title: "证据登记与完整性核验",
        contract: "登记形式、来源与哈希，核验完整性与原始载体",
        skill: "证据映射 Skill",
        gate: "来源不明或哈希不一致的材料隔离，不进入目录"
      },
      {
        level: "L2",
        title: "证据—要件事实映射",
        contract: "建立映射矩阵，输出支撑度分布与零支撑要件清单",
        skill: "证据映射 Skill",
        gate: "关键要件零支撑时生成补强计划并升级"
      },
      {
        level: "L3",
        title: "目录编排与证明目的",
        contract: "按争点编排目录，撰写可直接提交的证明目的表述",
        skill: "证据映射 Skill",
        gate: "目录编号、页码与原件核对一致后方可锁定"
      },
      {
        level: "L4",
        title: "质证预案与复核",
        contract: "预判对方质证攻击点，输出应对预案并完成复核",
        skill: "引用与事实核验 Skill",
        gate: "电子数据未标注取证方式不得提交"
      }
    ],
    gates: [
      "来源不明材料隔离",
      "关键要件零支撑须补强升级",
      "目录锁定前须原件核对",
      "电子数据须标注取证方式"
    ]
  }
});

/* ========================================================== DATA MODULES */

Object.assign(MODULE_CATALOG, {
  数据处理活动盘点: {
    id: "M-DATA-001",
    version: "v1.8",
    owner: "许闻 · 数据合规顾问",
    applicability:
      "个人信息合规专项的基础模组：构建数据地图与 ROPA；适用于产品级与公司级盘点，不含纯商业数据资产盘点。",
    inputContract: "产品流程文档、接口与存储清单、隐私政策、业务访谈记录",
    outputContract: "数据地图、处理活动记录（ROPA）、敏感场景清单、材料缺口与访谈问题",
    subflowTopology: "serial",
    skillPolicy: "COLLECT → MODEL → FLAG → HANDOFF",
    stages: [
      {
        level: "L1",
        title: "材料收集与解析",
        contract: "解析产品与技术材料，登记来源与版本",
        skill: "数据地图构建 Skill",
        gate: "核心系统清单缺失时暂停并发起业务访谈"
      },
      {
        level: "L2",
        title: "处理活动建模",
        contract: "输出 ROPA 与数据流向图，逐条可回溯来源",
        skill: "数据地图构建 Skill",
        gate: "UNKNOWN 环节超过 20% 时不得出具整体结论"
      },
      {
        level: "L3",
        title: "敏感场景标注",
        contract: "标注敏感信息、未成年人、自动化决策与大规模处理场景",
        skill: "数据地图构建 Skill",
        gate: "命中敏感场景即通知下游专题线并触发重点核查"
      },
      {
        level: "L4",
        title: "汇总移交",
        contract: "输出盘点报告与缺口清单，移交各专题核查线",
        skill: "整改优先级排序 Skill",
        gate: "盘点结论须业务方确认数据流向后方可定稿"
      }
    ],
    gates: [
      "核心清单缺失暂停访谈",
      "UNKNOWN 超 20% 不出整体结论",
      "敏感场景触发重点核查",
      "定稿须业务方确认流向"
    ]
  },

  隐私政策条款审阅: {
    id: "M-DATA-004",
    version: "v1.6",
    owner: "许闻 · 数据合规顾问",
    applicability:
      "对外隐私政策与产品内告知同意机制的合规审阅；须与 ROPA 联动核对文本与实际处理的一致性。",
    inputContract: "隐私政策文本、授权交互截图 / 流程、ROPA、未成年人场景说明",
    outputContract: "三级评估清单（COMPLIANT / GAP / INVALID-RISK）、文本修改稿、同意机制整改项",
    subflowTopology: "parallel",
    skillPolicy: "BASIS → TEXT → INTERACTION → FIX",
    stages: [
      {
        level: "L1",
        title: "合法基础匹配",
        contract: "为每条处理活动匹配并核验合法基础适格性",
        skill: "合法基础与告知同意评估 Skill",
        gate: "敏感信息未落实单独同意即列 INVALID-RISK 置顶"
      },
      {
        level: "L2",
        title: "告知文本一致性",
        contract: "隐私政策逐条对照实际处理活动，输出偏差清单",
        skill: "合法基础与告知同意评估 Skill",
        gate: "文本与实际处理不一致视为告知瑕疵，列入必改项"
      },
      {
        level: "L3",
        title: "同意交互审查",
        contract: "审查授权交互有效性（默认勾选、捆绑、拒绝路径、撤回）",
        skill: "合法基础与告知同意评估 Skill",
        gate: "存在捆绑授权或无拒绝路径时列 INVALID-RISK"
      },
      {
        level: "L4",
        title: "修改稿与复核",
        contract: "输出可上线的文本修改稿与交互整改项，完成引用复核",
        skill: "引用与事实核验 Skill",
        gate: "修改稿须法务与产品双确认后发布"
      }
    ],
    gates: [
      "敏感信息无单独同意置顶",
      "文本与实际不一致列必改",
      "捆绑授权列 INVALID-RISK",
      "修改稿须双确认发布"
    ]
  },

  数据跨境合规模组: {
    id: "M-DATA-007",
    version: "v1.5",
    owner: "王昕 · 科技业务合伙人",
    applicability:
      "存在境外接收方、境外部署或跨境远程访问场景时的出境合规路径评估与落地准备；规则口径更新频繁，结论须标注依据日期。",
    inputContract: "跨境数据流清单、数据量级统计、主体身份（CIIO 判定材料）、境外接收方信息",
    outputContract: "出境场景清单、路径建议（评估 / 标准合同 / 认证）、PIA 与材料准备清单、时间表",
    subflowTopology: "mixed",
    skillPolicy: "IDENTIFY → CLASSIFY → PATH → PREPARE",
    stages: [
      {
        level: "L1",
        title: "出境场景识别",
        contract: "筛出全部出境场景（含远程访问），登记接收方与用途",
        skill: "跨境传输路径评估 Skill",
        gate: "远程访问场景遗漏核查未完成不得出结论"
      },
      {
        level: "L2",
        title: "强制路径判定",
        contract: "按量级、敏感度与主体身份判定安全评估触发条件",
        skill: "跨境传输路径评估 Skill",
        gate: "触发强制评估的场景立即冻结新增出境并升级"
      },
      {
        level: "L3",
        title: "路径比较与选择",
        contract: "比较可用路径成本周期，输出各场景路径建议",
        skill: "跨境传输路径评估 Skill",
        gate: "路径选择影响业务连续性时须业务方参与决策"
      },
      {
        level: "L4",
        title: "落地准备与移交",
        contract: "输出 PIA 计划、协议条款要求与申报材料清单",
        skill: "整改优先级排序 Skill",
        gate: "结论依据口径超过 6 个月未复核时标注待更新"
      }
    ],
    gates: [
      "远程访问核查未完不出结论",
      "触发强制评估冻结新增出境",
      "路径影响业务须业务方参与",
      "口径超 6 个月标注待更新"
    ]
  },

  安全事件处置预案: {
    id: "M-DATA-009",
    version: "v1.4",
    owner: "陈涛 · 监管争议合伙人",
    applicability:
      "安全义务差距核查与事件应急能力评估；覆盖制度、技术措施执行证据与历史事件复盘，不替代技术渗透测试。",
    inputContract: "安全管理制度、技术措施说明与执行证据、历史事件记录、审计报告",
    outputContract: "义务差距清单（按暴露排序）、事件复盘报告、预案修订建议、整改动作清单",
    subflowTopology: "serial",
    skillPolicy: "BASELINE → SCAN → REVIEW → ACTION",
    stages: [
      {
        level: "L1",
        title: "义务基线构建",
        contract: "按业务形态构建适用的法定安全义务清单",
        skill: "安全义务差距扫描 Skill",
        gate: "基线须覆盖分级分类与留存期限要求，缺项即补"
      },
      {
        level: "L2",
        title: "制度与执行差距扫描",
        contract: "制度「有没有」与执行「做没做」分开评分，输出差距清单",
        skill: "安全义务差距扫描 Skill",
        gate: "高暴露差距（无加密、无日志）立即单独通报"
      },
      {
        level: "L3",
        title: "历史事件复盘",
        contract: "对照预案复盘响应时限与报告义务，输出复盘报告",
        skill: "安全义务差距扫描 Skill",
        gate: "发现未履行的法定报告义务时评估补报与升级"
      },
      {
        level: "L4",
        title: "预案修订与整改衔接",
        contract: "输出预案修订稿要点与整改动作，移交路线图汇总",
        skill: "整改优先级排序 Skill",
        gate: "预案修订须完成一次桌面演练验证后关闭"
      }
    ],
    gates: ["基线缺项即补", "高暴露差距单独通报", "未履行报告义务评估补报", "预案修订须演练验证"]
  }
});

finalizeModuleCatalog();
