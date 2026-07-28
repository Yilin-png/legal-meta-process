"use strict";

/**
 * resources.js —— 资源库：模组/知识/脚本/专家的选用、编辑、检索，
 * 候选模组治理（沉淀、律师审定）与资产录入。
 */

function updateResourceCounts() {
  var s = appState.selected;
  document.getElementById("moduleSelectedCount").textContent =
    "本任务已选 " + s.modules.length + " 个";
  document.getElementById("knowledgeSelectedCount").textContent =
    "本任务已引用 " + s.knowledge.length + " 条";
  document.getElementById("scriptSelectedCount").textContent =
    "本任务已调用 " + s.scripts.length + " 个";
  document.getElementById("scriptSelectedMetric").textContent = s.scripts.length;
  document.getElementById("expertSelectedCount").textContent =
    "本任务已匹配 " + s.experts.length + " 人";
  document.getElementById("ledgerModuleCount").textContent = s.modules.length + " MODULES MATCHED";
  document.getElementById("ledgerScriptCount").textContent = s.scripts.length + " SCRIPTS CALLED";
  document.getElementById("ledgerKnowledgeCount").textContent = s.knowledge.length + " SOURCES";
  document.getElementById("ledgerExpertCount").textContent = s.experts.length + " TEAM MEMBERS";
  var lists = document.querySelectorAll(".ledger .lc-list");
  function fill(list, items, prefix) {
    if (!list) return;
    list.innerHTML = "";
    items.forEach(function (name, index) {
      var li = document.createElement("li"),
        idx = document.createElement("span"),
        meta = document.createElement("span");
      idx.className = "idx";
      idx.textContent = prefix + (index + 1);
      meta.className = "meta";
      meta.textContent = "已调用";
      li.appendChild(idx);
      li.appendChild(document.createTextNode(name));
      li.appendChild(meta);
      list.appendChild(li);
    });
  }
  fill(lists[0], s.modules, "M");
  fill(lists[1], s.scripts, "S");
  fill(lists[2], s.experts, "E");
  fill(lists[3], s.knowledge, "K");
}
function toggleResource(kind, name) {
  var list = appState.selected[kind],
    index = list.indexOf(name);
  if (index >= 0) list.splice(index, 1);
  else list.push(name);
  saveState();
  syncAllResourceButtons();
  updateResourceCounts();
  if (!current) renderOverview();
  logEvent("info", "RESOURCE", null, index >= 0 ? "资源已从任务移除" : "资源已加入当前任务", name);
  showToast((index >= 0 ? "已从任务移除：" : "已加入当前任务：") + name);
}
function renderModuleDepthMeta(row) {
  var name = (row.querySelector(".catalog-name") || {}).textContent || "",
    definition = moduleDefinitionByName(name.trim()),
    holder = row.querySelector(".module-depth-meta");
  if (!holder) {
    holder = document.createElement("div");
    holder.className = "module-depth-meta";
    row.querySelector("td").appendChild(holder);
  }
  var levels = moduleLines(definition.verticalDepth).length,
    skills = compactUnique(definition.skills).length,
    gates = moduleLines(definition.gates).length;
  holder.innerHTML =
    "<span>" +
    levels +
    " 层纵深</span><span>" +
    skills +
    " Skills</span><span>" +
    gates +
    " 门禁</span>";
}
function addResourceButtons() {
  var table = document.querySelector(".catalog-table"),
    head = table.querySelector("thead tr");
  if (!head.querySelector(".action-head")) {
    var th = document.createElement("th");
    th.className = "action-head";
    th.textContent = "操作";
    head.appendChild(th);
  }
  table.querySelectorAll("tbody tr").forEach(function (row) {
    var name = row.querySelector(".catalog-name").textContent.trim();
    if (!row.dataset.editKey) row.dataset.editKey = "base:" + name;
    row.dataset.resourceName = name;
    renderModuleDepthMeta(row);
    var td = row.querySelector(".resource-action-cell");
    if (!td) {
      td = document.createElement("td");
      td.className = "resource-action-cell";
      row.appendChild(td);
    }
    var use = td.querySelector(".use-resource");
    if (!use) {
      use = document.createElement("button");
      use.className = "use-resource";
      use.type = "button";
      use.dataset.resourceKind = "modules";
      td.appendChild(use);
    }
    use.dataset.resourceName = name;
    var edit = td.querySelector(".edit-resource");
    if (!edit) {
      edit = document.createElement("button");
      edit.className = "edit-resource";
      edit.type = "button";
      edit.textContent = "编辑";
      td.appendChild(edit);
    }
    edit.dataset.resourceKind = "modules";
    edit.dataset.editKey = row.dataset.editKey;
  });
  document.querySelectorAll(".resource-card,.expert-card").forEach(function (card) {
    var kind = card.classList.contains("expert-card") ? "experts" : "knowledge";
    var label = card.querySelector(kind === "experts" ? ".expert-name" : "h3").textContent.trim();
    if (!card.dataset.editKey) card.dataset.editKey = "base:" + label;
    card.dataset.resourceName = label;
    var actions = card.querySelector(".card-actions");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "card-actions";
      card.appendChild(actions);
    }
    var use = actions.querySelector(".use-resource");
    if (!use) {
      use = document.createElement("button");
      use.className = "use-resource";
      use.type = "button";
      use.dataset.resourceKind = kind;
      actions.appendChild(use);
    }
    use.dataset.resourceName = label;
    var edit = actions.querySelector(".edit-resource");
    if (!edit) {
      edit = document.createElement("button");
      edit.className = "edit-resource";
      edit.type = "button";
      edit.textContent = "编辑";
      actions.appendChild(edit);
    }
    edit.dataset.resourceKind = kind;
    edit.dataset.editKey = card.dataset.editKey;
  });
  document.querySelectorAll(".script-card").forEach(function (card) {
    var name = card.querySelector("h3").textContent.trim();
    if (!card.dataset.editKey) card.dataset.editKey = "base:" + name;
    card.dataset.scriptName = name;
    var actions = card.querySelector(".script-actions");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "script-actions";
      card.appendChild(actions);
    }
    var use = card.querySelector(".use-resource");
    if (!use) {
      use = document.createElement("button");
      use.className = "use-resource";
      use.type = "button";
      actions.appendChild(use);
    } else if (use.parentElement !== actions) actions.appendChild(use);
    use.dataset.resourceKind = "scripts";
    use.dataset.resourceName = name;
    var edit = actions.querySelector(".edit-resource");
    if (!edit) {
      edit = document.createElement("button");
      edit.className = "edit-resource";
      edit.type = "button";
      edit.textContent = "编辑";
      actions.appendChild(edit);
    }
    edit.dataset.resourceKind = "scripts";
    edit.dataset.editKey = card.dataset.editKey;
  });
  document.querySelectorAll(".use-resource").forEach(function (button) {
    button.onclick = function () {
      toggleResource(button.dataset.resourceKind, button.dataset.resourceName);
    };
  });
  document.querySelectorAll(".edit-resource").forEach(function (button) {
    button.onclick = function () {
      openResourceEditor(button.dataset.resourceKind, button.dataset.editKey);
    };
  });
}
function syncAllResourceButtons() {
  document.querySelectorAll(".use-resource").forEach(function (button) {
    var selected =
      (appState.selected[button.dataset.resourceKind] || []).indexOf(button.dataset.resourceName) >=
      0;
    button.classList.toggle("selected", selected);
    button.textContent = selected ? "✓ 已加入任务" : "加入当前任务";
  });
  updateResourceCounts();
}
var editingResource = null;
function resourceElement(kind, key) {
  if (kind === "modules")
    return Array.from(document.querySelectorAll(".catalog-table tbody tr")).find(function (el) {
      return el.dataset.editKey === key;
    });
  if (kind === "scripts")
    return Array.from(document.querySelectorAll(".script-card")).find(function (el) {
      return el.dataset.editKey === key;
    });
  return Array.from(
    document.querySelectorAll(kind === "experts" ? ".expert-card" : ".resource-card")
  ).find(function (el) {
    return el.dataset.editKey === key;
  });
}
function applyResourceEdits() {
  ["modules", "knowledge", "scripts", "experts"].forEach(function (kind) {
    Object.keys(appState.assetEdits[kind] || {}).forEach(function (key) {
      var el = resourceElement(kind, key),
        edit = appState.assetEdits[kind][key];
      if (!el) return;
      if (kind === "modules") {
        el.querySelector(".catalog-name").textContent = edit.name;
        el.querySelector(".catalog-sub").textContent = edit.description;
        el.children[1].textContent = edit.domain;
        el.children[2].textContent = edit.version;
        var tag = el.querySelector(".status-tag");
        if (tag && !el.dataset.customAsset) tag.textContent = edit.metric;
        el.dataset.moduleGroup = classifyModuleAsset(edit.name, edit.domain, edit.tags);
        renderModuleDepthMeta(el);
      } else if (kind === "knowledge") {
        el.querySelector("h3").textContent = edit.name;
        el.querySelector(".type").textContent = edit.domain;
        el.querySelector("p").textContent = edit.description;
        var metas = el.querySelectorAll(".resource-meta span");
        if (metas[0]) metas[0].textContent = edit.version;
        if (metas[1]) metas[1].textContent = edit.metric;
      } else if (kind === "scripts") {
        el.querySelector("h3").textContent = edit.name;
        el.querySelector(".script-runtime").textContent = edit.domain;
        el.querySelector(".script-id").textContent = edit.version;
        el.querySelector("p").textContent = edit.description;
        var flow = el.querySelector(".script-flow");
        flow.innerHTML = "";
        (edit.tags || []).forEach(function (t, i) {
          if (i) flow.appendChild(document.createTextNode("→"));
          var span = document.createElement("span");
          span.textContent = t;
          flow.appendChild(span);
        });
        el.querySelector(".script-command").textContent = edit.metric;
        el.dataset.scriptName = edit.name;
      } else {
        el.querySelector(".expert-name").textContent = edit.name;
        el.querySelector(".expert-role").textContent = edit.description;
        var tags = el.querySelector(".skill-tags");
        tags.innerHTML = "";
        (edit.tags || []).forEach(function (t) {
          var span = document.createElement("span");
          span.textContent = t;
          tags.appendChild(span);
        });
        var foot = el.querySelectorAll(".expert-foot span");
        if (foot[0]) foot[0].textContent = edit.metric;
        if (foot[1]) foot[1].textContent = edit.version;
      }
    });
  });
}
function openResourceEditor(kind, key) {
  var el = resourceElement(kind, key);
  if (!el) return;
  editingResource = {
    kind: kind,
    key: key,
    oldName: el.dataset.resourceName || (el.querySelector("h3") || {}).textContent || ""
  };
  var data = {};
  if (kind === "modules") {
    var definition = moduleDefinitionByName(el.querySelector(".catalog-name").textContent.trim());
    data = {
      name: definition.name,
      domain: definition.domain,
      version: definition.version || el.children[2].textContent,
      description: definition.description || el.querySelector(".catalog-sub").textContent,
      tags: definition.tags || [],
      metric: definition.metric || (el.querySelector(".status-tag") || {}).textContent || "已发布",
      verticalDepth: definition.verticalDepth,
      inputContract: definition.inputContract,
      outputContract: definition.outputContract,
      gates: definition.gates,
      skills: definition.skills,
      skillPolicy: definition.skillPolicy,
      subflowTopology: definition.subflowTopology || "serial"
    };
  } else if (kind === "knowledge")
    data = {
      name: el.querySelector("h3").textContent,
      domain: el.querySelector(".type").textContent,
      version: (el.querySelector(".resource-meta span") || {}).textContent || "v1.0",
      description: el.querySelector("p").textContent,
      tags: [],
      metric: (el.querySelectorAll(".resource-meta span")[1] || {}).textContent || "已核验"
    };
  else if (kind === "scripts")
    data = {
      name: el.querySelector("h3").textContent,
      domain: el.querySelector(".script-runtime").textContent,
      version: el.querySelector(".script-id").textContent,
      description: el.querySelector("p").textContent,
      tags: Array.from(el.querySelectorAll(".script-flow span")).map(function (s) {
        return s.textContent;
      }),
      metric: el.querySelector(".script-command").textContent
    };
  else
    data = {
      name: el.querySelector(".expert-name").textContent,
      domain: "专家网络",
      version: (el.querySelectorAll(".expert-foot span")[1] || {}).textContent || "",
      description: el.querySelector(".expert-role").textContent,
      tags: Array.from(el.querySelectorAll(".skill-tags span")).map(function (s) {
        return s.textContent;
      }),
      metric: (el.querySelector(".expert-foot span") || {}).textContent || "可排期"
    };
  var labels =
    kind === "modules"
      ? ["业务领域", "版本", "内容摘要", "能力标签", "发布状态"]
      : kind === "knowledge"
        ? ["知识类型 / 来源", "版本", "知识摘要", "主题标签", "核验状态"]
        : kind === "scripts"
          ? ["运行时 / 工具", "脚本编号 / 版本", "用途说明", "输入输出格式", "执行命令"]
          : ["所属网络", "资历 / 匹配度", "职务与简介", "专业标签", "档期状态"];
  document.getElementById("resourceEditorKicker").textContent =
    kind.toUpperCase() + " · RESOURCE EDITOR";
  document.getElementById("resourceEditorTitle").textContent = "编辑「" + data.name + "」";
  ["Domain", "Version", "Description", "Tags", "Metric"].forEach(function (suffix, i) {
    document.getElementById("resourceEdit" + suffix + "Label").textContent = labels[i];
  });
  document.getElementById("resourceEditName").value = data.name;
  document.getElementById("resourceEditDomain").value = data.domain;
  document.getElementById("resourceEditVersion").value = data.version;
  document.getElementById("resourceEditDescription").value = data.description;
  document.getElementById("resourceEditTags").value = (data.tags || []).join("，");
  document.getElementById("resourceEditMetric").value = data.metric;
  document.getElementById("resourceEditorModal").hidden = false;
  var moduleEditor = document.getElementById("moduleDepthEditor");
  moduleEditor.hidden = kind !== "modules";
  if (kind === "modules") {
    var skillOptions = compactUnique(
        Object.keys(typeof SKILL_CATALOG !== "undefined" ? SKILL_CATALOG : {})
          .concat([
            "任务拆解 Skill",
            "条款拆解 Skill",
            "请求权基础识别 Skill",
            "证据映射 Skill",
            "风险矩阵 Skill",
            "引用核验 Skill",
            "质量核验 Skill"
          ])
          .concat(
            (appState.skillAssets || []).map(function (item) {
              return item.name;
            })
          )
          .concat(data.skills || [])
      ),
      datalist = document.getElementById("skillRegistryOptions");
    datalist.innerHTML = "";
    skillOptions.forEach(function (skill) {
      var option = document.createElement("option");
      option.value = skill;
      datalist.appendChild(option);
    });
    document.getElementById("moduleEditDepth").value = data.verticalDepth || "";
    document.getElementById("moduleEditTopology").value = data.subflowTopology || "serial";
    document.getElementById("moduleEditInput").value = data.inputContract || "";
    document.getElementById("moduleEditOutput").value = data.outputContract || "";
    document.getElementById("moduleEditGates").value = data.gates || "";
    document.getElementById("moduleEditSkills").value = compactUnique(data.skills || []).join("，");
    document.getElementById("moduleEditSkillPolicy").value =
      data.skillPolicy || "PREPARE → ANALYZE → VERIFY → HUMAN GATE → HANDOFF";
    document.getElementById("moduleSkillLinkHint").textContent =
      "当前绑定 " +
      compactUnique(data.skills || []).length +
      " 个 Skill · " +
      { serial: "串行推进", parallel: "并行研判后汇合", mixed: "混合拓扑" }[
        data.subflowTopology || "serial"
      ] +
      "。保存后点击主流程节点即可展开。";
  }
}
function closeResourceEditor() {
  document.getElementById("resourceEditorModal").hidden = true;
  editingResource = null;
}
function saveResourceEditor() {
  if (!editingResource) return;
  var kind = editingResource.kind,
    key = editingResource.key,
    oldName = editingResource.oldName,
    name = document.getElementById("resourceEditName").value.trim();
  if (!name) {
    showToast("资源名称不能为空。");
    return;
  }
  var edit = {
    name: name,
    domain: document.getElementById("resourceEditDomain").value.trim(),
    version: document.getElementById("resourceEditVersion").value.trim(),
    description: document.getElementById("resourceEditDescription").value.trim(),
    tags: document
      .getElementById("resourceEditTags")
      .value.split(/[,，]/)
      .map(function (v) {
        return v.trim();
      })
      .filter(Boolean),
    metric: document.getElementById("resourceEditMetric").value.trim()
  };
  if (kind === "modules") {
    edit.verticalDepth = moduleLines(document.getElementById("moduleEditDepth").value).join("\n");
    edit.subflowTopology = document.getElementById("moduleEditTopology").value;
    edit.inputContract = document.getElementById("moduleEditInput").value.trim();
    edit.outputContract = document.getElementById("moduleEditOutput").value.trim();
    edit.gates = moduleLines(document.getElementById("moduleEditGates").value).join("\n");
    edit.skills = compactUnique(document.getElementById("moduleEditSkills").value.split(/[,，]/));
    edit.skillPolicy =
      document.getElementById("moduleEditSkillPolicy").value.trim() ||
      "PREPARE → ANALYZE → VERIFY → HUMAN GATE → HANDOFF";
    if (moduleLines(edit.verticalDepth).length < 3) {
      showToast("模组纵深至少需要 3 个处理层级。");
      return;
    }
    if (!edit.skills.length) {
      showToast("请至少绑定 1 个 Skill 或专业能力接口。");
      return;
    }
  }
  appState.assetEdits[kind][key] = edit;
  var selected = appState.selected[kind] || [],
    index = selected.indexOf(oldName);
  if (index >= 0) selected[index] = name;
  if (kind === "modules") {
    var customModule = appState.customModules.find(function (item) {
      return item.id === key;
    });
    if (customModule) Object.assign(customModule, edit);
  }
  applyResourceEdits();
  addResourceButtons();
  syncAllResourceButtons();
  if (kind === "modules") {
    var definition = Object.assign(defaultModuleProfile(name, edit.domain, edit.description), edit);
    NODES.forEach(function (node) {
      if (node.origin === "library" && (node.originRef === oldName || node.originRef === name)) {
        node.originRef = name;
        node.generationReason = "复用流程模组库「" + name + "」并注入纵深 / Skill 契约";
        applyModuleDefinitionToNode(node, definition);
      }
    });
    appState.graphs[appState.scenario] = {
      nodes: NODES.map(function (node) {
        return cloneValue(node);
      }),
      edges: EDGES.map(function (edge) {
        return edge.slice();
      }),
      analysis: cloneValue(appState.analysis),
      createdAt: new Date().toISOString()
    };
    applyModuleCatalogView();
  }
  saveState();
  logEvent(
    "success",
    "RESOURCE_EDITOR",
    null,
    "资源条目已编辑",
    kind +
      " · " +
      name +
      (kind === "modules"
        ? " · " +
          moduleLines(edit.verticalDepth).length +
          " levels · " +
          edit.skills.length +
          " skills"
        : "")
  );
  closeResourceEditor();
  showToast("已保存「" + name + "」" + (kind === "modules" ? "，纵深与 Skill 契约已联动。" : ""));
}
function initResourceEditor() {
  document.getElementById("closeResourceEditor").addEventListener("click", closeResourceEditor);
  document.getElementById("cancelResourceEditor").addEventListener("click", closeResourceEditor);
  document.getElementById("saveResourceEditor").addEventListener("click", saveResourceEditor);
  document.getElementById("resourceEditorModal").addEventListener("click", function (e) {
    if (e.target === this) closeResourceEditor();
  });
}
function wireSearch(inputId, itemSelector) {
  var input = document.getElementById(inputId);
  input.addEventListener("input", function () {
    var q = input.value.trim().toLowerCase();
    document.querySelectorAll(itemSelector).forEach(function (item) {
      item.hidden = q && item.textContent.toLowerCase().indexOf(q) < 0;
    });
  });
}

/* ---- AI flow promotion to reusable module ---- */
var flowModuleCandidate = null;
function workflowDepthLines(nodes) {
  var phases = [
    "任务解析与目标契约",
    "模组 / 脚本 / 知识编排",
    "专业纵深研判与分支汇合",
    "会诊、冲突解决与质量门禁",
    "成果生成、格式转换与复用反馈"
  ];
  // phaseForNode 按画布横坐标返回阶段名，与上方五个纵深层级一一对应
  var phaseNames = ["任务解析", "流程编排", "专业审阅", "会诊整合", "交付"];
  return phases.map(function (label, index) {
    var phase = phaseNames[index],
      labels = nodes
        .filter(function (node) {
          return phaseForNode(node) === phase;
        })
        .map(function (node) {
          return node.label;
        })
        .slice(0, 3);
    return "L" + (index + 1) + " " + label + (labels.length ? "｜" + labels.join(" / ") : "");
  });
}
function openFlowToModule(node) {
  var nodes = NODES.slice(),
    generated = nodes.filter(function (item) {
      return item.origin === "ai-generated";
    }),
    skills = compactUnique(
      nodes.reduce(function (all, item) {
        return all.concat(item.moduleSkills || [], (item.agent && item.agent.skills) || []);
      }, [])
    ),
    allRun =
      nodes.length > 0 &&
      nodes.every(function (item) {
        return item.status === "done";
      }),
    depth = workflowDepthLines(nodes),
    gates = compactUnique(
      nodes.reduce(function (all, item) {
        return all.concat(moduleLines(item.moduleGates || ""));
      }, [])
    ).slice(0, 6),
    scenario = SCENARIOS[appState.scenario] || SCENARIOS.general,
    quality =
      "当前运行快照：" +
      nodes.filter(function (item) {
        return item.status === "done";
      }).length +
      " / " +
      nodes.length +
      " 个节点已完成；AI 节点 " +
      generated.filter(function (item) {
        return item.status === "done";
      }).length +
      " / " +
      generated.length +
      " 已完成。" +
      (allRun
        ? "运行完整，但仍须律师审定后方可发布。"
        : "需补充实际运行结果、异常记录与律师评价。");
  flowModuleCandidate = {
    sourceNodeId: null,
    nodes: nodes.map(function (item) {
      return cloneValue(item);
    }),
    edges: EDGES.map(function (edge) {
      return edge.slice();
    }),
    skills: skills,
    lifecycle: "candidate",
    runtimeComplete: allRun
  };
  document.getElementById("flowModuleName").value = scenario.name + " · AI 协同审阅流程";
  document.getElementById("flowModuleDomain").value =
    (appState.analysis || {}).domain || scenario.domain || "综合法律服务";
  document.getElementById("flowModuleVersion").value = "v0.1-candidate";
  document.getElementById("flowModuleDepth").value = depth.join("\n");
  document.getElementById("flowModuleGates").value = (
    gates.length
      ? gates
      : [
          "关键输入不完整时暂停",
          "重大风险或跨专业冲突时升级专家会诊",
          "签发前完成律师复核与引用核验"
        ]
  ).join("\n");
  document.getElementById("flowModuleSkills").value = skills.join("，");
  document.getElementById("flowModuleQuality").value = quality;
  document.getElementById("flowModuleNodeCount").textContent = nodes.length;
  document.getElementById("flowModuleSkillCount").textContent = skills.length;
  document.getElementById("flowModuleQualityState").textContent = "待律师审定";
  document.getElementById("saveFlowToModule").textContent = "进入候选库";
  document.getElementById("flowToModuleModal").hidden = false;
  setTimeout(function () {
    document.getElementById("flowModuleName").focus();
  }, 0);
}
function closeFlowToModule() {
  document.getElementById("flowToModuleModal").hidden = true;
  flowModuleCandidate = null;
}
function saveFlowToModule() {
  if (!flowModuleCandidate) return;
  var name = document.getElementById("flowModuleName").value.trim(),
    domain = document.getElementById("flowModuleDomain").value.trim(),
    version = document.getElementById("flowModuleVersion").value.trim(),
    verticalDepth = moduleLines(document.getElementById("flowModuleDepth").value),
    gates = moduleLines(document.getElementById("flowModuleGates").value),
    skills = compactUnique(document.getElementById("flowModuleSkills").value.split(/[,，]/)),
    quality = document.getElementById("flowModuleQuality").value.trim();
  if (!name) {
    showToast("请填写候选模组名称。");
    return;
  }
  if (verticalDepth.length < 3) {
    showToast("AI 流程至少需要固化 3 个纵深层级。");
    return;
  }
  if (!quality) {
    showToast("请保留运行证据或律师评价后再沉淀。");
    return;
  }
  if (
    (appState.customModules || []).some(function (item) {
      return item.name === name;
    })
  ) {
    showToast("模组库中已存在同名候选，请调整名称或版本。");
    return;
  }
  var sourceNodes = flowModuleCandidate.nodes,
    inputNodes = sourceNodes.filter(function (node) {
      return !flowModuleCandidate.edges.some(function (edge) {
        return edge[1] === node.id;
      });
    }),
    outputNodes = sourceNodes.filter(function (node) {
      return !flowModuleCandidate.edges.some(function (edge) {
        return edge[0] === node.id;
      });
    }),
    item = {
      id: "M-AI-" + Date.now(),
      name: name,
      domain: domain || "综合法律服务",
      version: version || "v0.1-candidate",
      description:
        "由「" +
        (SCENARIOS[appState.scenario] || SCENARIOS.general).name +
        "」运行快照沉淀；包含 " +
        sourceNodes.length +
        " 个节点、" +
        flowModuleCandidate.skills.length +
        " 个 Skill 绑定和 " +
        gates.length +
        " 个质量门禁。",
      tags: ["AI 流程沉淀", appState.scenario, "待律师审定"],
      source: "AI_FLOW",
      owner: "项目负责人 / 知识管理",
      createdAt: new Date().toISOString(),
      lifecycle: "candidate",
      reviewStatus: "pending",
      runtimeComplete: flowModuleCandidate.runtimeComplete,
      subflowTopology: "mixed",
      verticalDepth: verticalDepth.join("\n"),
      inputContract:
        inputNodes
          .map(function (node) {
            return node.input;
          })
          .join("；") || "任务目标与项目材料",
      outputContract:
        outputNodes
          .map(function (node) {
            return node.output;
          })
          .join("；") || "结构化法律成果",
      gates: gates.join("\n"),
      skills: skills,
      skillPolicy: "PREPARE → COMPOSE → PARALLEL REVIEW → HUMAN GATE → HANDOFF",
      qualityEvidence: quality,
      graphSnapshot: {
        scenario: appState.scenario,
        nodes: sourceNodes,
        edges: flowModuleCandidate.edges,
        analysis: cloneValue(appState.analysis),
        savedAt: new Date().toISOString()
      }
    };
  appState.customModules.push(item);
  saveState();
  renderCustomAssets();
  applyResourceEdits();
  addResourceButtons();
  syncAllResourceButtons();
  logEvent(
    "success",
    "MODULE_CANDIDATE",
    null,
    "AI 流程已进入候选库",
    item.id +
      " · " +
      item.name +
      " · " +
      sourceNodes.length +
      " nodes · " +
      skills.length +
      " skills"
  );
  closeFlowToModule();
  location.hash = "#/modules";
  activeModuleCategory = "全部";
  document.getElementById("moduleSearch").value = "";
  activateModuleShelf("candidate");
  showToast("已进入候选库，等待律师审定：「" + name + "」");
}
function initFlowToModule() {
  document.getElementById("closeFlowToModule").addEventListener("click", closeFlowToModule);
  document.getElementById("cancelFlowToModule").addEventListener("click", closeFlowToModule);
  document.getElementById("saveFlowToModule").addEventListener("click", saveFlowToModule);
  document.getElementById("flowToModuleModal").addEventListener("click", function (ev) {
    if (ev.target === this) closeFlowToModule();
  });
}

/* ---- module / knowledge ingestion ---- */
var activeAssetKind = "modules",
  activeAssetTab = "manual",
  importQueue = [];
var activeModuleShelf = "published",
  activeModuleCategory = "全部",
  reviewingModuleId = null;
function classifyModuleAsset(name, domain, tags) {
  var text = [name, domain].concat(tags || []).join(" ");
  if (/尽调|调查|访谈|红旗/.test(text)) return "尽职调查";
  if (/治理|董事会|股东会|章程|表决权|保留事项/.test(text)) return "公司治理";
  if (/证据|检索|引用|核验|质控|一致性|证明目的/.test(text)) return "证据与质量";
  if (/诉讼|仲裁|争议|抗辩|管辖|时效|保全|庭审|和解|回购|救济/.test(text)) return "诉讼与仲裁";
  if (/股权|投资|融资|并购|交易|协议|条款|交割|估值|退出/.test(text)) return "投融资与并购";
  return "其他";
}
function prepareModuleRows() {
  document.querySelectorAll("[data-module-shelf-view] tbody tr").forEach(function (row) {
    var name = (row.querySelector(".catalog-name") || {}).textContent || "",
      domain = row.children[1] ? row.children[1].textContent : "";
    row.dataset.moduleGroup = classifyModuleAsset(name, domain, []);
  });
}
function applyModuleCatalogView() {
  var view = document.querySelector('[data-module-shelf-view="' + activeModuleShelf + '"]'),
    q = (document.getElementById("moduleSearch").value || "").trim().toLowerCase();
  if (activeModuleShelf === "skills") {
    // Skill 目录：仅按检索词过滤卡片，业务领域分类不适用
    document.querySelectorAll("#skillCatalogGrid .skill-catalog-card").forEach(function (card) {
      card.hidden = !!q && card.textContent.toLowerCase().indexOf(q) < 0;
    });
    return;
  }
  if (view)
    view.querySelectorAll("tbody tr").forEach(function (row) {
      var categoryOk =
          activeModuleCategory === "全部" || row.dataset.moduleGroup === activeModuleCategory,
        searchOk = !q || row.textContent.toLowerCase().indexOf(q) >= 0;
      row.hidden = !(categoryOk && searchOk);
    });
  document.querySelectorAll(".module-category").forEach(function (button) {
    button.classList.toggle("active", button.dataset.moduleCategory === activeModuleCategory);
    var count = Array.from((view || document).querySelectorAll("tbody tr")).filter(function (row) {
        return (
          button.dataset.moduleCategory === "全部" ||
          row.dataset.moduleGroup === button.dataset.moduleCategory
        );
      }).length,
      holder = button.querySelector(".category-count");
    if (holder) holder.textContent = count;
  });
}
function activateModuleShelf(shelf) {
  activeModuleShelf = shelf || "published";
  document.querySelectorAll("[data-module-shelf-view]").forEach(function (view) {
    view.hidden = view.dataset.moduleShelfView !== activeModuleShelf;
  });
  document.querySelectorAll("[data-module-shelf]").forEach(function (button) {
    var active = button.dataset.moduleShelf === activeModuleShelf;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", active ? "true" : "false");
  });
  var taxonomy = document.querySelector(".module-taxonomy"),
    management = document.querySelector(".module-management");
  if (taxonomy) taxonomy.hidden = activeModuleShelf === "skills";
  if (management) management.classList.toggle("skills-mode", activeModuleShelf === "skills");
  applyModuleCatalogView();
}

/* ---- skill catalog（精编 Skill 目录 + 详情弹窗）---- */
function skillCatalogEntries() {
  var curated =
    typeof SKILL_CATALOG !== "undefined"
      ? Object.keys(SKILL_CATALOG).map(function (name) {
          return SKILL_CATALOG[name];
        })
      : [];
  var registered = (appState.skillAssets || []).map(function (item) {
    return {
      id: item.id,
      name: item.name,
      version: "本地登记包",
      owner: "资产接入层",
      model: "—",
      purpose:
        "通过 Prompt / Skill 页签登记的 Skill 包（" +
        Math.ceil((item.size || 0) / 1024) +
        " KB）。完整定义待接入版本仓库后展示。",
      registeredOnly: true
    };
  });
  return curated.concat(registered);
}
function renderSkillCatalog() {
  var grid = document.getElementById("skillCatalogGrid");
  if (!grid) return;
  grid.innerHTML = "";
  var entries = skillCatalogEntries();
  entries.forEach(function (skill) {
    var card = document.createElement("article");
    card.className = "skill-catalog-card";
    card.dataset.skillName = skill.name;
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.innerHTML =
      '<div class="skill-card-top"><span class="skill-id-tag">' +
      escapeHtml((skill.id || "S-SKL") + " · " + (skill.version || "v0.1")) +
      '</span><span class="skill-model-tag">' +
      escapeHtml((skill.model || "—").toUpperCase()) +
      "</span></div><h3>" +
      escapeHtml(skill.name) +
      "</h3><p>" +
      escapeHtml(skill.purpose || "") +
      '</p><div class="skill-card-meta">' +
      (skill.registeredOnly
        ? "<span>待接入完整定义</span>"
        : "<span>" +
          (skill.instructions || []).length +
          " 步骤</span><span>" +
          (skill.qualityChecks || []).length +
          " 质检项</span><span>绑定 " +
          (skill.boundModules || []).length +
          " 模组</span>") +
      "</div>";
    function inspect() {
      openSkillDetail(skill.name);
    }
    card.addEventListener("click", inspect);
    card.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        inspect();
      }
    });
    grid.appendChild(card);
  });
  var tabCount = document.getElementById("skillTabCount");
  if (tabCount) tabCount.textContent = entries.length;
}
function skillDetailSection(title, kicker, bodyHtml) {
  return (
    '<div class="agent-form-section"><div class="agent-form-title"><h3>' +
    escapeHtml(title) +
    "</h3><span>" +
    escapeHtml(kicker) +
    "</span></div>" +
    bodyHtml +
    "</div>"
  );
}
function openSkillDetail(name) {
  var skill = skillCatalogEntries().find(function (item) {
    return item.name === name;
  });
  if (!skill) {
    showToast("「" + name + "」尚未在 Skill 目录登记完整定义。");
    return;
  }
  document.getElementById("skillDetailKicker").textContent =
    (skill.id || "SKILL") + " · " + (skill.version || "v0.1") + " · SKILL DEFINITION";
  document.getElementById("skillDetailTitle").textContent = skill.name;
  var body = document.getElementById("skillDetailBody");
  if (skill.registeredOnly) {
    body.innerHTML =
      '<div class="rule-explainer">' +
      escapeHtml(skill.purpose) +
      "</div>" +
      '<div class="settings-note">该 Skill 以文件包形式登记于本地资产层。接入版本仓库与评测流水线后，此处将展示与精编目录一致的完整定义。</div>';
  } else {
    var chips = function (items) {
      return (
        '<div class="skill-chip-row">' +
        (items || [])
          .map(function (item) {
            return '<span class="skill-chip">' + escapeHtml(item) + "</span>";
          })
          .join("") +
        "</div>"
      );
    };
    body.innerHTML =
      '<div class="node-info-grid">' +
      '<div class="node-info-chip"><div class="k">OWNER / 维护人</div><div class="v">' +
      escapeHtml(skill.owner || "—") +
      "</div></div>" +
      '<div class="node-info-chip"><div class="k">MODEL / 执行器</div><div class="v">' +
      escapeHtml(skill.model || "—") +
      "</div></div></div>" +
      '<div class="dfield"><div class="dl">用途</div><div class="dv">' +
      escapeHtml(skill.purpose) +
      "</div></div>" +
      '<div class="dfield"><div class="dl">适用条件 / 触发边界</div><div class="dv">' +
      escapeHtml(skill.trigger || "—") +
      "</div></div>" +
      skillDetailSection(
        "System Prompt",
        "PROMPT",
        '<pre class="io-json skill-prompt">' + escapeHtml(skill.systemPrompt || "") + "</pre>"
      ) +
      skillDetailSection(
        "执行步骤",
        "INSTRUCTIONS",
        '<ol class="skill-steps">' +
          (skill.instructions || [])
            .map(function (step) {
              return "<li>" + escapeHtml(step) + "</li>";
            })
            .join("") +
          "</ol>"
      ) +
      skillDetailSection(
        "输入 / 输出契约",
        "CONTRACT",
        '<div class="skill-schema-grid"><div><div class="dl">Input Schema</div><pre class="io-json">' +
          escapeHtml(skill.inputSchema || "") +
          '</pre></div><div><div class="dl">Output Schema</div><pre class="io-json">' +
          escapeHtml(skill.outputSchema || "") +
          "</pre></div></div>"
      ) +
      skillDetailSection(
        "工具与知识",
        "RUNTIME",
        '<div class="dl">Tools</div>' +
          chips(skill.tools) +
          '<div class="dl" style="margin-top:9px">Knowledge Bases</div>' +
          chips(skill.knowledge)
      ) +
      skillDetailSection(
        "质检项",
        "QUALITY GATES",
        '<ul class="skill-checks">' +
          (skill.qualityChecks || [])
            .map(function (check) {
              return "<li>" + escapeHtml(check) + "</li>";
            })
            .join("") +
          "</ul>"
      ) +
      skillDetailSection("绑定模组", "BOUND MODULES", chips(skill.boundModules));
  }
  document.getElementById("skillDetailModal").hidden = false;
  logEvent("info", "SKILL", null, "查看 Skill 完整定义", (skill.id || "") + " · " + skill.name);
}
function closeSkillDetail() {
  document.getElementById("skillDetailModal").hidden = true;
}
function initSkillCatalog() {
  renderSkillCatalog();
  document.getElementById("closeSkillDetail").addEventListener("click", closeSkillDetail);
  document.getElementById("skillDetailModal").addEventListener("click", function (event) {
    if (event.target === this) closeSkillDetail();
  });
}
function initModuleLibrary() {
  document.getElementById("openFlowCandidateBtn").addEventListener("click", function () {
    openFlowToModule(null);
  });
  document.querySelectorAll("[data-module-shelf]").forEach(function (button) {
    button.addEventListener("click", function () {
      activateModuleShelf(button.dataset.moduleShelf);
    });
  });
  document.querySelectorAll(".module-category").forEach(function (button) {
    button.addEventListener("click", function () {
      activeModuleCategory = button.dataset.moduleCategory;
      applyModuleCatalogView();
    });
  });
  document.getElementById("moduleSearch").addEventListener("input", applyModuleCatalogView);
  prepareModuleRows();
  activateModuleShelf(activeModuleShelf);
}
function renderCustomAssets() {
  document.querySelectorAll("[data-custom-asset]").forEach(function (el) {
    el.remove();
  });
  var publishedBody = document.getElementById("publishedModuleBody"),
    candidateBody = document.getElementById("candidateModuleBody"),
    knowledgeGrid = document.querySelector(".knowledge-grid");
  appState.customModules.forEach(function (item) {
    var tr = document.createElement("tr");
    tr.dataset.customAsset = "module";
    tr.dataset.editKey = item.id;
    var tdName = document.createElement("td"),
      name = document.createElement("div"),
      sub = document.createElement("div"),
      summary = item.description || "自定义流程模组";
    name.className = "catalog-name";
    name.textContent = item.name;
    sub.className = "catalog-sub";
    sub.textContent =
      (item.id || "M-CUSTOM") +
      " · " +
      (summary.length > 66 ? summary.slice(0, 66) + "…" : summary);
    tdName.append(name, sub);
    tr.dataset.moduleGroup = classifyModuleAsset(item.name, item.domain, item.tags);
    if (item.lifecycle === "published") {
      [
        tdName,
        item.domain || "综合",
        item.version || "v1.0",
        "—",
        item.reviewedBy || item.owner || "律师审定"
      ].forEach(function (value) {
        if (value && value.nodeType) tr.appendChild(value);
        else {
          var td = document.createElement("td");
          td.textContent = value;
          tr.appendChild(td);
        }
      });
      var statusTd = document.createElement("td"),
        tag = document.createElement("span");
      tag.className = "status-tag";
      tag.textContent = "律师审定 · 已发布";
      statusTd.appendChild(tag);
      tr.appendChild(statusTd);
      publishedBody.appendChild(tr);
    } else {
      var evidence = item.qualityEvidence
        ? item.runtimeComplete
          ? "完整运行快照"
          : "运行快照 + 评价"
        : "待补运行证据";
      [
        tdName,
        item.domain || "综合",
        item.version || "v0.1-candidate",
        evidence,
        item.owner || "知识管理"
      ].forEach(function (value) {
        if (value && value.nodeType) tr.appendChild(value);
        else {
          var td = document.createElement("td");
          td.textContent = value;
          tr.appendChild(td);
        }
      });
      var candidateStatus = document.createElement("td"),
        candidateTag = document.createElement("span");
      candidateTag.className =
        "status-tag " + (item.reviewStatus === "changes_requested" ? "changes" : "draft");
      candidateTag.textContent =
        item.reviewStatus === "changes_requested" ? "律师退回 · 待修改" : "待律师审定";
      candidateStatus.appendChild(candidateTag);
      tr.appendChild(candidateStatus);
      var actions = document.createElement("td");
      actions.className = "candidate-actions";
      actions.innerHTML =
        '<button class="edit-resource" type="button" data-resource-kind="modules" data-edit-key="' +
        escapeHtml(item.id) +
        '">编辑候选</button><button class="review-resource" type="button" data-review-module="' +
        escapeHtml(item.id) +
        '">律师审定</button>';
      tr.appendChild(actions);
      candidateBody.appendChild(tr);
    }
  });
  appState.customKnowledge.forEach(function (item) {
    var article = document.createElement("article");
    article.className = "resource-card";
    article.dataset.customAsset = "knowledge";
    article.dataset.editKey = item.id;
    var type = document.createElement("div"),
      h3 = document.createElement("h3"),
      p = document.createElement("p"),
      meta = document.createElement("div");
    type.className = "type";
    type.textContent =
      (item.domain || "KNOWLEDGE").toUpperCase() + " · " + (item.source || "LOCAL");
    h3.textContent = item.name;
    p.textContent = item.description || "本地导入知识条目";
    meta.className = "resource-meta";
    meta.innerHTML = "<span>" + (item.version || "v1.0") + "</span><span>本地资产</span>";
    article.append(type, h3, p, meta);
    knowledgeGrid.appendChild(article);
  });
  var expertGrid = document.querySelector(".expert-grid");
  (appState.customExperts || []).forEach(function (item) {
    var article = document.createElement("article");
    article.className = "expert-card";
    article.dataset.customAsset = "expert";
    article.dataset.editKey = item.id;
    var top = document.createElement("div"),
      avatar = document.createElement("div"),
      nameWrap = document.createElement("div"),
      nameEl = document.createElement("div"),
      roleEl = document.createElement("div"),
      tags = document.createElement("div"),
      foot = document.createElement("div");
    top.className = "expert-top";
    avatar.className = "expert-avatar";
    avatar.textContent = (item.name || "专").charAt(0);
    nameEl.className = "expert-name";
    nameEl.textContent = item.name;
    roleEl.className = "expert-role";
    roleEl.textContent = item.description || item.domain || "受邀专家";
    nameWrap.append(nameEl, roleEl);
    top.append(avatar, nameWrap);
    tags.className = "skill-tags";
    (item.tags && item.tags.length ? item.tags : [item.domain || "综合"]).forEach(function (tag) {
      var span = document.createElement("span");
      span.textContent = tag;
      tags.appendChild(span);
    });
    foot.className = "expert-foot";
    foot.innerHTML =
      "<span>" +
      escapeHtml(item.availability || "档期待确认") +
      "</span><span>" +
      escapeHtml(item.version || "匹配度待评估") +
      "</span>";
    article.append(top, tags, foot);
    if (expertGrid) expertGrid.appendChild(article);
  });
  var publishedCount = appState.customModules.filter(function (item) {
      return item.lifecycle === "published";
    }).length,
    candidateCount = appState.customModules.length - publishedCount,
    knowledgeMetric = document.querySelector('[data-route-view="knowledge"] .metric-card .n'),
    expertMetric = document.querySelector('[data-route-view="experts"] .metric-card .n');
  document.getElementById("publishedModuleMetric").textContent = 52 + publishedCount;
  document.getElementById("candidateModuleMetric").textContent = candidateCount;
  document.getElementById("candidateTabCount").textContent = candidateCount;
  document.getElementById("candidateModuleEmpty").hidden = candidateCount > 0;
  if (knowledgeMetric)
    knowledgeMetric.textContent = (1284 + appState.customKnowledge.length).toLocaleString("en-US");
  if (expertMetric) expertMetric.textContent = 46 + (appState.customExperts || []).length;
  renderSkillCatalog();
  prepareModuleRows();
  document.querySelectorAll("[data-review-module]").forEach(function (button) {
    button.onclick = function () {
      openModuleReview(button.dataset.reviewModule);
    };
  });
  applyModuleCatalogView();
}
function openModuleReview(id) {
  var item = appState.customModules.find(function (module) {
    return module.id === id;
  });
  if (!item) return;
  reviewingModuleId = id;
  var definition = moduleDefinitionByName(item.name);
  document.getElementById("reviewModuleName").textContent = definition.name;
  document.getElementById("reviewModuleDomain").textContent = definition.domain || item.domain;
  document.getElementById("reviewModuleEvidence").textContent = item.runtimeComplete
    ? "完整运行快照"
    : "部分运行 / 待补验证";
  document.getElementById("moduleReviewVersion").value = /candidate/i.test(item.version || "")
    ? "v1.0"
    : item.version || "v1.0";
  document.getElementById("moduleReviewOpinion").value = item.reviewOpinion || "";
  document.querySelectorAll(".module-review-check").forEach(function (check) {
    check.checked = false;
  });
  document.getElementById("moduleReviewModal").hidden = false;
  setTimeout(function () {
    document.getElementById("moduleReviewer").focus();
  }, 0);
}
function closeModuleReview() {
  document.getElementById("moduleReviewModal").hidden = true;
  reviewingModuleId = null;
}
function approveCandidateModule() {
  var item = appState.customModules.find(function (module) {
      return module.id === reviewingModuleId;
    }),
    reviewer = document.getElementById("moduleReviewer").value.trim(),
    version = document.getElementById("moduleReviewVersion").value.trim(),
    opinion = document.getElementById("moduleReviewOpinion").value.trim(),
    checks = Array.from(document.querySelectorAll(".module-review-check"));
  if (!item) return;
  if (!reviewer) {
    showToast("请填写审定律师。");
    return;
  }
  if (
    checks.some(function (check) {
      return !check.checked;
    })
  ) {
    showToast("请完成全部律师审定门禁。");
    return;
  }
  if (!opinion) {
    showToast("请填写审定意见与可复用边界。");
    return;
  }
  item.lifecycle = "published";
  item.reviewStatus = "approved";
  item.reviewedBy = reviewer;
  item.reviewedAt = new Date().toISOString();
  item.reviewOpinion = opinion;
  item.version = version || "v1.0";
  item.tags = compactUnique(
    (item.tags || [])
      .filter(function (tag) {
        return tag !== "待律师审定";
      })
      .concat(["律师审定", "已发布"])
  );
  if (appState.assetEdits.modules[item.id]) {
    appState.assetEdits.modules[item.id].version = item.version;
    appState.assetEdits.modules[item.id].metric = "律师审定 · 已发布";
  }
  saveState();
  renderCustomAssets();
  applyResourceEdits();
  addResourceButtons();
  syncAllResourceButtons();
  logEvent(
    "success",
    "MODULE_RELEASE",
    null,
    "候选模组经律师审定进入正式库",
    item.id + " · " + item.name + " · " + reviewer
  );
  closeModuleReview();
  activeModuleCategory = "全部";
  document.getElementById("moduleSearch").value = "";
  activateModuleShelf("published");
  showToast("律师审定通过，已发布至正式模组库。");
}
function rejectCandidateModule() {
  var item = appState.customModules.find(function (module) {
      return module.id === reviewingModuleId;
    }),
    reviewer = document.getElementById("moduleReviewer").value.trim(),
    opinion = document.getElementById("moduleReviewOpinion").value.trim();
  if (!item) return;
  if (!reviewer || !opinion) {
    showToast("退回前请填写审定律师和修改意见。");
    return;
  }
  item.lifecycle = "candidate";
  item.reviewStatus = "changes_requested";
  item.reviewedBy = reviewer;
  item.reviewedAt = new Date().toISOString();
  item.reviewOpinion = opinion;
  saveState();
  renderCustomAssets();
  applyResourceEdits();
  addResourceButtons();
  syncAllResourceButtons();
  logEvent("warn", "MODULE_REVIEW", null, "候选模组被律师退回修改", item.id + " · " + opinion);
  closeModuleReview();
  activateModuleShelf("candidate");
  showToast("已退回候选库修改。");
}
function initModuleReview() {
  document.getElementById("closeModuleReview").addEventListener("click", closeModuleReview);
  document
    .getElementById("approveCandidateModule")
    .addEventListener("click", approveCandidateModule);
  document.getElementById("rejectCandidateModule").addEventListener("click", rejectCandidateModule);
  document.getElementById("moduleReviewModal").addEventListener("click", function (event) {
    if (event.target === this) closeModuleReview();
  });
}
/** 各资产类型在录入弹窗中的标题、字段标签与默认版本。 */
var ASSET_MODAL_COPY = {
  modules: {
    title: "录入流程模组",
    labels: ["名称 *", "业务领域 / 类型", "版本", "标签", "内容摘要 / 使用说明 *"],
    defaultVersion: "v0.1-candidate"
  },
  knowledge: {
    title: "录入知识条目",
    labels: ["名称 *", "知识类型 / 来源", "版本", "主题标签", "内容摘要 / 使用说明 *"],
    defaultVersion: "v1.0"
  },
  experts: {
    title: "邀请专家加入网络",
    labels: [
      "姓名 *",
      "专业领域",
      "资历（如：合伙人 · 12 年）",
      "专业标签（逗号分隔）",
      "职务与简介 *"
    ],
    defaultVersion: "匹配度待评估"
  }
};
function openAssetModal(kind) {
  activeAssetKind = kind;
  activeAssetTab = "manual";
  importQueue = [];
  var copy = ASSET_MODAL_COPY[kind] || ASSET_MODAL_COPY.knowledge;
  document.getElementById("assetModalTitle").textContent = copy.title;
  ["assetName", "assetDomain", "assetVersion", "assetTags", "assetDescription"].forEach(
    function (id, index) {
      var label = document.querySelector('label[for="' + id + '"]');
      if (label) label.textContent = copy.labels[index];
    }
  );
  document.getElementById("assetName").value = "";
  document.getElementById("assetDomain").value = "";
  document.getElementById("assetVersion").value = copy.defaultVersion;
  document.getElementById("assetTags").value = "";
  document.getElementById("assetDescription").value = "";
  document.getElementById("importPreview").innerHTML = "";
  document.getElementById("assetFileInput").value = "";
  // 专家仅支持手工录入；文件导入与 Prompt / Skill 页签只对模组与知识开放
  document.querySelectorAll("[data-asset-tab]").forEach(function (tab) {
    tab.hidden = kind === "experts" && tab.dataset.assetTab !== "manual";
  });
  switchAssetTab("manual");
  renderAssetShelf();
  document.getElementById("assetModal").hidden = false;
  setTimeout(function () {
    document.getElementById("assetName").focus();
  }, 0);
}
function closeAssetModal() {
  document.getElementById("assetModal").hidden = true;
}
function switchAssetTab(tab) {
  activeAssetTab = tab;
  document.querySelectorAll("[data-asset-tab]").forEach(function (b) {
    b.classList.toggle("active", b.dataset.assetTab === tab);
  });
  document.querySelectorAll("[data-asset-pane]").forEach(function (p) {
    p.hidden = p.dataset.assetPane !== tab;
  });
  document.getElementById("saveAssetBtn").textContent =
    tab === "manual" ? "保存资产" : tab === "import" ? "导入所选文件" : "登记 Prompt / Skill";
}
function makeAsset(raw, index, file) {
  var obj = raw && typeof raw === "object" ? raw : { content: String(raw || "") },
    name = obj.name || obj.title || obj.label || file.name.replace(/\.[^.]+$/, ""),
    description = obj.description || obj.summary || obj.content || obj.text || "";
  var item = {
    id: (activeAssetKind === "modules" ? "M" : "K") + "-LOCAL-" + Date.now() + "-" + index,
    name: String(name).trim() || "未命名资产",
    domain: String(
      obj.domain ||
        obj.category ||
        obj.type ||
        (activeAssetKind === "modules" ? "综合流程" : "内部知识")
    ),
    version: String(obj.version || (activeAssetKind === "modules" ? "v0.1-candidate" : "v1.0")),
    description: String(description).trim().slice(0, 800),
    tags: Array.isArray(obj.tags)
      ? obj.tags
      : String(obj.tags || "")
          .split(/[,，]/)
          .filter(Boolean),
    source: file.name,
    createdAt: new Date().toISOString()
  };
  if (activeAssetKind === "modules") {
    Object.assign(item, defaultModuleProfile(item.name, item.domain, item.description));
    item.lifecycle = "candidate";
    item.reviewStatus = "pending";
    item.owner = "资产录入人";
  }
  return item;
}
function parseCsv(text, file) {
  var lines = text.split(/\r?\n/).filter(function (line) {
    return line.trim();
  });
  if (!lines.length) return [];
  var headers = lines[0].split(",").map(function (h) {
    return h.trim().replace(/^"|"$/g, "");
  });
  return lines.slice(1).map(function (line) {
    var cells = line.split(",").map(function (c) {
        return c.trim().replace(/^"|"$/g, "");
      }),
      obj = {};
    headers.forEach(function (h, i) {
      obj[h] = cells[i] || "";
    });
    return obj;
  });
}
function handleAssetFiles(files) {
  importQueue = [];
  var preview = document.getElementById("importPreview");
  preview.innerHTML = "";
  Promise.all(
    Array.from(files).map(function (file) {
      return file.text().then(function (text) {
        var ext = (file.name.split(".").pop() || "").toLowerCase(),
          rows = [];
        try {
          if (ext === "json") {
            var parsed = JSON.parse(text);
            rows = Array.isArray(parsed) ? parsed : [parsed];
          } else if (ext === "csv") rows = parseCsv(text, file);
          else {
            var heading = (text.match(/^#\s+(.+)$/m) || [])[1];
            rows = [
              {
                name: heading || file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
                description: text.slice(0, 800),
                source: file.name
              }
            ];
          }
        } catch (error) {
          rows = [
            {
              name: file.name + "（解析失败）",
              description: error.message,
              source: file.name,
              error: true
            }
          ];
        }
        rows.forEach(function (row, index) {
          if (!row.error) importQueue.push(makeAsset(row, index, file));
        });
        return {
          file: file,
          count: rows.filter(function (r) {
            return !r.error;
          }).length,
          error: rows.some(function (r) {
            return r.error;
          })
        };
      });
    })
  ).then(function (results) {
    results.forEach(function (result) {
      var line = document.createElement("div");
      line.className = "import-file";
      line.textContent = result.file.name + " · " + Math.ceil(result.file.size / 1024) + " KB";
      var status = document.createElement("span");
      status.className = "ok";
      status.textContent = result.error ? "解析失败" : result.count + " 条可导入";
      line.appendChild(status);
      preview.appendChild(line);
    });
  });
}
function renderAssetShelf() {
  var shelf = document.getElementById("assetShelfList");
  shelf.innerHTML = "";
  var items = [];
  appState.promptAssets.forEach(function (a) {
    items.push({ kind: "PROMPT", name: a.name, meta: a.version });
  });
  appState.skillAssets.forEach(function (a) {
    items.push({ kind: "SKILL", name: a.name, meta: Math.ceil((a.size || 0) / 1024) + " KB" });
  });
  if (!items.length) {
    shelf.innerHTML =
      '<div class="log-empty" style="padding:18px">尚未登记 Prompt 或 Skill 资产</div>';
    return;
  }
  items
    .slice()
    .reverse()
    .forEach(function (item) {
      var row = document.createElement("div");
      row.className = "asset-record";
      var kind = document.createElement("span"),
        name = document.createElement("span"),
        meta = document.createElement("span");
      kind.className = "asset-kind";
      kind.textContent = item.kind;
      name.textContent = item.name;
      meta.className = "meta";
      meta.textContent = item.meta;
      row.append(kind, name, meta);
      shelf.appendChild(row);
    });
}
function saveAssetModal() {
  if (activeAssetTab === "manual") {
    var name = document.getElementById("assetName").value.trim(),
      description = document.getElementById("assetDescription").value.trim();
    if (!name || !description) {
      showToast(
        activeAssetKind === "experts" ? "请填写专家姓名与职务简介。" : "请填写资产名称和内容摘要。"
      );
      return;
    }
    var idPrefix = activeAssetKind === "modules" ? "M" : activeAssetKind === "experts" ? "E" : "K";
    var item = {
      id: idPrefix + "-LOCAL-" + Date.now(),
      name: name,
      domain: document.getElementById("assetDomain").value.trim() || "综合",
      version:
        document.getElementById("assetVersion").value.trim() ||
        (ASSET_MODAL_COPY[activeAssetKind] || ASSET_MODAL_COPY.knowledge).defaultVersion,
      description: description,
      tags: document
        .getElementById("assetTags")
        .value.split(/[,，]/)
        .map(function (t) {
          return t.trim();
        })
        .filter(Boolean),
      source: "MANUAL",
      createdAt: new Date().toISOString()
    };
    if (activeAssetKind === "modules") {
      Object.assign(item, defaultModuleProfile(item.name, item.domain, item.description));
      item.lifecycle = "candidate";
      item.reviewStatus = "pending";
      item.owner = "资产录入人";
    }
    if (activeAssetKind === "experts") item.availability = "档期待确认";
    (activeAssetKind === "modules"
      ? appState.customModules
      : activeAssetKind === "experts"
        ? appState.customExperts
        : appState.customKnowledge
    ).push(item);
    logEvent(
      "success",
      "ASSET",
      null,
      "手工录入" +
        (activeAssetKind === "modules"
          ? "流程模组"
          : activeAssetKind === "experts"
            ? "专家档案"
            : "知识条目"),
      item.name
    );
  } else if (activeAssetTab === "import") {
    if (!importQueue.length) {
      showToast("请先选择并解析可导入文件。");
      return;
    }
    (activeAssetKind === "modules" ? appState.customModules : appState.customKnowledge).push.apply(
      activeAssetKind === "modules" ? appState.customModules : appState.customKnowledge,
      importQueue
    );
    logEvent(
      "success",
      "INGEST",
      null,
      "批量导入 " + importQueue.length + " 条资产",
      activeAssetKind
    );
  } else {
    var promptName = document.getElementById("promptAssetName").value.trim(),
      promptContent = document.getElementById("promptAssetContent").value.trim(),
      skill = document.getElementById("skillAssetFile").files[0];
    if (!promptName && !promptContent && !skill) {
      showToast("请填写 Prompt 或选择 Skill 包。");
      return;
    }
    if (promptName || promptContent)
      appState.promptAssets.push({
        id: "P-" + Date.now(),
        name: promptName || "未命名 Prompt",
        version: document.getElementById("promptAssetVersion").value.trim() || "v0.1",
        content: promptContent,
        scope: activeAssetKind,
        createdAt: new Date().toISOString()
      });
    if (skill)
      appState.skillAssets.push({
        id: "S-" + Date.now(),
        name: skill.name,
        type: skill.type || "application/octet-stream",
        size: skill.size,
        scope: activeAssetKind,
        status: "接口预留",
        createdAt: new Date().toISOString()
      });
    logEvent(
      "info",
      "ASSET",
      null,
      "登记 Prompt / Skill 接口资产",
      (promptName || "") + (skill ? " · " + skill.name : "")
    );
  }
  saveState();
  renderCustomAssets();
  applyResourceEdits();
  addResourceButtons();
  syncAllResourceButtons();
  closeAssetModal();
  // Prompt / Skill 登记（integration 页签）不产生候选模组，无需跳转候选库
  if (activeAssetKind === "modules" && activeAssetTab !== "integration") {
    activeModuleCategory = "全部";
    document.getElementById("moduleSearch").value = "";
    activateModuleShelf("candidate");
    showToast("模组已进入候选库，须经律师审定后发布。");
  } else if (activeAssetKind === "experts" && activeAssetTab === "manual")
    showToast("专家已加入网络，可在专家网络页加入当前任务。");
  else showToast("资产已保存并写入本地资产库。");
}

function initAssetIngestion() {
  document.getElementById("openModuleAssetBtn").addEventListener("click", function () {
    openAssetModal("modules");
  });
  document.getElementById("openKnowledgeAssetBtn").addEventListener("click", function () {
    openAssetModal("knowledge");
  });
  document.getElementById("closeAssetModal").addEventListener("click", closeAssetModal);
  document.getElementById("cancelAssetModal").addEventListener("click", closeAssetModal);
  document.getElementById("saveAssetBtn").addEventListener("click", saveAssetModal);
  document.getElementById("assetModal").addEventListener("click", function (e) {
    if (e.target === this) closeAssetModal();
  });
  document.querySelectorAll("[data-asset-tab]").forEach(function (b) {
    b.addEventListener("click", function () {
      switchAssetTab(b.dataset.assetTab);
    });
  });
  var fileInput = document.getElementById("assetFileInput"),
    drop = document.getElementById("assetDropZone");
  drop.addEventListener("click", function () {
    fileInput.click();
  });
  drop.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", function () {
    handleAssetFiles(fileInput.files);
  });
  ["dragenter", "dragover"].forEach(function (type) {
    drop.addEventListener(type, function (e) {
      e.preventDefault();
      drop.classList.add("drag");
    });
  });
  ["dragleave", "drop"].forEach(function (type) {
    drop.addEventListener(type, function (e) {
      e.preventDefault();
      drop.classList.remove("drag");
      if (type === "drop" && e.dataTransfer.files.length) handleAssetFiles(e.dataTransfer.files);
    });
  });
}
