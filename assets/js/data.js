"use strict";

/**
 * data.js —— 静态种子数据与常量（场景、节点、边、默认规则与默认设置）。
 * 接入后端后，本文件内容应由服务端接口提供。
 */

var W = 196,
  H = 84;

var NODES = [
  {
    id: "n1",
    code: "N-01",
    label: "任务拆解与目标提取",
    cat: "auto",
    x: 40,
    y: 134,
    status: "done",
    exec: "元流程引擎 · 语义解析",
    input: "自然语言任务描述",
    output: "结构化任务树 · 目标清单 · 交付物定义",
    res: ["模组「任务意图识别 v3」"]
  },
  {
    id: "n2",
    code: "N-02",
    label: "风险等级研判",
    cat: "auto",
    x: 40,
    y: 254,
    status: "done",
    exec: "元流程引擎 · 风险模型",
    input: "任务树 · 交易背景",
    output: "风险画像(中高) · 关键风险点标注",
    res: ["知识库「投融资风险图谱」", "历史类案 214 件"]
  },
  {
    id: "n3",
    code: "N-03",
    label: "文档结构化解析",
    cat: "auto",
    x: 40,
    y: 374,
    status: "done",
    exec: "元流程引擎 · 文档理解",
    input: "《股权投资协议》63 页 · 附属文件 7 份",
    output: "条款结构树 · 定义表 · 交叉引用索引",
    res: ["模组「合同结构化解析」"]
  },
  {
    id: "n4",
    code: "N-04",
    label: "流程模组匹配",
    cat: "auto",
    x: 316,
    y: 200,
    status: "done",
    exec: "元流程引擎 · 编排器",
    input: "任务树 · 风险画像",
    output: "候选链路 3 套 · 推荐链路",
    res: ["流程模组库 · 命中 6 个模组"]
  },
  {
    id: "n5",
    code: "N-05",
    label: "专家团队组建",
    cat: "ai",
    x: 316,
    y: 310,
    status: "active",
    exec: "AI 荐选 + 项目负责人确认",
    input: "推荐链路 · 专业标签需求",
    output: "团队编制 — 非诉 2 · 诉讼 2 · 会诊召集 1",
    res: ["专家网络 · 领域匹配度与档期"]
  },
  {
    id: "n6",
    code: "N-06",
    label: "交易结构与估值",
    cat: "expert",
    spec: "非诉",
    x: 592,
    y: 90,
    status: "active",
    exec: "王 明 · 非诉高级合伙人(私募股权)",
    input: "条款结构树 · 交易文件",
    output: "交易结构意见 · 估值与反稀释条款批注",
    res: ["模组「投资条款清单核对」", "范本库"]
  },
  {
    id: "n7",
    code: "N-07",
    label: "股权架构与治理",
    cat: "expert",
    spec: "非诉",
    x: 592,
    y: 184,
    status: "todo",
    exec: "李 岚 · 非诉合伙人(公司治理)",
    input: "条款结构树",
    output: "表决权/董事会/信息权批注 · 章程一致性核查",
    res: ["模组「公司治理条款审阅」"]
  },
  {
    id: "n8",
    code: "N-08",
    label: "争议解决与救济",
    cat: "expert",
    spec: "诉讼",
    x: 592,
    y: 316,
    status: "todo",
    exec: "陈 涛 · 争议解决合伙人",
    input: "条款结构树 · 风险点标注",
    output: "争议条款可执行性评估 · 违约救济漏洞清单",
    res: ["知识库「同类争议裁判观点」", "类案检索"]
  },
  {
    id: "n9",
    code: "N-09",
    label: "对赌·回购·退出",
    cat: "expert",
    spec: "诉讼",
    x: 592,
    y: 410,
    status: "todo",
    exec: "赵 敏 · 资深律师(投融资争议)",
    input: "条款结构树",
    output: "对赌条款效力分析 · 回购触发与退出路径压力测试",
    res: ["模组「对赌条款效力评估」", "监管口径库"]
  },
  {
    id: "n10",
    code: "N-10",
    label: "专家会诊",
    cat: "consult",
    x: 868,
    y: 200,
    status: "todo",
    exec: "会诊召集人 周衡 + 全体审阅专家",
    input: "各线审阅意见 · 分歧标注",
    output: "分歧点共识 · 交易结构调整建议",
    res: ["会诊机制 · 诉讼/非诉交叉视角"],
    trigger: "触发条件:检出 4 处诉讼与非诉交叉分歧点"
  },
  {
    id: "n11",
    code: "N-11",
    label: "交叉复核",
    cat: "expert",
    x: 868,
    y: 310,
    status: "todo",
    exec: "项目负责人 + 复核律师",
    input: "会诊共识 · 全部批注",
    output: "复核意见 · 遗漏风险回扫",
    res: ["模组「四眼复核清单」"]
  },
  {
    id: "n12",
    code: "N-12",
    label: "审阅意见报告",
    cat: "ai",
    x: 1144,
    y: 254,
    status: "todo",
    exec: "元流程引擎 · 报告生成 + 负责人签发",
    input: "复核意见 · 全部批注 · 会诊纪要",
    output: "结构化审阅报告 · 风险矩阵 · 修改建议清单",
    res: ["模组「审阅报告范式」"]
  }
];
var BASE_NODES = JSON.parse(JSON.stringify(NODES));

var EDGES = [
  ["n1", "n4", "r", "l"],
  ["n2", "n4", "r", "l"],
  ["n3", "n4", "r", "l"],
  ["n4", "n5", "b", "t"],
  ["n5", "n6", "r", "l"],
  ["n5", "n7", "r", "l"],
  ["n5", "n8", "r", "l"],
  ["n5", "n9", "r", "l"],
  ["n6", "n10", "r", "l"],
  ["n7", "n10", "r", "l"],
  ["n8", "n10", "r", "l"],
  ["n9", "n10", "r", "l"],
  ["n10", "n11", "b", "t"],
  ["n11", "n12", "r", "l"]
];

var CAT = {
  auto: "规则自动化",
  script: "固定脚本",
  ai: "AI 辅助",
  expert: "专家审阅",
  consult: "专家会诊",
  human: "人工介入"
};
var STAT = {
  done: { t: "已完成", c: "st-done" },
  active: { t: "进行中", c: "st-active" },
  todo: { t: "待启动", c: "st-todo" }
};
var TASK_EXAMPLES = {
  equity:
    "为拟投资的目标公司（A 轮）组建诉讼与非诉专家团队，协作审阅《股权投资协议》与《股东协议》，识别交易结构、估值调整、公司治理、对赌回购及争议救济风险，形成审阅意见与修改建议。",
  labor:
    "代表公司处理一宗核心员工离职引发的竞业限制与违法解除争议，梳理劳动关系和证据时间轴，评估仲裁请求、举证责任及胜诉风险，并制定仲裁与和解谈判方案。",
  data: "对拟上线的会员数据平台开展数据合规专项核查，盘点个人信息处理活动、第三方共享与跨境传输，识别授权同意、安全管理及监管风险，形成整改优先级与落地路线图。"
};
var SCENARIOS = {
  equity: {
    name: "股权投融资协议审阅",
    domain: "股权投融资 · 公司法",
    goal: "协议审阅 · 风险识别",
    complexity: "高",
    risk: "中高",
    hours: 32,
    autonomy: 46,
    rationale:
      "交易文件存在估值、治理与退出等跨领域耦合风险，前段采用标准化解析，核心判断交由诉讼与非诉专家并行审阅。",
    patches: {
      n3: {
        label: "文档结构化解析",
        exec: "元流程引擎 · 文档理解",
        input: "《股权投资协议》及附属文件",
        output: "条款结构树 · 定义表 · 交叉引用索引",
        res: ["模组「合同结构化解析」"]
      },
      n6: {
        label: "交易结构与估值",
        spec: "非诉",
        exec: "王昕 · 非诉高级合伙人（私募股权）",
        output: "交易结构意见 · 估值与反稀释条款批注",
        res: ["模组「投资条款清单核对」", "投资协议范本库"]
      },
      n7: {
        label: "股权架构与治理",
        spec: "非诉",
        exec: "李岚 · 公司业务合伙人",
        output: "表决权、董事会与信息权批注 · 章程一致性核查",
        res: ["模组「公司治理条款审阅」"]
      },
      n8: {
        label: "争议解决与救济",
        spec: "诉讼",
        exec: "陈涛 · 争议解决合伙人",
        output: "争议条款可执行性评估 · 违约救济漏洞清单",
        res: ["知识库「同类争议裁判观点」", "类案检索"]
      },
      n9: {
        label: "对赌·回购·退出",
        spec: "诉讼",
        exec: "赵敏 · 资深律师（投融资争议）",
        output: "对赌效力分析 · 回购触发与退出路径压力测试",
        res: ["模组「对赌条款效力评估」", "监管口径库"]
      },
      n10: {
        label: "专家会诊",
        exec: "周衍 · 会诊召集人 + 全体审阅专家",
        input: "各线审阅意见 · 分歧标注",
        output: "分歧点共识 · 交易结构调整建议",
        trigger: "触发条件：检出诉讼与非诉交叉分歧点"
      },
      n12: {
        label: "审阅意见报告",
        output: "结构化审阅报告 · 风险矩阵 · 修改建议清单",
        res: ["模组「审阅报告范式」"]
      }
    }
  },
  labor: {
    name: "劳动争议应对方案",
    domain: "劳动与人事 · 争议解决",
    goal: "争议研判 · 策略制定",
    complexity: "高",
    risk: "高",
    hours: 28,
    autonomy: 54,
    rationale:
      "事实与证据不确定性较高，需要在标准化请求权分析基础上，由劳动争议律师开展证据评价、损失测算与策略探索。",
    patches: {
      n3: {
        label: "证据与时间轴结构化",
        exec: "元流程引擎 · 证据理解",
        input: "劳动合同 · 通知记录 · 考勤与沟通材料",
        output: "事实时间轴 · 证据目录 · 缺口清单",
        res: ["模组「争议事实时间轴」"]
      },
      n6: {
        label: "用工关系与解除事实",
        spec: "劳动",
        exec: "许闻 · 劳动业务合伙人",
        input: "事实时间轴 · 劳动合同 · 解除通知",
        output: "劳动关系与解除事实认定意见",
        res: ["模组「解除合法性审查」", "劳动法规库"]
      },
      n7: {
        label: "竞业限制效力",
        spec: "劳动",
        exec: "林芮 · 劳动法资深律师",
        input: "竞业协议 · 补偿支付记录 · 岗位信息",
        output: "竞业义务、补偿与违约金效力分析",
        res: ["竞业限制类案观点"]
      },
      n8: {
        label: "仲裁请求与举证",
        spec: "诉讼",
        exec: "陈涛 · 争议解决合伙人",
        input: "事实时间轴 · 证据目录 · 对方主张",
        output: "请求权基础 · 举证责任 · 程序路径",
        res: ["劳动仲裁请求权模组", "类案检索"]
      },
      n9: {
        label: "损失测算与谈判",
        spec: "策略",
        exec: "赵敏 · 争议解决资深律师",
        input: "薪酬数据 · 违约影响 · 争议评估",
        output: "赔偿区间 · 和解底线 · 谈判方案",
        res: ["损失测算表", "谈判策略手册"]
      },
      n10: {
        label: "诉讼策略会诊",
        exec: "周衍 · 会诊召集人 + 劳动争议团队",
        input: "事实与证据评价 · 各项请求测算",
        output: "仲裁主张 · 应诉策略 · 和解授权建议",
        trigger: "触发条件：关键事实存在证据冲突或金额暴露较高"
      },
      n12: {
        label: "争议应对方案",
        output: "风险评估 · 证据清单 · 仲裁与谈判行动计划",
        res: ["模组「争议应对报告」"]
      }
    }
  },
  data: {
    name: "数据合规专项核查",
    domain: "数据合规 · 网络安全",
    goal: "专项核查 · 整改规划",
    complexity: "高",
    risk: "高",
    hours: 36,
    autonomy: 42,
    rationale:
      "数据处理链路复杂且监管要求明确，采用合规清单进行确定性核查，并由数据与争议专家对高风险场景进行专题研判。",
    patches: {
      n3: {
        label: "数据清单结构化",
        exec: "元流程引擎 · 数据资产解析",
        input: "产品流程 · 隐私政策 · 数据接口清单",
        output: "数据地图 · 处理活动记录 · 缺失材料",
        res: ["模组「数据处理活动盘点」"]
      },
      n6: {
        label: "处理活动与合法基础",
        spec: "合规",
        exec: "许闻 · 数据合规顾问",
        input: "数据地图 · 产品功能 · 处理目的",
        output: "处理目的、范围与合法基础核查意见",
        res: ["个人信息合规核查清单", "法规库"]
      },
      n7: {
        label: "授权同意与用户权利",
        spec: "合规",
        exec: "苏宁 · 隐私合规律师",
        input: "隐私政策 · 授权界面 · 用户权利流程",
        output: "同意机制、告知文本与权利响应缺口",
        res: ["隐私政策条款库"]
      },
      n8: {
        label: "共享、委托与跨境",
        spec: "专项",
        exec: "王昕 · 科技业务合伙人",
        input: "第三方清单 · 接口说明 · 数据流向",
        output: "第三方共享关系 · 跨境路径与合规条件",
        res: ["数据跨境合规模组", "监管口径库"]
      },
      n9: {
        label: "安全事件与监管风险",
        spec: "争议",
        exec: "陈涛 · 监管争议合伙人",
        input: "安全制度 · 事件记录 · 技术措施",
        output: "安全义务缺口 · 监管暴露与事件响应建议",
        res: ["数据事件处置预案", "执法案例库"]
      },
      n10: {
        label: "合规缺口会诊",
        exec: "周衍 · 会诊召集人 + 数据合规团队",
        input: "各专题核查结果 · 高风险场景",
        output: "整改优先级 · 业务影响与例外决策",
        trigger: "触发条件：发现敏感信息、跨境或大规模处理场景"
      },
      n12: {
        label: "整改路线图",
        output: "合规差距报告 · 整改任务单 · 责任人与时间表",
        res: ["模组「数据合规整改路线图」"]
      }
    }
  },
  general: {
    name: "法律任务工作流",
    domain: "综合法律服务",
    goal: "任务分析 · 专业交付",
    complexity: "中",
    risk: "中",
    hours: 20,
    autonomy: 38,
    rationale:
      "当前描述未命中特定业务场景，先以通用法律项目链路完成材料解析、法律检索、专家研判、复核与交付。",
    patches: {
      n3: {
        label: "材料结构化解析",
        exec: "元流程引擎 · 文档理解",
        input: "任务材料与附件",
        output: "材料索引 · 事实清单 · 待确认问题",
        res: ["模组「通用材料解析」"]
      },
      n6: {
        label: "事实与法律关系",
        spec: "主办",
        exec: "主办律师 · 事实研判",
        input: "事实清单 · 核心材料",
        output: "事实认定与法律关系分析",
        res: ["通用法律分析模组"]
      },
      n7: {
        label: "规则与监管检索",
        spec: "研究",
        exec: "研究律师 + AI 检索",
        input: "法律关系 · 待解决问题",
        output: "法规、案例与监管依据清单",
        res: ["律所知识库"]
      },
      n8: {
        label: "风险与争议路径",
        spec: "诉讼",
        exec: "争议解决专家",
        input: "事实认定 · 法律依据",
        output: "争议风险与救济路径评估",
        res: ["争议风险图谱"]
      },
      n9: {
        label: "方案与边界测试",
        spec: "专项",
        exec: "领域专家",
        input: "各线分析结果 · 业务约束",
        output: "可选方案 · 边界条件 · 决策建议",
        res: ["专业领域模组库"]
      },
      n10: {
        label: "专家会诊",
        exec: "项目负责人 + 领域专家",
        input: "各线研判意见",
        output: "分歧处理 · 综合法律意见",
        trigger: "触发条件：重大风险或专业意见不一致"
      },
      n12: {
        label: "法律工作成果",
        output: "法律分析报告 · 风险清单 · 行动建议",
        res: ["模组「通用法律报告」"]
      }
    }
  }
};
var PROJECT_CONTEXTS = {
  equity: {
    name: "星海科技 A 轮股权投融资",
    code: "LM-PE-2026-018",
    client: "澄明资本一期基金",
    counterparty: "星海科技及创始股东",
    stage: "协议审阅 · 条款谈判",
    lead: "周衍 · 合伙人",
    deadline: "2026-07-24",
    parties: [
      "投资方：澄明资本",
      "目标公司：星海科技",
      "创始股东及管理层",
      "财务顾问：远川资本",
      "对方律师：海岱律师事务所"
    ]
  },
  labor: {
    name: "核心员工竞业限制与解除争议",
    code: "LM-LAB-2026-031",
    client: "云启智能科技有限公司",
    counterparty: "前研发负责人刘某",
    stage: "仲裁前评估 · 和解窗口",
    lead: "陈涛 · 合伙人",
    deadline: "2026-07-22",
    parties: [
      "申请人：前研发负责人刘某",
      "被申请人：云启智能科技",
      "用工负责人",
      "外部取证机构",
      "劳动仲裁委员会"
    ]
  },
  data: {
    name: "会员数据平台合规专项",
    code: "LM-DATA-2026-012",
    client: "栖岸零售集团",
    counterparty: "数据处理合作方",
    stage: "差距核查 · 整改排期",
    lead: "许闻 · 合规顾问",
    deadline: "2026-08-05",
    parties: [
      "业务方：会员运营中心",
      "技术方：数据平台部",
      "第三方 SaaS 服务商",
      "境外接收方",
      "数据合规委员会"
    ]
  },
  general: {
    name: "综合法律事项",
    code: "LM-GEN-2026-NEW",
    client: "待确认委托方",
    counterparty: "待识别相关方",
    stage: "任务分析 · 方案编排",
    lead: "周衍 · 项目负责人",
    deadline: "待确认",
    parties: ["委托方", "交易或争议相对方", "内部业务负责人", "主办律师", "复核律师"]
  }
};

/* ---- 人工介入（HUMAN-IN-THE-LOOP）---- */

/** 介入触发方式：决定该门禁在什么条件下真正拦截链路。 */
var INTERVENTION_TRIGGERS = { always: "始终介入", risk: "风险阈值触发", manual: "仅人工发起" };
/** 超时处理策略：人工在时限内未处理时链路如何继续。 */
var INTERVENTION_TIMEOUTS = {
  block: "阻断等待人工",
  "auto-pass": "超时自动放行",
  escalate: "超时升级上级"
};
/** 动作效果：由动作名关键词推断，决定处理后链路走向。 */
var INTERVENTION_EFFECTS = {
  pass: { label: "放行", tone: "pass" },
  reject: { label: "退回", tone: "reject" },
  escalate: { label: "升级", tone: "escalate" }
};

/**
 * 内置人工介入方式。用户可在「人工介入方式库」中修改内置项或新增自定义方式，
 * 修改结果保存在 appState.interventionModes（内置项 builtin=true，不可删除）。
 */
var DEFAULT_INTERVENTION_MODES = [
  {
    id: "approve",
    name: "审批放行",
    builtin: true,
    summary: "节点产出后由具名负责人决定放行、退回或终止，是最常用的人工门禁。",
    actor: "项目负责人",
    actions: ["通过并放行", "退回上一节点", "驳回并终止"],
    form: ["审批意见"],
    channel: "工作台待办 + 邮件提醒",
    slaHours: 4,
    timeoutPolicy: "block",
    blocking: true,
    evidence: "审批人、时间、意见与产出版本号写入审计日志"
  },
  {
    id: "review",
    name: "复核修改",
    builtin: true,
    summary: "律师逐条复核机器产出，可直接修改后放行，修改痕迹与理由必须留存。",
    actor: "复核律师",
    actions: ["确认无需修改", "已修改并放行", "退回重做"],
    form: ["修改说明", "修改后产出位置"],
    channel: "工作台待办",
    slaHours: 8,
    timeoutPolicy: "block",
    blocking: true,
    evidence: "修改前后差异、复核人与复核清单勾选项"
  },
  {
    id: "supplement",
    name: "材料补充",
    builtin: true,
    summary: "链路发现材料缺口时暂停，由人工补齐材料或确认无法取得后降级处理。",
    actor: "承办律师 + 客户对接人",
    actions: ["材料已补齐", "材料无法取得，降级处理", "退回上一节点"],
    form: ["补充材料清单", "缺口说明"],
    channel: "工作台待办 + 客户沟通群",
    slaHours: 24,
    timeoutPolicy: "escalate",
    blocking: true,
    evidence: "补充材料清单、来源与接收时间"
  },
  {
    id: "decide",
    name: "方案决策",
    builtin: true,
    summary: "机器给出多个可选方案，由负责人在授权边界内作出商业与法律判断。",
    actor: "项目负责人 + 客户对接人",
    actions: ["采纳推荐方案", "采纳备选方案", "退回并要求补充比较"],
    form: ["决策理由", "客户授权依据"],
    channel: "工作台待办 + 决策会议",
    slaHours: 12,
    timeoutPolicy: "block",
    blocking: true,
    evidence: "候选方案、选择结果、授权依据与决策人"
  },
  {
    id: "sign",
    name: "签发确认",
    builtin: true,
    summary: "交付物对外发出前的最后一道人工门禁，由授权签字人承担签发责任。",
    actor: "授权签字合伙人",
    actions: ["签发", "退回修改"],
    form: ["签发人", "签发意见"],
    channel: "工作台待办 + 短信提醒",
    slaHours: 6,
    timeoutPolicy: "block",
    blocking: true,
    evidence: "签发人、签发时间、成果哈希与版本号"
  },
  {
    id: "escalate",
    name: "升级会诊",
    builtin: true,
    summary: "出现专业分歧或超出授权边界时，由召集人决定是否升级为专家会诊。",
    actor: "会诊召集人",
    actions: ["升级转入专家会诊", "维持原结论并放行"],
    form: ["升级理由", "涉及专业线"],
    channel: "工作台待办 + 会诊召集",
    slaHours: 2,
    timeoutPolicy: "escalate",
    blocking: true,
    evidence: "分歧点、升级理由、召集范围与决策结果"
  }
];

var DEFAULT_ORCHESTRATION_RULE = {
  name: "法律任务混合编排规则",
  version: "v0.1",
  complexityBase: 18,
  riskBase: 12,
  topic3Threshold: 48,
  topic4Threshold: 75,
  autonomyBase: 50,
  scriptMax: 34,
  explorationMin: 67,
  highRiskThreshold: 75,
  midHighRiskThreshold: 55,
  midRiskThreshold: 35,
  highComplexityBonus: 12,
  midComplexityBonus: 7,
  lowComplexityPenalty: 6,
  openEndedBonus: 12,
  crossDomainBonus: 8,
  sopPenalty: 12,
  highRiskPenalty: 25,
  midHighRiskPenalty: 16,
  midRiskPenalty: 8,
  lowRiskBonus: 6,
  attachmentPenalty: 5,
  consultRisk: 60,
  consultTopics: 4,
  humanGateRisk: 70,
  humanGateSla: 4,
  humanGateBeforeDelivery: true,
  defaultInterventionMode: "approve",
  humanGateTimeout: "block",
  preserveEdits: true,
  notes: "MVP 基线规则。后续应结合真实项目结果、律师复核意见和误判记录持续校准。"
};

/** 图数据结构版本号：结构不兼容升级时 +1，旧缓存图将被丢弃重建。
 *  v10：节点 depthSteps 改由精编目录（equity-catalog.js）生成。
 *  v11：劳动 / 数据场景接入精编目录（scenario-catalogs.js），议题绑定模组。
 *  v12：新增 human 节点类型与节点级 intervention 人工介入配置。 */
var GRAPH_SCHEMA_VERSION = 12;
var DEFAULT_SETTINGS = {
  provider: "openai-compatible",
  model: "gpt-5.2",
  apiBase: "https://api.openai.com/v1",
  apiKey: "",
  temperature: 0.2,
  maxContext: 64000,
  embedding: "text-embedding-3-large",
  requestTimeout: 90,
  pdfParser: "hybrid",
  officeParser: "docling",
  renderer: "pandoc-word",
  validated: false,
  validatedAt: ""
};
