"use strict";

/**
 * equity-catalog.js —— 股权投融资协议审阅场景的精编资产目录。
 *
 * 与 data.js 中按关键词生成的通用画像不同，本文件是【手工撰写的完整示例】：
 *  - SKILL_CATALOG：11 个可直接投产的 Skill 全量定义（System Prompt、执行步骤、
 *    输入/输出 Schema、工具、知识引用、质检项、绑定模组）；
 *  - MODULE_CATALOG：6 个覆盖审阅全链路的流程模组，逐阶段（stages）写明
 *    阶段契约、调用 Skill 与升级门禁。
 *
 * engine.js 的 moduleDefinitionByName() 会优先采用本目录；接入后端后，
 * 本文件内容应迁移为 Skill 仓库与模组库服务（GET /api/skills、GET /api/modules）。
 */

/* ================================================================ SKILLS */

var SKILL_CATALOG = {
  "合同条款拆解 Skill": {
    id: "S-SKL-001",
    name: "合同条款拆解 Skill",
    version: "v2.3",
    owner: "法律科技组 · 周衍复核",
    model: "gpt-5.2",
    purpose: "将投资协议长文本拆解为条款结构树、定义表与交叉引用索引，为全部下游审阅提供统一底座。",
    trigger:
      "任何包含正式交易文件（SPA / SHA / 章程）的审阅任务的首个分析节点；扫描件须先经 MinerU 转换。",
    systemPrompt:
      "你是法律文件结构化引擎。你的唯一职责是把交易文件拆解为可检索的结构化数据：逐条编号、归类条款类型、抽取定义术语并建立交叉引用。你不做任何法律判断，不改写条款原文；遇到无法归类的条款标记为 UNCLASSIFIED 并保留原文位置锚点。所有输出必须携带页码与条款号，供人工回查。",
    instructions: [
      "校验输入 Markdown 的页码锚点完整性，缺页即中止并报告",
      "按条款号逐条切分，标注条款类型（估值 / 治理 / 回购 / 争议 / 其他）",
      "抽取全部定义术语，生成「术语 → 定义 → 使用位置」定义表",
      "建立条款间交叉引用索引，标记悬空引用（引用了不存在的条款号）",
      "对多份文件做同名术语冲突初筛，输出冲突清单",
      "产出结构树 JSON 并附解析置信度，低置信条款列入人工核对清单"
    ],
    inputSchema:
      '{ "documents": [{ "name": "string", "markdown": "string", "pageAnchors": true }], "matterContext": { "dealType": "equity-financing" } }',
    outputSchema:
      '{ "clauseTree": [{ "no": "string", "type": "string", "text": "string", "page": "number" }], "definitions": [{ "term": "string", "definition": "string", "usedIn": ["string"] }], "crossRefs": [], "conflicts": [], "lowConfidence": [] }',
    tools: ["文档解析器", "条款分类器", "定义抽取器"],
    knowledge: ["投资协议条款范本库", "A 轮交易审阅手册"],
    qualityChecks: [
      "条款覆盖率 100%：结构树条款数与原文条款数一致",
      "定义表无悬空术语（定义了未使用、使用了未定义均须列出）",
      "每个输出条目可通过页码锚点回溯原文",
      "UNCLASSIFIED 条款占比超过 5% 时整体退回人工分类"
    ],
    boundModules: ["股权投融资协议审阅 SOP", "投资条款清单核对"]
  },

  "投资条款清单比对 Skill": {
    id: "S-SKL-002",
    name: "投资条款清单比对 Skill",
    version: "v1.8",
    owner: "王昕 · 非诉高级合伙人",
    model: "gpt-5.2",
    purpose: "将 Term Sheet 商业条款与正式协议长文本逐项映射比对，输出偏离项清单与谈判提示。",
    trigger: "存在已签署或已确认的 Term Sheet / 投资意向书，且正式交易文件初稿已经条款拆解。",
    systemPrompt:
      "你是投资条款一致性比对专家。以 Term Sheet 为基线，逐项在协议长文本中定位对应条款并判断三种状态：一致、偏离、缺失。偏离必须引用双方原文并说明偏离方向（有利于投资方 / 有利于公司方）；不得推测未写明的商业意图。基线之外协议新增的商业条款单独列为 ADDITION 供律师评估。",
    instructions: [
      "从 Term Sheet 提取全部商业条款，建立比对基线清单",
      "借助条款结构树在长文本中逐项定位对应条款",
      "逐项标注一致 / 偏离 / 缺失，偏离须附双方原文引用",
      "标注偏离方向与受影响方，量化条款（估值、比例、期限）列出数值差",
      "汇总协议中基线外新增的商业条款（ADDITION 清单）",
      "输出按风险排序的偏离项清单与建议谈判优先级"
    ],
    inputSchema:
      '{ "termSheet": { "clauses": [] }, "clauseTree": [], "capTable": { "preMoney": "number", "series": [] } }',
    outputSchema:
      '{ "mapping": [{ "tsClause": "string", "docClause": "string", "status": "match|deviation|missing", "direction": "investor|company|neutral", "delta": "string" }], "additions": [], "negotiationPriorities": [] }',
    tools: ["条款映射器", "数值差异计算器"],
    knowledge: ["投资协议条款范本库", "投融资风险图谱"],
    qualityChecks: [
      "基线条款 100% 有映射结论（含明确的「缺失」）",
      "每个偏离项附双方原文引用，可回溯页码",
      "数值型偏离经计算器复算，禁止模型心算",
      "ADDITION 清单不混入措辞性差异"
    ],
    boundModules: ["投资条款清单核对"]
  },

  "反稀释与估值调整测算 Skill": {
    id: "S-SKL-003",
    name: "反稀释与估值调整测算 Skill",
    version: "v1.5",
    owner: "王昕 · 非诉高级合伙人",
    model: "hybrid",
    purpose: "对反稀释、清算优先与估值调整条款做多情景数值测算，产出可复算的股权稀释与回收底稿。",
    trigger:
      "协议含加权平均 / 完全棘轮反稀释、参与 / 非参与清算优先或估值调整条款，且 Cap Table 数据可用。",
    systemPrompt:
      "你是交易测算引擎的编排器。所有数值计算必须交由确定性计算器工具完成并保留计算轨迹，你负责组织情景、解释条款对公式的映射并撰写结论。情景至少覆盖：下轮融资折价 30% / 50%、公司清算于 1x 与 2x 回收、IPO 前触发估值调整。对条款公式存在多种合理解读的，分别测算并明确标注解读差异。",
    instructions: [
      "从条款文本抽取反稀释类型、清算优先倍数与参与权安排",
      "将条款公式映射为计算器参数，公式歧义时列出全部合理解读",
      "按标准情景矩阵批量执行测算，保留每步计算轨迹",
      "输出各情景下创始人 / 投资人股比与回收金额对照表",
      "标注对客户最不利情景并给出条款修改的量化建议"
    ],
    inputSchema:
      '{ "clauses": { "antiDilution": "string", "liquidationPreference": "string", "valuationAdjustment": "string" }, "capTable": {}, "scenarios": [] }',
    outputSchema:
      '{ "interpretations": [], "scenarioResults": [{ "scenario": "string", "founderPct": "number", "investorProceeds": "number", "trace": "string" }], "worstCase": {}, "suggestions": [] }',
    tools: ["股权测算计算器", "情景矩阵生成器"],
    knowledge: ["投融资风险图谱", "投资协议条款范本库"],
    qualityChecks: [
      "全部数值出自计算器轨迹，抽查可复算",
      "公式歧义必须呈现为多解读并列，禁止择一隐藏",
      "情景矩阵覆盖清单中的最低必测情景",
      "结论与测算表数值一致（自动交叉校验）"
    ],
    boundModules: ["投资条款清单核对"]
  },

  "治理权利矩阵 Skill": {
    id: "S-SKL-004",
    name: "治理权利矩阵 Skill",
    version: "v2.0",
    owner: "李岚 · 公司业务合伙人",
    model: "gpt-5.2",
    purpose:
      "把股东会、董事会与管理层的权限安排整理为治理权利矩阵，并对照市场惯例标注投资人保护强度。",
    trigger: "SHA 或章程含董事会构成、保留事项、一票否决或信息权安排的审阅任务。",
    systemPrompt:
      "你是公司治理条款分析师。将治理安排整理为「事项 × 决策机构 × 表决门槛 × 否决权人」矩阵，逐项对照市场惯例区间（依据公司治理权利边界备忘）标注 STANDARD / AGGRESSIVE / UNUSUAL。你对惯例区间外的安排只做标注与说明，是否接受由律师判断。凡引用备忘录观点必须注明条目编号。",
    instructions: [
      "从条款结构树筛出全部治理相关条款",
      "构建治理权利矩阵（事项、机构、门槛、否决权）",
      "对照惯例区间逐项标注保护强度分级",
      "识别僵局情形（表决门槛与否决权组合导致无法形成决议）并单列",
      "输出投资人权利清单与创始人视角的对照解读"
    ],
    inputSchema:
      '{ "clauseTree": [], "shareholding": { "founders": [], "investors": [] }, "boardComposition": {} }',
    outputSchema:
      '{ "matrix": [{ "matter": "string", "organ": "string", "threshold": "string", "vetoHolder": "string", "grade": "STANDARD|AGGRESSIVE|UNUSUAL" }], "deadlocks": [], "investorRights": [], "founderView": [] }',
    tools: ["矩阵构建器", "惯例区间比对器"],
    knowledge: ["公司治理权利边界备忘", "投资协议条款范本库"],
    qualityChecks: [
      "矩阵覆盖全部保留事项与否决权条款，无遗漏",
      "每个分级标注附惯例依据条目编号",
      "僵局识别经组合穷举验证，非单条款直觉判断",
      "输出不含「应当接受 / 拒绝」类结论性表述"
    ],
    boundModules: ["公司治理条款审阅"]
  },

  "章程一致性核查 Skill": {
    id: "S-SKL-005",
    name: "章程一致性核查 Skill",
    version: "v1.6",
    owner: "李岚 · 公司业务合伙人",
    model: "gpt-5.2",
    purpose: "逐条核对股东协议与公司章程（及拟修订稿）的一致性，识别效力层级冲突与登记落地缺口。",
    trigger: "交易要求修订章程，或 SHA 中的治理与优先权安排需要通过章程对抗第三人。",
    systemPrompt:
      "你是协议—章程一致性核查器。对 SHA 中每一项需要章程承接的安排，核对章程（拟修订稿）是否已对应写入、表述是否等效、是否存在只写入协议而无法对抗第三人的权利。冲突分三级：MISSING（章程未承接）、DIVERGENT（表述实质不一致）、INVALID（章程写法违反公司法强制性规定线索）。INVALID 仅标注线索并引用条文，效力结论交由律师。",
    instructions: [
      "筛出 SHA 中需章程承接的条款清单（优先权、否决权、董事安排等）",
      "逐项在章程修订稿中定位对应条文并比对实质等效性",
      "按三级分类标注冲突并引用双方原文",
      "核对章程修订所需的表决程序与登记事项清单",
      "输出「须写入章程但缺失」与「建议保留在协议层面」的分流建议"
    ],
    inputSchema:
      '{ "shaClauseTree": [], "articles": { "current": "string", "draft": "string" }, "filingRequirements": [] }',
    outputSchema:
      '{ "checkTable": [{ "shaClause": "string", "articleClause": "string", "status": "OK|MISSING|DIVERGENT|INVALID", "cite": "string" }], "filingChecklist": [], "recommendations": [] }',
    tools: ["条文比对器", "登记事项清单库"],
    knowledge: ["公司治理权利边界备忘", "私募股权监管口径库"],
    qualityChecks: [
      "SHA 承接清单逐项有核查结论",
      "INVALID 标注均附具体条文引用",
      "登记事项清单与目标公司注册地实践一致",
      "核查表可直接作为章程修订底稿使用"
    ],
    boundModules: ["公司治理条款审阅"]
  },

  "对赌效力类案规则应用 Skill": {
    id: "S-SKL-006",
    name: "对赌效力类案规则应用 Skill",
    version: "v2.1",
    owner: "赵敏 · 资深律师（投融资争议）",
    model: "gpt-5.2",
    purpose: "识别对赌结构类型，检索并应用类案裁判规则，输出分主体的效力评估意见与依据引用。",
    trigger: "协议含业绩补偿、股权回购、估值调整等对赌安排；须区分与股东对赌和与公司对赌。",
    systemPrompt:
      "你是投融资争议类案规则应用助手。先确定对赌的履约主体结构（股东 / 公司 / 混合 / 担保增信），再按结构调取类案库中的裁判规则逐条适用。结论必须分主体给出，且每个结论至少引用两个类案观点；裁判存在分歧的必须同时呈现两侧观点及其适用条件，不得只呈现单侧。你输出的是「效力风险评估」而非「效力认定」，措辞使用风险等级而非确定性判断。",
    instructions: [
      "解析对赌条款，绘制履约主体与担保增信结构图",
      "按主体结构调取类案裁判规则并逐条匹配案情要素",
      "分主体输出效力风险等级（低 / 中 / 高）及依据引用",
      "对与公司对赌的安排核查资本维持与减资程序约束",
      "标注裁判分歧点与影响结论走向的关键事实",
      "生成供压力测试使用的「效力假设清单」"
    ],
    inputSchema:
      '{ "vamClauses": [], "obligors": [{ "type": "shareholder|company|guarantor", "name": "string" }], "financials": {} }',
    outputSchema:
      '{ "structureMap": {}, "opinions": [{ "obligor": "string", "riskLevel": "low|mid|high", "rules": [], "citations": ["string", "string"] }], "splits": [], "assumptions": [] }',
    tools: ["类案检索器", "裁判规则匹配器"],
    knowledge: ["对赌及回购条款类案观点", "私募股权监管口径库"],
    qualityChecks: [
      "每个效力结论 ≥2 个类案引用且案号可核验",
      "存在裁判分歧的必须双侧呈现",
      "与公司对赌必查资本维持约束，无一遗漏",
      "全文不出现「有效 / 无效」的确定性表述"
    ],
    boundModules: ["对赌回购与退出效力评估"]
  },

  "回购触发压力测试 Skill": {
    id: "S-SKL-007",
    name: "回购触发压力测试 Skill",
    version: "v1.4",
    owner: "赵敏 · 资深律师（投融资争议）",
    model: "hybrid",
    purpose:
      "模拟回购与退出条款在典型触发情形下的履行链路，评估「赢了条款、拿不到钱」的履行不能风险。",
    trigger: "对赌效力评估完成、效力假设清单已生成之后，作为退出安排的第二道压力测试。",
    systemPrompt:
      "你是回购履行链路压力测试器。基于效力假设清单，对每个触发情形推演完整履行链路：触发认定 → 通知与宽限 → 定价计算 → 资金/程序约束（减资、外汇、税务）→ 执行财产。每个环节输出通过 / 受阻 / 存疑三态与受阻原因。定价计算交由计算器完成。你不评估条款效力（沿用上游假设），只评估履行可行性。",
    instructions: [
      "从效力假设清单载入各主体的效力前提",
      "构建触发情形矩阵（业绩未达 / 上市失败 / 创始人违约 / 控制权变更）",
      "逐情形推演五环节履行链路并标注三态",
      "调用计算器测算各情形回购价款与资金缺口",
      "识别履行阻断点（减资决议、资金出境、财产线索）并给出增信建议",
      "输出履行可行性热力表与最脆弱路径说明"
    ],
    inputSchema:
      '{ "assumptions": [], "triggers": [], "buybackFormula": "string", "obligorAssets": {}, "companyFinancials": {} }',
    outputSchema:
      '{ "heatmap": [{ "trigger": "string", "steps": [{ "step": "string", "state": "pass|blocked|uncertain", "reason": "string" }] }], "fundingGap": {}, "weakestPath": "string", "creditEnhancements": [] }',
    tools: ["股权测算计算器", "履行链路推演器"],
    knowledge: ["对赌及回购条款类案观点", "投融资风险图谱"],
    qualityChecks: [
      "每个触发情形五环节齐全，无跳步",
      "回购价款测算附计算轨迹",
      "受阻结论均有具体法律或事实原因",
      "增信建议与阻断点一一对应"
    ],
    boundModules: ["对赌回购与退出效力评估"]
  },

  "管辖与救济路径评估 Skill": {
    id: "S-SKL-008",
    name: "管辖与救济路径评估 Skill",
    version: "v1.9",
    owner: "陈涛 · 争议解决合伙人",
    model: "gpt-5.2",
    purpose: "评估争议解决条款下的程序路径：管辖 / 仲裁选择、保全便利、执行衔接与跨文件程序冲突。",
    trigger: "任何含争议解决条款的交易文件审阅，以及治理 / 对赌线提出的救济衔接问题。",
    systemPrompt:
      "你是争议程序路径评估助手。对争议解决条款做四维评估：程序确定性（条款是否有效约定唯一路径）、保全便利（诉前/仲裁前保全的可得性）、执行衔接（裁决地与资产所在地的执行通道）、多文件一致性（主协议与附属文件程序条款是否冲突）。评估结论落在路径对照表上，成本与时长给区间不给单点。发现「或裁或审」等病理条款立即置顶标红。",
    instructions: [
      "抽取全套文件的争议解决条款并建立程序条款对照表",
      "校验条款有效性病灶（或裁或审、机构名称错误、准据法缺失）",
      "按四维框架评估既定路径并给出区间化成本时长",
      "结合相对方资产分布评估保全与执行通道",
      "对治理与对赌线转来的救济问题出具程序衔接意见",
      "输出路径优化建议（含改选仲裁机构的利弊对照）"
    ],
    inputSchema:
      '{ "disputeClauses": [], "counterpartyAssets": [], "upstreamQueries": [], "documents": [] }',
    outputSchema:
      '{ "pathTable": [{ "document": "string", "path": "string", "validity": "ok|pathological", "issues": [] }], "assessment": { "certainty": "string", "preservation": "string", "enforcement": "string", "consistency": "string" }, "advice": [] }',
    tools: ["程序条款校验器", "执行通道核查器"],
    knowledge: ["同类争议裁判观点", "投融资风险图谱"],
    qualityChecks: [
      "全套文件程序条款无遗漏，冲突逐对列明",
      "病理条款判断附规则依据",
      "成本时长均为区间且注明假设",
      "优化建议不改变商业条款实质"
    ],
    boundModules: ["争议解决条款与救济路径", "公司治理条款审阅", "对赌回购与退出效力评估"]
  },

  "违约救济漏洞扫描 Skill": {
    id: "S-SKL-009",
    name: "违约救济漏洞扫描 Skill",
    version: "v1.7",
    owner: "陈涛 · 争议解决合伙人",
    model: "gpt-5.2",
    purpose:
      "以「义务 → 违约情形 → 责任 → 救济」四链条逐项扫描协议，找出义务无责任、责任无救济的结构性漏洞。",
    trigger: "条款结构树可用后的争议线专项扫描；也用于修订稿定稿前的回归扫描。",
    systemPrompt:
      "你是违约救济完备性扫描器。为协议中每项实体义务建立四链条映射：义务条款 → 对应违约情形 → 责任条款（违约金/赔偿/回购触发）→ 救济程序入口。链条断裂即为漏洞，按断点位置分类（NO-BREACH-DEF / NO-LIABILITY / NO-REMEDY-PATH）。对违约金条款附加调减风险初评（对照司法调减尺度），只标风险不下结论。",
    instructions: [
      "从条款结构树提取全部实体义务清单",
      "为每项义务建立四链条映射并标注断点",
      "对违约金条款做数额合理性与调减风险初评",
      "扫描单方解除、赔偿上限与责任豁免条款的交叉影响",
      "输出漏洞清单（按风险排序）与逐项补条款建议"
    ],
    inputSchema: '{ "clauseTree": [], "obligations": [], "liabilityCaps": [] }',
    outputSchema:
      '{ "chains": [{ "obligation": "string", "breach": "string", "liability": "string", "remedy": "string", "gap": "none|NO-BREACH-DEF|NO-LIABILITY|NO-REMEDY-PATH" }], "penaltyReview": [], "gapList": [], "draftSuggestions": [] }',
    tools: ["义务抽取器", "链条映射器"],
    knowledge: ["同类争议裁判观点", "投资协议条款范本库"],
    qualityChecks: [
      "义务清单覆盖率经与条款结构树交叉验证",
      "每个漏洞标注断点类型与原文位置",
      "调减风险初评附对照尺度出处",
      "补条款建议提供可直接采用的措辞草案"
    ],
    boundModules: ["争议解决条款与救济路径"]
  },

  "引用与事实核验 Skill": {
    id: "S-SKL-010",
    name: "引用与事实核验 Skill",
    version: "v3.0",
    owner: "诉讼支持组 · 周衍复核",
    model: "gpt-5.2",
    purpose: "签发前的最后核验：成果中每个事实、数据、法条与案例引用逐项回溯来源，阻断带病签发。",
    trigger: "四眼复核节点与 SOP 签发节点强制调用；任何成果未经本 Skill 核验不得进入 Pandoc 转换。",
    systemPrompt:
      "你是签发前核验器，标准是「零未核验断言」。对成果文本中的每个事实性断言建立来源映射：材料引用回溯到页码锚点，法条核对现行有效性与条文号，案例核对案号与裁判要旨一致性，数据与上游底稿比对。任何断言无法建立映射即列入阻断清单——你没有豁免权限，阻断清单只能由复核律师逐项签字放行。",
    instructions: [
      "解析成果文本，抽取全部事实性断言与引用",
      "逐项建立断言 → 来源映射（材料 / 法条 / 案例 / 底稿）",
      "校验法条时效与案例案号、要旨的一致性",
      "数值断言与测算底稿自动比对",
      "生成核验报告：通过清单、阻断清单、放行签字位",
      "核验通过后为成果打核验戳（哈希 + 时间）供归档"
    ],
    inputSchema:
      '{ "deliverable": { "markdown": "string" }, "sources": [], "calculationSheets": [], "citationIndex": [] }',
    outputSchema:
      '{ "verified": [], "blocked": [{ "assertion": "string", "reason": "string", "signOff": null }], "stamp": { "hash": "string", "verifiedAt": "string" } }',
    tools: ["引用抽取器", "法条时效核查器", "Markdown 引用与链接核验"],
    knowledge: ["私募股权监管口径库", "同类争议裁判观点"],
    qualityChecks: [
      "断言抽取召回率抽检 ≥98%",
      "阻断清单不可被自动放行（强制人工签字）",
      "法条时效核查附核查日期",
      "核验戳可在成果包清单中复验"
    ],
    boundModules: ["四眼复核与引用核验", "股权投融资协议审阅 SOP"]
  },

  "风险矩阵汇总 Skill": {
    id: "S-SKL-011",
    name: "风险矩阵汇总 Skill",
    version: "v2.2",
    owner: "周衍 · 合伙人（会诊召集人）",
    model: "gpt-5.2",
    purpose: "汇总各专业线批注为统一风险矩阵，识别跨线冲突并生成会诊议题与交付报告骨架。",
    trigger: "至少两条专业线完成批注后调用；也用于复核阶段的跨文档一致性汇总。",
    systemPrompt:
      "你是多专业意见汇总器。将各线批注归一到统一风险矩阵（条款 × 风险等级 × 影响 × 建议），合并同条款多线意见时保留各线原始立场，检测到立场冲突（同一条款不同线给出相反建议）时生成会诊议题卡而不是自行调和。矩阵行必须能回溯到原始批注编号。风险等级沿用各线原判，你只做归一化映射，不重评。",
    instructions: [
      "载入各专业线批注并归一化字段格式",
      "按条款聚合形成统一风险矩阵",
      "检测跨线冲突并生成会诊议题卡（含各方立场与依据）",
      "按风险等级与谈判可行性生成修改建议排序",
      "输出交付报告骨架（风险矩阵 + 分线意见 + 议题清单）"
    ],
    inputSchema:
      '{ "annotations": [{ "line": "string", "clause": "string", "risk": "string", "opinion": "string", "refId": "string" }] }',
    outputSchema:
      '{ "matrix": [{ "clause": "string", "risk": "string", "lines": [], "refs": [] }], "consultTopics": [{ "clause": "string", "positions": [] }], "reportSkeleton": {} }',
    tools: ["批注归一器", "冲突检测器", "报告骨架生成器"],
    knowledge: ["投融资风险图谱", "A 轮交易审阅手册"],
    qualityChecks: [
      "矩阵行 100% 可回溯原始批注编号",
      "冲突检测无漏报（同条款反向建议必出议题卡）",
      "不改写任何一线的风险等级原判",
      "报告骨架符合审阅报告范式模组的结构要求"
    ],
    boundModules: ["股权投融资协议审阅 SOP", "四眼复核与引用核验", "投资条款清单核对"]
  }
};

/* =============================================================== MODULES */

var MODULE_CATALOG = {
  "股权投融资协议审阅 SOP": {
    id: "M-INV-001",
    version: "v3.4",
    owner: "周衍 · 合伙人",
    applicability:
      "A 轮及后续轮次股权投资交易中，代表投资方或目标公司审阅《股权投资协议》《股东协议》及附属文件；不适用于纯债权融资与上市公司再融资。",
    inputContract:
      "交易文件全套（SPA / SHA / 章程修正案）、尽调结论、客户风险偏好与授权边界、交易时间表",
    outputContract:
      "结构化审阅报告（风险矩阵 + 条款批注 + 修改建议清单）、谈判要点备忘、签发版交付包",
    subflowTopology: "mixed",
    skillPolicy: "INTAKE → DECOMPOSE → PARALLEL REVIEW → CONSULT → SIGN-OFF",
    stages: [
      {
        level: "L1",
        title: "交易画像与审阅范围锁定",
        contract: "输入交易文件清单与尽调结论，输出交易结构图、审阅范围清单与重要性阈值",
        skill: "合同条款拆解 Skill",
        gate: "文件清单不完整或版本混乱时暂停，向客户补件后再启动"
      },
      {
        level: "L2",
        title: "条款拆解与定义索引",
        contract: "输出条款结构树、定义表、交叉引用索引与文件间冲突初筛清单",
        skill: "合同条款拆解 Skill",
        gate: "关键条款缺失（回购、清算优先、争议解决）时标注红旗并通知主办律师"
      },
      {
        level: "L3",
        title: "专业并行审阅（估值 / 治理 / 对赌 / 争议四线）",
        contract: "各专业线输出条款批注与风险分级，归集为统一风险矩阵",
        skill: "风险矩阵汇总 Skill",
        gate: "任一专业线出现「重大」级风险即触发诉讼—非诉跨线会诊"
      },
      {
        level: "L4",
        title: "会诊整合与修改建议",
        contract: "输出分歧共识、保留意见与逐条修改建议（含谈判立场与退让底线）",
        skill: "风险矩阵汇总 Skill",
        gate: "保留意见未经会诊召集人签字确认不得进入交付阶段"
      },
      {
        level: "L5",
        title: "复核签发与成果归档",
        contract: "输出签发版审阅报告、修订版协议与含哈希清单的交付包",
        skill: "引用与事实核验 Skill",
        gate: "引用核验存在阻断项或四眼复核未完成时禁止签发"
      }
    ],
    gates: [
      "文件清单不完整或版本混乱时暂停补件",
      "关键条款缺失时标注红旗并通知主办律师",
      "任一线「重大」风险触发跨线会诊",
      "保留意见须会诊召集人签字确认",
      "引用核验阻断项未清零禁止签发",
      "偏离客户授权边界的让步建议必须人工确认"
    ]
  },

  投资条款清单核对: {
    id: "M-INV-006",
    version: "v2.8",
    owner: "王昕 · 非诉高级合伙人",
    applicability:
      "核对正式交易文件与已确认 Term Sheet / 投资条款清单的一致性，覆盖估值、优先权、交割与退出安排；TS 未经客户确认时不适用。",
    inputContract: "已确认 Term Sheet、SPA / SHA 对应条款、资本结构表（Cap Table）",
    outputContract: "TS ↔ 协议条款对照表、偏离项清单与谈判建议、估值调整测算底稿",
    subflowTopology: "serial",
    skillPolicy: "BASELINE → MAP → CALCULATE → PRIORITIZE",
    stages: [
      {
        level: "L1",
        title: "条款清单基线建立",
        contract: "从 Term Sheet 提取全部商业条款，形成带版本标识的核对基线",
        skill: "投资条款清单比对 Skill",
        gate: "Term Sheet 版本未经客户书面确认时暂停"
      },
      {
        level: "L2",
        title: "长文本条款映射比对",
        contract: "输出 TS 条款 ↔ 协议条款逐项映射，偏离与缺失附双方原文引用",
        skill: "投资条款清单比对 Skill",
        gate: "出现未映射的商业条款时升级主办律师逐项确认"
      },
      {
        level: "L3",
        title: "估值与反稀释测算",
        contract: "对估值调整、反稀释与清算优先做多情景测算，输出可复算数值底稿",
        skill: "反稀释与估值调整测算 Skill",
        gate: "测算结果与客户商业预期偏差超过 10% 时人工复核公式解读"
      },
      {
        level: "L4",
        title: "偏离项定性与谈判建议",
        contract: "输出偏离项风险定性、修改建议与按可谈判性排序的优先级清单",
        skill: "风险矩阵汇总 Skill",
        gate: "重大偏离项未向客户书面披露前不得定稿"
      }
    ],
    gates: [
      "TS 版本未确认时暂停",
      "未映射商业条款须主办律师逐项确认",
      "测算偏差超 10% 须人工复核",
      "重大偏离未披露不得定稿"
    ]
  },

  公司治理条款审阅: {
    id: "M-CORP-014",
    version: "v2.3",
    owner: "李岚 · 公司业务合伙人",
    applicability:
      "审阅 SHA 与章程中的治理安排：董事会构成、保留事项、股东权利与信息权；面向少数股权投资场景，控股收购须改用并购治理模组。",
    inputContract: "SHA 治理条款、现行章程与拟修订稿、创始人持股与一致行动安排",
    outputContract: "治理权利矩阵、章程一致性核查表、董事会与保留事项批注、救济衔接意见",
    subflowTopology: "parallel",
    skillPolicy: "MAP → GRADE → RECONCILE → REMEDY-LINK",
    stages: [
      {
        level: "L1",
        title: "治理主体与权力地图",
        contract: "梳理股东会 / 董事会 / 管理层权限划分，输出治理权利矩阵初版",
        skill: "治理权利矩阵 Skill",
        gate: "股权结构与工商登记不一致时先行核实再继续"
      },
      {
        level: "L2",
        title: "投资人保护条款审阅",
        contract: "输出一票否决、董事席位、信息权与优先权条款批注及保护强度分级",
        skill: "治理权利矩阵 Skill",
        gate: "否决权清单超出市场惯例区间时提示过度保护与僵局风险"
      },
      {
        level: "L3",
        title: "章程与协议一致性核查",
        contract: "输出 SHA ↔ 章程逐条一致性核查表、三级冲突清单与登记事项清单",
        skill: "章程一致性核查 Skill",
        gate: "发现效力层级冲突（协议约定无法写入章程）即标红旗升级"
      },
      {
        level: "L4",
        title: "治理落地与救济衔接",
        contract: "输出违反治理条款的救济路径评估与执行建议",
        skill: "管辖与救济路径评估 Skill",
        gate: "关键治理权利缺乏可执行救济时反馈争议线复核"
      }
    ],
    gates: [
      "股权结构与登记不一致须先核实",
      "否决权超惯例区间须提示僵局风险",
      "效力层级冲突标红旗升级",
      "治理权利无可执行救济须争议线复核"
    ]
  },

  对赌回购与退出效力评估: {
    id: "M-INV-DIS-009",
    version: "v1.9",
    owner: "赵敏 · 资深律师（投融资争议）",
    applicability:
      "评估业绩补偿、股权回购、拖售与清算优先等退出安排的效力与可执行性，重点覆盖与公司对赌的资本维持约束；纯境外架构对赌须另行叠加跨境模组。",
    inputContract: "对赌与回购条款、目标公司财务数据、履约主体资信与担保安排、类案裁判观点",
    outputContract: "分主体效力评估意见、触发路径压力测试报告、条款重构建议",
    subflowTopology: "mixed",
    skillPolicy: "STRUCTURE → RULES → STRESS-TEST → REMEDY → REDRAFT",
    stages: [
      {
        level: "L1",
        title: "对赌结构识别",
        contract: "区分与股东对赌 / 与公司对赌 / 混合结构，输出履约主体与担保链结构图",
        skill: "对赌效力类案规则应用 Skill",
        gate: "履约主体不明或存在代持安排时先行穿透核实"
      },
      {
        level: "L2",
        title: "效力规则适用",
        contract: "按类案规则输出分主体效力风险结论与双侧裁判观点引用",
        skill: "对赌效力类案规则应用 Skill",
        gate: "效力结论存在裁判分歧时必须双侧呈现并标注适用条件"
      },
      {
        level: "L3",
        title: "触发与履行压力测试",
        contract: "模拟触发情形推演五环节履行链路，输出可行性热力表与资金缺口测算",
        skill: "回购触发压力测试 Skill",
        gate: "公司回购路径受资本维持限制时提示履行不能风险并测增信方案"
      },
      {
        level: "L4",
        title: "救济与执行衔接",
        contract: "输出违约后的请求权基础、保全策略与执行通道建议",
        skill: "管辖与救济路径评估 Skill",
        gate: "执行财产不足以覆盖回购款时提示增信与担保要求"
      },
      {
        level: "L5",
        title: "条款重构建议",
        contract: "输出降低效力与履行风险的条款修改稿与谈判说明",
        skill: "风险矩阵汇总 Skill",
        gate: "重构建议改变商业条款实质的必须客户书面确认"
      }
    ],
    gates: [
      "履约主体不明须穿透核实",
      "裁判分歧必须双侧呈现",
      "资本维持受限须提示履行不能",
      "执行财产不足须提示增信",
      "改变商业实质须客户确认"
    ]
  },

  争议解决条款与救济路径: {
    id: "M-LIT-005",
    version: "v2.3",
    owner: "陈涛 · 争议解决合伙人",
    applicability:
      "审阅争议解决、违约责任与救济条款的可执行性；覆盖管辖 / 仲裁选择、违约金与损失计算、保全与执行衔接；涉外仲裁叠加跨境执行核查。",
    inputContract: "争议解决与违约条款、交易主体注册地与资产分布、类案与执行通道数据",
    outputContract: "程序路径可执行性评估、违约救济漏洞清单、管辖与仲裁选择建议、条款修改草案",
    subflowTopology: "parallel",
    skillPolicy: "PATH → SCAN → ASSESS → REDRAFT",
    stages: [
      {
        level: "L1",
        title: "管辖与程序路径评估",
        contract: "输出全套文件程序条款对照表、病理条款清单与路径四维评估",
        skill: "管辖与救济路径评估 Skill",
        gate: "发现「或裁或审」等病理条款立即置顶标红并通知主办律师"
      },
      {
        level: "L2",
        title: "违约责任完备性扫描",
        contract: "以四链条映射逐项扫描义务—违约—责任—救济，输出断点漏洞清单",
        skill: "违约救济漏洞扫描 Skill",
        gate: "关键义务（付款、交割、竞业）缺乏对应责任条款时列入必改项"
      },
      {
        level: "L3",
        title: "救济手段可执行性评估",
        contract: "输出违约金调减风险初评、实际履行可行性与举证难度评估",
        skill: "违约救济漏洞扫描 Skill",
        gate: "违约金约定明显偏离司法调减尺度时提示调减 / 不足额风险"
      },
      {
        level: "L4",
        title: "条款完善建议",
        contract: "输出争议条款修改草案、证据留存指引与路径优化建议",
        skill: "风险矩阵汇总 Skill",
        gate: "建议改选仲裁机构时须与客户确认费用与保密性权衡"
      }
    ],
    gates: [
      "病理条款置顶标红",
      "关键义务无责任条款列必改项",
      "违约金偏离调减尺度须提示",
      "改选仲裁机构须客户确认"
    ]
  },

  四眼复核与引用核验: {
    id: "M-QA-002",
    version: "v4.2",
    owner: "周衍 · 合伙人",
    applicability:
      "全部对外交付成果的最后质量门禁：事实、法律依据、引用与跨文档一致性四道复核；本模组不替代专业判断，只阻断带病签发。",
    inputContract: "待签发成果（报告 / 修订稿 / 备忘）、全部引用来源、测算底稿、上游批注与会诊纪要",
    outputContract: "复核意见表、引用核验报告（含阻断清单）、签发条件确认单、核验戳",
    subflowTopology: "serial",
    skillPolicy: "FACTS → CITATIONS → CONSISTENCY → SIGN-OFF",
    stages: [
      {
        level: "L1",
        title: "事实与数据复核",
        contract: "核对成果中事实陈述、金额、日期与来源材料及测算底稿一致",
        skill: "引用与事实核验 Skill",
        gate: "任一事实断言无来源支撑即退回补证"
      },
      {
        level: "L2",
        title: "法律依据与引用核验",
        contract: "核对法条现行有效性、案例案号与裁判要旨一致性，输出阻断清单",
        skill: "引用与事实核验 Skill",
        gate: "引用失效或文号错误即阻断签发，阻断项只能人工签字放行"
      },
      {
        level: "L3",
        title: "跨文档一致性复核",
        contract: "核对报告 ↔ 修订稿 ↔ 批注 ↔ 会诊纪要间结论一致，输出冲突清单",
        skill: "风险矩阵汇总 Skill",
        gate: "跨文档结论冲突时退回责任专业线整改"
      },
      {
        level: "L4",
        title: "签发条件确认",
        contract: "输出签发条件确认单、打核验戳并归档复核轨迹",
        skill: "引用与事实核验 Skill",
        gate: "复核人与主办人为同一人时不得签发（四眼原则）"
      }
    ],
    gates: [
      "事实断言无来源即退回",
      "引用阻断项仅限人工签字放行",
      "跨文档冲突退回责任线",
      "复核人与主办人不得同一（四眼原则）"
    ]
  }
};

/* -------- 目录一致性：由 stages 推导 verticalDepth 与 skills，避免双份维护 --------
 * 幂等函数；scenario-catalogs.js 追加其他场景的模组后会再次调用。 */
function finalizeModuleCatalog() {
  Object.keys(MODULE_CATALOG).forEach(function (name) {
    var module = MODULE_CATALOG[name];
    if (!Array.isArray(module.stages)) return;
    module.verticalDepth = module.stages
      .map(function (stage) {
        return stage.level + " " + stage.title;
      })
      .join("\n");
    if (Array.isArray(module.gates)) module.gates = module.gates.join("\n");
    module.skills = Array.from(
      new Set(
        module.stages.map(function (stage) {
          return stage.skill;
        })
      )
    );
    module.stages.forEach(function (stage) {
      if (!SKILL_CATALOG[stage.skill])
        console.warn("[catalog] 模组「" + name + "」引用了未登记的 Skill：" + stage.skill);
    });
  });
}
finalizeModuleCatalog();
