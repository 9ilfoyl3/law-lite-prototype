// ============ Case Files Page JavaScript ============
// v2.35 分步内容常态化展示 + 一键清空（交互说明 v1.106）：按案件 localStorage 草稿（caseAssistant_stepDraft_${caseId}），签名=步骤序列+workflow+案字防两审串用；renderSteps 末尾自动保存、refreshStepsConfig 后恢复；取消切 tab 清空；新增清空按钮（二次确认）+只读隐藏
// v2.34 分步材料提示文案书面化（交互说明 v1.105）：原告身份证明/授权委托书/主要证据材料/一审民事判决书/上诉状·答辩状/证据材料；用户要求保留「笔录」不改庭审笔录
// v2.33 二审分步生成材料提示按业务口径调整（交互说明 v1.104）：基准表 stepMaterialHints 更新二审五步（原审查明认定/上诉人诉讼/被上诉人抗辩/争议焦点/事实认定）；一审仍由 v2.32 的 firstInstanceStepMaterialHints 覆盖 dispute/facts，两审互不串改
// v2.32 一审分步生成材料提示按业务口径调整（交互说明 v1.103）：新增 firstInstanceStepMaterialHints 覆盖一审四步原告/被告/争议焦点/事实认定；二审争议焦点、事实认定与一审共用 step id，按步骤序列 isSecondInstanceSteps() 分表隔离，民终提示不变
// v2.31 要件抽屉交互增强（V1.2.1 PRD 第八章）：1)一键生成取消整体加载遮罩，改为逐条错峰完成、每完成一条就地刷新该卡片（refreshElementItemDom），批量运行期间已答要件【编辑/重新生成/内容优化】全程可操作；2)未答要件新增单条【生成答案】按钮（generateSingleElementAnswer，含单条生成中指示）；3)标准/我的要件支持个案移除（removeElementFromCase，记录存 localStorage.caseElementsRemoved_${caseId}，仅本案生效不动后台模板与个人预设，答案/优化记录/勾选联动清理）；4)抽屉底部新增「恢复默认要件」入口（restoreDefaultElements，仅存在移除记录时显示）；5)mergeCaseElements/loadCaseElementsAll 加载时过滤已移除要件；6)移除 caseElementsLoading 整体遮罩相关逻辑
// v2.30 文书生成结果接入可复用文档编辑器：1)流式输出速度加快；2)流式输出期间禁用【文书精修】【重新配置】按钮，完成后启用；3)流式输出完成后右栏自动渲染 DocEditor，用户可直接编辑文书；4)保存/下载/精修均读取编辑器最新内容
// v2.29 本案要件内联编辑与生成联动优化：1)内联编辑区移除"修改答案"文字标签与 placeholder，仅保留文本框与保存/取消按钮；2)新增 hasExistingElementAnswers/collectExistingElementAnswers 辅助函数；3)generateByMaterial（一步生成）、compileSteps（分步生成编译）新增"已 AI 总结则默认引入"逻辑——caseElementsAnswers 存在任意要件答案时不再弹框，直接引入已生成要件答案并直接生成，友好提示告知；未做过 AI 总结时维持原弹框询问逻辑；4)compileSteps 要件范围同步用 mergeCaseElements 合并个案要件（与 generateByMaterial 一致）
// v2.28 本案要件答案操作升级（对齐分步生成步骤操作模式）：1)原"修改"按钮更名为"编辑"；2)新增"重新生成"按钮（regenerateElementAnswer，覆盖原答案）；3)新增"追问"按钮（followUpElement/submitElementFollowUp，多轮对话式追问，历史持久化到 caseElementsFollowUps/localStorage.caseElementsFollowUps_${caseId}）；4)移除答案区"AI 生成答案"文字标签，仅展示答案正文；5)三个操作按钮仅在已生成答案后出现
// v2.27 本案要件交互重构：1)删除要件项"问答/已答·查看"按钮；2)AI总结改为批量总结全部要件（无需勾选，自动全选并生成答案）；3)已答状态直接在要件项下方展示答案内容（绿色卡片 + AI生成答案标签 + 修改按钮）；4)新增 editElementAnswerInline/saveElementAnswerInline 内联编辑功能（替代原 openElementQaModal 弹窗）；5)清理 .case-elements-item-qa-btn CSS，新增 .case-elements-item-answer/.inline-edit-textarea 样式
// v2.26 本案要件抽屉优化：1)抽屉宽度 380px → 50vw（min-width 380px 兜底）；2)删除底部"关闭"按钮（头部 × 与遮罩点击仍可关闭）；3)新增"一键生成"按钮（紫色品牌色区分，原名"AI总结"V1.1.9 改名去技术术语），对已勾选要件批量生成答案，用户可在问答弹窗中修改（复用 generateMockElementAnswer，与生成文书弹框引入要件逻辑一致）
// v2.25 分步生成 tab 隐藏顶部"核心材料"提示条（分步每步独立选材料，与材料树全局勾选无关）
// v2.24 分步生成交互优化：1)一步生成"生成文书"按钮移到配置卡片外部（.step-start-actions）；2)选择材料后不再自动生成，由用户手动点击"生成本步"；3)waiting 状态步骤始终展示"直接输入"+"生成本步"按钮（去 stepGenerationStarted 限制）；4)新增 directInputStep/saveDirectInput 直接输入功能（手动输入内容保存为 done）；5)done 状态新增"追问"按钮（followUpStep/submitFollowUp），支持多轮对话式追问，历史持久化到 stepData.followUps；6)startStepGeneration 不再强制校验材料和自动生成第一步
// v2.23 UI 优化：一步生成配置区改为卡片样式（与分步生成一致，满宽）；移除一步生成"当前模型"展示及 step-view-header 标题；steps-list/steps-bottom-actions/step-start-actions 去 max-width 改 width:100%，与配置区同宽；refreshModelFromWorkflow 不再调用（HTML 已删除 modelSelect 元素，函数保留为 no-op 防报错）
// v2.22 材料解析状态展示（PRD 10章）：renderMaterialTree 仅展示 parseStatus==='success' 的文件；存在解析中/异常文件时顶部显示解析进度概览"共N个，已解析M个，异常K个"；监听 case-file-parse-updated 事件自动刷新材料树
// v2.21 V1.1 分步生成步骤序列硬编码：stepConfigsByOrg.court.judgment 改为 6 步固定清单（案件信息/原告诉请/被告答辩/争议焦点/事实认定/裁判结果），新增 inputs 依赖定义（source=material/prev_step/case_context，步骤4 争议焦点依赖前3步为选填）；同步将 step.title 字段引用改为 step.name；新增 updateStepsTabVisibility 仅裁判文书类型展示分步生成 Tab；renderStepGenConfig 文书类型下拉仅展示在 stepConfigsByOrg 中有配置的类型；新增 buildStepDependencyHintHtml 在步骤 body 顶部展示依赖状态提示条（无依赖/必填未完成红色阻止/可选未完成黄色警告/全部已完成蓝色信息）；必填依赖未完成时生成本步按钮置灰并在 generateSingleStepManually 入口加双保险校验
// v2.20 模型改为只读展示：模型由 workflow 的 modelId 决定（agentflow 平台镜像），新增 refreshModelFromWorkflow 在文书类型/生成方式/初始化/重新配置等时机刷新；onModelChange 置为 no-op；applyListGenParams/applyRegenerateConfig/reconfigWithLatestSnapshot 不再从 URL 或历史文书恢复模型
// v2.19 案件详情页分步生成与重新配置交互调整：① 去除【生成剩余步骤】按钮，新增每步【生成本步】按钮；② 新增 reconfigWithLatestSnapshot，重新配置默认回填最近一次历史文书快照（模型/类型/模板/指令/已选材料/生成方式）；③ regenerateStep 加 PRD 注释，登记递归重置之前步骤的逻辑（暂不实现）
// v2.18 workflow 匹配维度升级为案字+案由：getWorkflowByCaseWord/getMaterialWorkflowByCaseWord/getStepsConfigForDocType 调用补 cause 参数
// v2.17 workflow 区分分步型/材料型：分步生成 tab 仅匹配 step 型，材料生成 tab 新增 refreshMaterialWorkflow 匹配 material 型（用户侧不感知）
// v2.16 移除「我的模板」「我的指令」入口（迁移至案件列表页 cases.js）；清理 applyReadOnlyMode 中对应隐藏逻辑
// v2.14 指令标签优先读管理后台 adminPromptTemplates；模板渲染兼容对象结构
// v2.13 支持管理后台只读模式（?readonly=1）：隐藏编辑/删除/生成按钮
// v2.12 材料生成【生成文书】按钮在未选材料或未选文书类型时置灰禁用

// ===== 分步内容草稿本地持久化（v2.35 / 交互说明 v1.106） =====
// 按案件存 localStorage，模拟服务端「按用户+案件存草稿」。真实系统改服务端存储即可。
// 结构: { signature, savedAt, stepStates, expandedStepIndex, steps: { [stepId]: { items, materials:[fileId], followUps, originalItems, genMethod } } }
// signature = 步骤 id 序列 + workflowId + 案字；不匹配（换流程/换案字）则不恢复，避免一审/二审内容串用。
const STEP_DRAFT_KEY_PREFIX = 'caseAssistant_stepDraft_';

function getStepDraftKey() {
    return STEP_DRAFT_KEY_PREFIX + (caseId || '');
}

function getStepDraftSignature() {
    const ids = (stepsConfig || []).map(s => s.id).join('|');
    const caseWord = (typeof extractCaseWordFromCaseNumber === 'function') ? extractCaseWordFromCaseNumber() : '';
    return `${ids}@@${stepWorkflowId || ''}@@${caseWord || ''}`;
}

// 是否有可持久化的实质内容（任一步有生成文本 / 已选材料 / 完成态）
function hasStepDraftContent() {
    if (!caseId || !(stepsConfig || []).length) return false;
    const hasState = (stepStates || []).some(st => st === 'done' || st === 'current');
    if (hasState) return true;
    return stepsConfig.some(s => {
        const d = stepData[s.id];
        if (!d) return false;
        return (d.items && d.items.length > 0) || (d.materials && d.materials.size > 0);
    });
}

// 落盘：Set 类型 materials 转数组，保留优化记录/原内容快照/手动输入标记
function saveStepDraft() {
    if (isReadOnly || !caseId || !(stepsConfig || []).length) return;
    if (!hasStepDraftContent()) return;  // 空内容不写，避免覆盖已有草稿
    try {
        const steps = {};
        stepsConfig.forEach(s => {
            const d = stepData[s.id];
            if (!d) return;
            steps[s.id] = {
                items: Array.isArray(d.items) ? d.items.slice() : [],
                materials: d.materials ? [...d.materials] : [],
                ...(d.followUps ? { followUps: d.followUps } : {}),
                ...(d.originalItems ? { originalItems: d.originalItems } : {}),
                ...(d.genMethod ? { genMethod: d.genMethod } : {})
            };
        });
        const payload = {
            signature: getStepDraftSignature(),
            savedAt: Date.now(),
            stepStates: (stepStates || []).slice(),
            expandedStepIndex: expandedStepIndex,
            steps
        };
        localStorage.setItem(getStepDraftKey(), JSON.stringify(payload));
    } catch (e) { /* 存储失败静默降级，不影响生成流程 */ }
}

// 恢复：仅当签名匹配当前步骤序列/流程/案字时生效；Set 从数组还原
// 返回 true 表示恢复成功（调用方据此可跳过后续初始化）
function restoreStepDraft() {
    if (isReadOnly || !caseId || !(stepsConfig || []).length) return false;
    try {
        const raw = localStorage.getItem(getStepDraftKey());
        if (!raw) return false;
        const draft = JSON.parse(raw);
        if (!draft || draft.signature !== getStepDraftSignature()) return false;
        if (!draft.steps || !Array.isArray(draft.stepStates) || draft.stepStates.length !== stepsConfig.length) return false;

        stepData = {};
        stepsConfig.forEach(s => {
            const d = draft.steps[s.id];
            stepData[s.id] = {
                items: d && Array.isArray(d.items) ? d.items.slice() : [],
                materials: new Set(d && Array.isArray(d.materials) ? d.materials : []),
                ...(d && d.followUps ? { followUps: d.followUps } : {}),
                ...(d && d.originalItems ? { originalItems: d.originalItems } : {}),
                ...(d && d.genMethod ? { genMethod: d.genMethod } : {})
            };
        });
        stepStates = draft.stepStates.slice();
        if (typeof draft.expandedStepIndex === 'number' && draft.expandedStepIndex >= 0 && draft.expandedStepIndex < stepsConfig.length) {
            expandedStepIndex = draft.expandedStepIndex;
        }
        return true;
    } catch (e) { return false; }
}

// 清空：删除草稿并重渲染为空白步骤序列（二次确认在调用方）
function clearStepDraft() {
    if (guardReadOnly('clearStepDraft')) return;
    if (!hasStepDraftContent()) {
        showNotification('暂无分步内容可清空', 'info');
        return;
    }
    if (!confirm('确认清空本案分步生成内容？各步骤的生成文本、已选材料与优化记录都将清除，且不可恢复。')) return;
    try { localStorage.removeItem(getStepDraftKey()); } catch (e) { /* ignore */ }
    stepData = {};
    stepStates = stepsConfig.map(() => 'waiting');
    expandedStepIndex = 0;
    renderSteps();
    updateStepDraftBar();
    showNotification('分步内容已清空', 'success');
}

// 顶部草稿条显隐与文案（有内容才显示清空按钮）
function updateStepDraftBar() {
    const bar = document.getElementById('stepDraftBar');
    if (!bar) return;
    if (isReadOnly || !hasStepDraftContent()) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    const stampEl = document.getElementById('stepDraftStamp');
    if (stampEl) {
        let text = '已自动保存上次生成内容';
        try {
            const raw = localStorage.getItem(getStepDraftKey());
            if (raw) {
                const t = JSON.parse(raw).savedAt;
                if (t) text += ' · ' + new Date(t).toLocaleString('zh-CN', { hour12: false });
            }
        } catch (e) { /* ignore */ }
        stampEl.textContent = text;
    }
}

// ===== 全局变量 =====
let caseId = '';
let isReadOnly = false; // 只读模式（管理后台查看案件）
let caseItem = null;
let org = 'court';
let currentGenMethod = 'material';          // 当前生成方式
let selectedMaterialIds = new Set();       // 左栏选中的材料
let historyDocMaterials = [];              // V1.3.38 / v1.89: 虚拟文书材料（历史文书 + AI问答笔记，不写回 caseItem.files）
let stepData = {};                          // 分步生成的数据 { stepId: { items, materials } }
let stepStates = [];                        // 每步状态: waiting/current/done
let stepsConfig = [];                       // 步骤配置
let expandedStepIndex = 0;                  // 当前展开的分步面板索引
let isGenerating = false;                   // 是否正在生成中
// v1.46 链 D: 移除 stepGenerationStarted 状态——分步生成视图直接展示步骤序列，无「开始生成」按钮
let resultContent = '';                     // 右栏结果内容HTML
let resultEditContent = '';                 // 右栏编辑模式内容
let lastSavedVersionId = '';                // 最近保存的文书版本ID（用于精修跳转）
let resultDocEditor = null;                 // 右栏文档编辑器实例
// 清单第5项：文书排版——docFormatted 是否已套用全量格式；docFormatState: idle/formatting/done
let docFormatted = false;
let docFormatState = 'idle';
// 对齐实际系统：生成结果信息条（文书名称 / 将保存的版本号）
let resultDocTitle = '';
let resultDocVersionNo = 1;
let pendingUploadFiles = [];
let pendingElementConfirmCallback = null;   // 要素确认回调（V1.2：指向抽屉生成模式的确认回调）
let currentEditingStepId = null;            // 当前正在编辑材料的步骤ID
let matWorkflowId = '';                     // V1.3 A7: 一步生成选中的 workflow id
let stepWorkflowId = '';                    // V1.3 A7: 分步生成选中的 workflow id
// V1.3.29 A36: 表单首项的「文书类型」选中值（'' = 通用；与所选 workflow 的 domain 一致）
// null = 尚未初始化：首次渲染时取第一个具名类型，避免打开页面就停在「通用」只看得到兜底流程；
// 用户一旦显式选过（含选「通用」）就固化为字符串，不再被重置。
let matDocType = null;
let stepDocType = null;
let stepTemplate = '';                      // 分步生成视图中的文书模板
let stepRequirement = '';                   // 分步生成视图中的指令

// ===== 每步材料选择建议（写死） =====
// v2.32 / 交互说明 v1.103：新增一审（民初）专用提示表。
// 一审的 dispute / facts 与二审共用 step id，故按当前步骤序列（是否为二审）分别取表，
// 避免把一审口径串到民终的「争议焦点 / 事实认定」两步。
// v2.33：二审五步文案直接更新在下方基准表 stepMaterialHints（原审查明认定/上诉人诉讼/被上诉人抗辩/dispute/facts），
// 一审命中同 id 时由 firstInstanceStepMaterialHints 覆盖，互不串改。
const stepMaterialHints = {
    plaintiff: '建议选择起诉状、原告证据清单、原告身份证明、授权委托书等',
    defendant: '建议选择答辩状、被告证据清单、被告身份证明、质证意见等',
    // v2.34: 二审口径书面化（"上诉/答辩"→"上诉状/答辩状"、"证据"→"证据材料"），一审由覆盖表兜底
    dispute: '建议选择上诉状、答辩状、笔录等',
    facts: '建议选择上诉状、答辩状、笔录、证据材料等',
    verdict: '建议选择证据材料、庭审笔录、法律意见书、调解记录等',
    // 民终（二审）专属步骤（v2.34 / 交互说明 v1.105：文案书面化，保留"笔录"口径）
    originalReview: '建议选择一审民事判决书等',
    appellant: '建议选择上诉状、变更上诉请求、笔录等',
    appellee: '建议选择答辩状、补充答辩状、笔录等',
    trialFocus: '建议选择起诉状、答辩状、证据清单、争议焦点整理等',
    questions: '建议选择庭审笔录、证据材料、争议焦点整理等',
    notes: '建议选择庭审安排、当事人信息、程序性文书等',
    execItems: '建议选择执行申请书、生效裁判文书、执行依据等',
    assets: '建议选择财产查控材料、被执行人财产申报表等',
    measures: '建议选择执行裁定书、查封扣押材料、执行笔录等',
    execResult: '建议选择执行款物收据、结案报告、终结执行裁定书等',
    crimeFacts: '建议选择起诉意见书、犯罪嫌疑人供述、被害人陈述、证人证言等',
    evidence: '建议选择证据材料、鉴定意见、勘验笔录、搜查笔录等',
    lawApply: '建议选择起诉意见书、法律条文、类案检索报告等',
    conclusion: '建议选择全案材料、审查报告、量刑建议书等',
    applicant: '建议选择行政复议申请书、申请人身份证明、原行政行为材料等',
    respondent: '建议选择答复书、被申请人身份证明、原行政行为依据材料等',
    decision: '建议选择行政复议申请书、答复书、证据材料、法律依据等'
};

// 一审（民初）专用提示表（v2.32 / 交互说明 v1.103）：业务按实际办案口径确认后的四步材料。
// 仅覆盖一审四步；二审命中同 id 的步骤仍走 stepMaterialHints 原表。
const firstInstanceStepMaterialHints = {
    plaintiff: '建议选择起诉状、原告身份证明、授权委托书等',
    defendant: '建议选择答辩状、笔录、补充答辩意见等',
    dispute: '建议选择答辩状、起诉状、笔录等',
    facts: '建议选择答辩状、起诉状、笔录、主要证据材料等'
};

// 当前步骤序列是否为二审：以步骤 id 判定（二审首步为 originalReview / 含 appellant 等专属 id）。
// 用步骤 id 而非案字，避免案字缺失或改动时提示串审级。
function isSecondInstanceSteps() {
    return (stepsConfig || []).some(s => s.id === 'originalReview' || s.id === 'appellant' || s.id === 'appellee');
}

// ===== 分步生成步骤序列（V1.1 硬编码） =====
// v2.21 按会议调整：步骤序列硬编码前端，不依赖 agentflow SSE 动态返回
// 数据结构: {id, name, apiId, inputs: [{field, required, source}], manualOnly?}
//   - source: 'material'=该步已选材料 / 'prev_step'=前序步骤输出 / 'case_context'=案件上下文
//   - manualOnly: true 表示仅支持直接输入（合规要求，不调用 AI 生成）
//   - V1.1 分步生成仅裁判文书（judgment），其他文书类型不展示分步生成 Tab
//   - judgment 按案件阶段分组：first=一审（5 步），second=二审（6 步）
//     由 case-data.js 的 resolveStepsByCaseStage(entry, caseStage) 解析
// v1.45 链 C: 由"按案字判断"改为"按案件阶段判断"，案件阶段由案字按映射推导（V1.3.22 A29 起无用户可见阶段选择器，案字缺失时用户经案字补全行选择）
const stepConfigsByOrg = {
    court: {
        // 裁判文书分步生成（按案件阶段区分一审/二审）
        judgment: {
            // 一审（民初/刑初/行初）：5 步
            'first': [
                {
                    id: 'plaintiff', name: '原告诉请', apiId: 'wf-step-plaintiff',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        { field: 'caseContext', required: true, source: 'case_context' }
                    ]
                },
                {
                    id: 'defendant', name: '被告抗辩', apiId: 'wf-step-defendant',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        { field: 'caseContext', required: true, source: 'case_context' }
                    ]
                },
                {
                    id: 'dispute', name: '争议焦点', apiId: 'wf-step-dispute',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        // 可选依赖前 2 步返回内容（步骤1+2），为空时允许执行
                        { field: 'prevStep_plaintiff', required: false, source: 'prev_step', fromStep: 'plaintiff' },
                        { field: 'prevStep_defendant', required: false, source: 'prev_step', fromStep: 'defendant' }
                    ]
                },
                {
                    id: 'facts', name: '事实认定', apiId: 'wf-step-facts',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        // 必填依赖步骤3 返回内容
                        { field: 'prevStep_dispute', required: true, source: 'prev_step', fromStep: 'dispute' }
                    ]
                },
                {
                    id: 'verdict', name: '裁判结果', apiId: 'wf-step-verdict',
                    // 合规要求：裁判方向属法官主观意识，仅支持直接输入，不调用 AI 生成
                    manualOnly: true,
                    inputs: []
                }
            ],
            // 二审（民终/刑终/行终）：6 步
            'second': [
                {
                    id: 'originalReview', name: '原审查明认定', apiId: 'wf-step-original-review',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        { field: 'caseContext', required: true, source: 'case_context' }
                    ]
                },
                {
                    id: 'appellant', name: '上诉人诉讼', apiId: 'wf-step-appellant',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        { field: 'caseContext', required: true, source: 'case_context' }
                    ]
                },
                {
                    id: 'appellee', name: '被上诉人抗辩', apiId: 'wf-step-appellee',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        { field: 'caseContext', required: true, source: 'case_context' }
                    ]
                },
                {
                    id: 'dispute', name: '争议焦点', apiId: 'wf-step-dispute',
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        // 可选依赖前 3 步返回内容（步骤1+2+3），为空时允许执行
                        { field: 'prevStep_originalReview', required: false, source: 'prev_step', fromStep: 'originalReview' },
                        { field: 'prevStep_appellant', required: false, source: 'prev_step', fromStep: 'appellant' },
                        { field: 'prevStep_appellee', required: false, source: 'prev_step', fromStep: 'appellee' }
                    ]
                },
                {
                    id: 'facts', name: '事实认定', apiId: 'wf-step-facts',
                    // 二审事实认定：既支持材料生成，也支持直接输入
                    allowDirectInput: true,
                    inputs: [
                        { field: 'materials', required: true, source: 'material' },
                        // 必填依赖步骤4 返回内容
                        { field: 'prevStep_dispute', required: true, source: 'prev_step', fromStep: 'dispute' }
                    ]
                },
                {
                    id: 'verdict', name: '裁判结果', apiId: 'wf-step-verdict',
                    // 合规要求：裁判方向属法官主观意识，仅支持直接输入，不调用 AI 生成
                    manualOnly: true,
                    inputs: []
                }
            ]
        }
        // 其他文书类型（trial/execution 等）V1.1 不配置分步序列（不展示分步生成 Tab）
    }
    // 检察院/司法局 V1.1 分步生成暂不配置（后续场景扩展时复制模块改代码）
};

// ===== 工具函数 =====
function getUrlParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name) || '';
}

/**
 * 应用只读模式（管理后台查看案件）
 * - 给 body 加 readonly-mode class，由 CSS 控制批量隐藏
 * - 在头部插入「只读模式」徽章
 * - 禁用上传/删除/重命名/生成等操作入口
 */
function applyReadOnlyMode() {
    document.body.classList.add('readonly-mode');

    // 头部插入只读徽章
    const headerRight = document.querySelector('.detail-header-right');
    if (headerRight) {
        const badge = document.createElement('span');
        badge.className = 'readonly-badge';
        badge.innerHTML = '<i class="fas fa-lock"></i> 只读模式';
        badge.style.cssText = 'display:inline-flex;align-items:center;gap:4px;padding:4px 10px;background:#fef3c7;color:#92400e;border-radius:12px;font-size:12px;font-weight:500;margin-right:8px;';
        headerRight.insertBefore(badge, headerRight.firstChild);
    }

    // 隐藏材料树工具栏的「全选」「删除」按钮
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (selectAllBtn) selectAllBtn.style.display = 'none';
    const batchDeleteBtn = document.getElementById('batchDeleteBtn');
    if (batchDeleteBtn) batchDeleteBtn.style.display = 'none';

    // 隐藏生成视图的「生成文书」「确认并编译文书」按钮
    const matGenerateBtn = document.getElementById('matGenerateBtn');
    if (matGenerateBtn) matGenerateBtn.style.display = 'none';
    // v1.46 链 D: startStepsBtn 已移除
    const compileStepsBtn = document.getElementById('compileStepsBtn');
    if (compileStepsBtn) compileStepsBtn.style.display = 'none';

    // 禁用模型选择器、文书类型/模板下拉、指令 textarea
    const modelSelect = document.getElementById('modelSelect');
    if (modelSelect) modelSelect.disabled = true;
    const docTypeSelect = document.getElementById('docTypeSelect');
    if (docTypeSelect) docTypeSelect.disabled = true;
    const docTemplateSelect = document.getElementById('docTemplateSelect');
    if (docTemplateSelect) docTemplateSelect.disabled = true;
    const requirementInput = document.getElementById('requirementInput');
    if (requirementInput) requirementInput.disabled = true;

    // v1.91: 隐藏顶部工具栏「AI 精修」「自动排版」「重新配置」「保存」（保留「下载」）
    // 原代码引用的 saveResultBtn 早已不存在，本版顺手对齐实际 DOM id
    ['resultRefineBtn', 'caseDocFormatBtn', 'resultReconfigBtn', 'resultSaveBtnTop'].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) btn.style.display = 'none';
    });

    console.log('[case-files] 已进入只读模式（管理后台查看）');
}

// 只读模式下拦截操作入口
function guardReadOnly(action) {
    if (isReadOnly) {
        showNotification('只读模式下不支持此操作', 'warning');
        return true; // 已拦截
    }
    return false;
}

function goBack() {
    window.location.href = 'cases.html';
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ===== 页面初始化 =====
document.addEventListener('DOMContentLoaded', function() {
    initPage();
});

function initPage() {
    // v1.92: AI问答独立页也引入本文件复用函数库，但不初始化详情页 DOM
    if (!document.getElementById('caseName')) return;
    caseId = getUrlParam('caseId');
    if (!caseId) {
        showNotification('未指定案件 ID', 'error');
        return;
    }

    // 只读模式判断（管理后台查看案件）
    isReadOnly = getUrlParam('readonly') === '1';

    currentBusiness = localStorage.getItem('currentBusiness') || 'court';
    const result = findCaseById(caseId);
    if (!result) {
        showNotification('案件不存在', 'error');
        return;
    }
    org = result.org;
    caseItem = result.caseItem;
    currentBusiness = org;

    // 渲染头部信息
    document.getElementById('caseName').textContent = caseItem.caseName || caseItem.caseNumber || '案件材料';
    document.getElementById('caseNumber').textContent = caseItem.caseNumber || '-';

    // 应用只读模式
    if (isReadOnly) applyReadOnlyMode();

    // v2.21: 控制分步生成 Tab 可见性（仅当前业务系统在 stepConfigsByOrg 中有配置时才显示）
    updateStepsTabVisibility();

    // 初始化生成方式
    initMaterialGen();
    initStepsGen();

    // 渲染材料树
    renderMaterialTree();

    // v2.32: 续接未完成的 mock 解析（页面刷新/切页中断的 parsing 文件）
    (caseItem.files || []).forEach(f => {
        if (f.parseStatus === 'parsing') startMockParsing(caseId, f.id);
    });
    // v2.32/V1.3.21 A28: 渲染案件信息解析提示条（解析中浅蓝 / 重写提取浅蓝 / 待确认浅黄+重写提取/手动编辑/关闭）
    renderCaseInfoParseAlert();

    // v1.36: 监听文件解析状态更新事件，自动刷新材料树（mock 解析完成后触发）
    window.addEventListener('case-file-parse-updated', function(e) {
        if (e.detail && e.detail.caseId === caseId) {
            renderMaterialTree();
            updateAllSelectedCounts();
            renderCaseInfoParseAlert();  // v2.32: 解析状态变化时同步刷新提示条
        }
    });

    // 初始化列宽拖拽调节
    initColResizer();

    // 初始化已选材料提示
    updateAllSelectedCounts();

    // 若从「重新生成」跳转回来，恢复历史文书配置
    applyRegenerateConfig();

    // v1.37: 历史文书按钮置灰逻辑（任务 4.3）
    updateHistoryDocsBtnState();

    // v2.24 (任务 8.6 / 9.4): 加载本案要件缓存与持久化数据，刷新入口按钮数字
    loadCaseElementsAll();
    refreshCaseElementsEntryCount();

    // V1.2.4: 进入详情页即后台异步预生成法条（不占用用户动作），刷新「本案法条」入口
    initCaseLaws();

    // v1.92: 接收 AI问答独立页【生成文书】带回的沉淀提示（要件/笔记已自行落盘，这里只提示一次）
    try {
        const aiCtx = JSON.parse(sessionStorage.getItem('aiChatGenContext') || 'null');
        sessionStorage.removeItem('aiChatGenContext');
        if (aiCtx && aiCtx.caseId === caseItem.id && aiCtx.savedCount > 0) {
            setTimeout(function () {
                showNotification('已带入 ' + aiCtx.savedCount + ' 条 AI 问答沉淀，可直接生成文书', 'info', 3500);
            }, 400);
        }
    } catch (e) {}

    // 监听 ESC 关闭弹窗
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            if (document.getElementById('uploadModal').classList.contains('show')) {
                closeUploadModal();
            }
            if (document.getElementById('preElementConfirmModal').classList.contains('show')) {
                closePreElementConfirmModal();
            }
            if (document.getElementById('materialSelectorDialog').classList.contains('show')) {
                closeMaterialSelector();
            }
            // v2.24: 抽屉与问答弹窗的 ESC 关闭
            if (document.getElementById('elementQaModal').classList.contains('show')) {
                closeElementQaModal();
            } else if (caseElementsDrawerOpen) {
                closeElementsDrawer();
            }
            // V1.2.4: 本案法条抽屉 ESC 关闭
            if (caseLawsDrawerOpen) {
                closeLawsDrawer();
            }
            // V1.2.5: 法条库弹窗 ESC 关闭
            const lawLibModal = document.getElementById('lawLibraryModal');
            if (lawLibModal && lawLibModal.classList.contains('show')) {
                closeLawLibraryModal();
            }
            // V1.3.18 A24: AI问答抽屉 ESC 关闭
            if (aiChatDrawerOpen) {
                closeAiChatDrawer();
            }
        }
    });

    // 点击其他区域关闭材料行「更多」菜单
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.material-more-wrap')) {
            document.querySelectorAll('.material-more-menu.show').forEach(m => m.classList.remove('show'));
        }
        // v1.91: 点击案件资料下拉外部时收起
        if (!e.target.closest('#caseDataDropdown')) closeCaseDataDropdown();
    });

    // 上传区域拖拽支持
    const uploadZone = document.getElementById('uploadZone');
    if (uploadZone) {
        uploadZone.addEventListener('dragover', function(e) {
            e.preventDefault();
            this.classList.add('dragover');
        });
        uploadZone.addEventListener('dragleave', function(e) {
            e.preventDefault();
            this.classList.remove('dragover');
        });
        uploadZone.addEventListener('drop', function(e) {
            e.preventDefault();
            this.classList.remove('dragover');
            if (e.dataTransfer && e.dataTransfer.files.length) {
                pendingUploadFiles = [...e.dataTransfer.files];
                renderUploadList();
            }
        });
    }

    // 处理从案件列表页点击「生成文书」进入的自动触发生成流程
    // v2.23 (任务 9.1): 优先读 sessionStorage，兼容旧 URL 参数
    let listGenConfig = null;
    try {
        const cfgStr = sessionStorage.getItem('listGenConfig');
        if (cfgStr) {
            listGenConfig = JSON.parse(cfgStr);
            // 校验 caseId 匹配
            if (listGenConfig.caseId !== caseItem.id) listGenConfig = null;
        }
    } catch (e) { listGenConfig = null; }

    const urlSource = getUrlParam('source');
    const autoGen = getUrlParam('autoGen');
    const autoIntroduceElements = getUrlParam('autoIntroduceElements');

    if (listGenConfig && listGenConfig.autoGen) {
        // sessionStorage 方式（v2.23）
        applyListGenConfig(listGenConfig);
        // 默认使用全部材料
        selectedMaterialIds = new Set((caseItem.files || []).map(f => f.id));
        renderMaterialTree();
        updateAllSelectedCounts();
        // 预填完成后清除 sessionStorage（避免重复预填）
        sessionStorage.removeItem('listGenConfig');
        // 延迟触发以确保 DOM 就绪
        setTimeout(() => {
            if (listGenConfig.autoIntroduceElements) {
                autoGenerateWithAllElements();
            } else {
                generateByMaterial();
            }
        }, 100);
    } else if (urlSource === 'list' && autoGen === '1') {
        // 兼容旧 URL 参数方式
        applyListGenParams();
        selectedMaterialIds = new Set((caseItem.files || []).map(f => f.id));
        renderMaterialTree();
        updateAllSelectedCounts();
        setTimeout(() => {
            if (autoIntroduceElements === '1') {
                autoGenerateWithAllElements();
            } else {
                generateByMaterial();
            }
        }, 100);
    }

    // 清单第5项：初始化「文书排版」按钮状态（无文书时置灰）
    updateDocFormatBtnState();
}

// ===== v2.32 / V1.3.21 A28: 案件信息解析提示条（PRD 第九章） =====
// 状态 1 解析中：浅蓝「正在从材料中提取案件信息」，无按钮
// 状态 2 重写提取中：浅蓝「正在重新提取案件信息，请稍候…」，无按钮
// 状态 3 待确认：浅黄「案件信息已提取，请确认是否准确」+【重写提取】【手动编辑】+ 关闭按钮（关闭后不再提示）
// V1.3.21 A28: 重写提取进行中标记（模块级暂存，不落案件数据，刷新后自动复位）
let rewriteExtracting = false;
let rewriteExtractTimer = null;
const CASE_INFO_ALERT_DISMISS_KEY = 'caseInfoParseAlertDismissed';

function renderCaseInfoParseAlert() {
    const alertEl = document.getElementById('caseInfoParseAlert');
    if (!alertEl || !caseItem) return;

    // V1.3.21 A28: 【重写提取】进行中
    if (rewriteExtracting) {
        alertEl.className = 'case-info-parse-alert parsing';
        alertEl.innerHTML = `
            <div class="parse-alert-text">
                <i class="fas fa-spinner fa-spin"></i>
                <span>正在重新提取案件信息，请稍候…</span>
            </div>`;
        alertEl.style.display = 'flex';
        return;
    }

    const stats = getCaseParseStats(caseItem);
    if (stats.parsing > 0) {
        alertEl.className = 'case-info-parse-alert parsing';
        alertEl.innerHTML = `
            <div class="parse-alert-text">
                <i class="fas fa-info-circle"></i>
                <span>正在从材料中提取案件信息</span>
            </div>`;
        alertEl.style.display = 'flex';
        return;
    }
    if (caseItem.firstParsePending && stats.total > 0) {
        // V1.3.21 A28: 用户曾点击关闭 → 静默完成确认（等效【信息无误】），不再打扰
        if (localStorage.getItem(CASE_INFO_ALERT_DISMISS_KEY) === '1') {
            caseItem.firstParsePending = false;
            delete caseItem.parseResult;
            caseItem.updatedAt = new Date().toISOString().split('T')[0];
            saveBusinessSystems();
            alertEl.style.display = 'none';
            return;
        }
        alertEl.className = 'case-info-parse-alert confirm';
        alertEl.innerHTML = `
            <div class="parse-alert-text">
                <i class="fas fa-exclamation-triangle"></i>
                <span>案件信息已提取，请确认是否准确；如需调整可重新提取或手动编辑</span>
            </div>
            <div class="parse-alert-actions">
                <button class="parse-alert-action" onclick="rewriteCaseInfoExtract()">重写提取</button>
                <button class="parse-alert-action ghost" onclick="gotoEditCaseInfo()">手动编辑</button>
            </div>
            <button type="button" class="parse-alert-close" onclick="dismissCaseInfoParseAlert()" title="关闭，下次不再提示"><i class="fas fa-times"></i></button>`;
        alertEl.style.display = 'flex';
        return;
    }
    alertEl.style.display = 'none';
}

// v2.32/V1.3.21 A28: 提示条【手动编辑】→ 在当前详情页内直接弹出编辑弹框（V1.2.10），不再跳列表页
// 保存后回调：刷新提示条 + 案件信息（案号/案字/案由等）+ 标题栏
function gotoEditCaseInfo() {
    openCaseEditDialog(caseId, {
        onSaved: function (item) {
            // V1.2.2 编辑保存后即完成信息确认，重新渲染提示条（会因 firstParsePending=false 而隐藏）
            renderCaseInfoParseAlert();
            // 刷新案件信息显示（标题栏、案号等）
            if (item) {
                const nameEl = document.getElementById('caseName');
                if (nameEl) nameEl.textContent = item.caseName || item.caseNumber || '案件材料';
                const numEl = document.getElementById('caseNumber');
                if (numEl) numEl.textContent = item.caseNumber || '-';
            }
        }
    });
}

// V1.3.21 A28: 提示条【重写提取】——重新生成 mock 识别结果（parseResult）并回到待确认态
// 不重跑材料文件解析（文件解析状态保持不变，由 startMockParsing 管理）
function rewriteCaseInfoExtract() {
    if (!caseItem || rewriteExtracting) return;
    rewriteExtracting = true;
    renderCaseInfoParseAlert();
    const firstFile = (caseItem.files || [])[0];
    const fileName = (firstFile && firstFile.name) || caseItem.caseName || '';
    rewriteExtractTimer = setTimeout(function () {
        rewriteExtracting = false;
        caseItem.parseResult = generateMockParseResult(fileName);
        caseItem.firstParsePending = true;
        saveBusinessSystems();
        renderCaseInfoParseAlert();
        showNotification('案件信息已重新提取，请确认', 'success');
    }, 1800 + Math.floor(Math.random() * 1200));
}

// V1.3.21 A28: 提示条关闭按钮——本次视为已确认（等效【信息无误】），并记录 localStorage 永久不再提示
function dismissCaseInfoParseAlert() {
    try { localStorage.setItem(CASE_INFO_ALERT_DISMISS_KEY, '1'); } catch (e) { /* 忽略存储异常 */ }
    if (caseItem) {
        caseItem.firstParsePending = false;
        delete caseItem.parseResult;
        caseItem.updatedAt = new Date().toISOString().split('T')[0];
        saveBusinessSystems();
    }
    renderCaseInfoParseAlert();
    showNotification('已关闭，后续不再提示', 'success');
}

// v2.23 (任务 9.1): 应用 sessionStorage 中的生成配置
function applyListGenConfig(cfg) {
    // V1.3 A7: 文书类型维度已移除，按 config.workflowId（旧数据按 docType 映射）选中流程
    if (cfg.workflowId || cfg.docType) {
        selectMaterialWorkflow(cfg.workflowId || defaultMaterialWorkflowIdForDocType(cfg.docType), false);
    }
    const templateSelect = document.getElementById('matTemplate');
    if (templateSelect && cfg.template) {
        const templates = getDocTypeTemplateOptions(matDocType);
        if (templates[cfg.template]) {
            templateSelect.value = cfg.template;
        }
    }
    const requirementTextarea = document.getElementById('matRequirement');
    if (requirementTextarea && cfg.requirement) {
        requirementTextarea.value = cfg.requirement;
    }
    // V1.3.22 A29: 案件阶段不再作为用户可见选择项传递（详情页按案字自动判定阶段）
    syncStepConfigFromMaterial();
    // 自动定位到一步生成 Tab（默认已在一步生成，确保激活）
    document.querySelectorAll('.gen-tab').forEach(t => t.classList.toggle('active', t.dataset.method === 'material'));
    document.getElementById('panel-main').classList.add('active');
    document.getElementById('panel-steps').classList.remove('active');
    currentGenMethod = 'material';
}

// 应用从案件列表页传入的生成参数
function applyListGenParams() {
    // v2.20: 模型由 workflow 决定，不再从 URL 读取 model 参数
    const docType = getUrlParam('docType');
    const template = getUrlParam('template');
    const requirement = getUrlParam('requirement');

    // V1.3 A7: 文书类型维度已移除，按 docType 映射默认流程
    if (docType) {
        selectMaterialWorkflow(defaultMaterialWorkflowIdForDocType(docType), false);
    }

    const templateSelect = document.getElementById('matTemplate');
    if (templateSelect && template) {
        const templates = getDocTypeTemplateOptions(matDocType);
        if (templates[template]) {
            templateSelect.value = template;
        }
    }

    const requirementTextarea = document.getElementById('matRequirement');
    if (requirementTextarea && requirement) {
        requirementTextarea.value = requirement;
    }

    syncStepConfigFromMaterial();
}

// ===== 左栏 - 材料树 =====
// V1.3.38 / v1.89: 文书版本映射为虚拟材料（只读来源，不写回 caseItem.files，刷新后仍在）
// v1.89: 按 source 分流——AI问答存入的版本进「AI问答笔记」，其余进「历史文书」，两文件夹互斥
function refreshHistoryDocMaterials() {
    if (typeof caseItem === 'undefined' || !caseItem) { historyDocMaterials = []; return; }
    const docTypes = (typeof getCurrentDocTypes === 'function') ? getCurrentDocTypes() : {};
    historyDocMaterials = getAllDocumentVersions(caseItem.id).map(v => {
        const name = (v.config && v.config.workflowName) || docTypes[v.docType]?.name || '法律文书';
        const versionNo = v.versionTotal - v.versionIndex + 1;
        const isAiNote = v.source === 'ai_chat';
        return {
            id: `histdoc_${v.versionId}`,
            name: `${name}_v${versionNo}.txt`,
            category: isAiNote ? 'AI问答笔记' : '历史文书',
            parseStatus: 'success',
            ocrStatus: 'done',
            estimatedTokens: Math.max(1, (v.content || '').length),
            updatedAt: v.createdAt,
            versionId: v.versionId,
            isHistoryDoc: true
        };
    });
}

// V1.3.38: 材料全集 = 案件材料 + 历史文书虚拟材料（供渲染、全选、生成上下文共用）
function getAllMaterials() {
    return [...((caseItem && caseItem.files) || []), ...historyDocMaterials];
}

function renderMaterialTree() {
    const tree = document.getElementById('materialTree');
    // v1.92: AI问答独立页无材料树 DOM，仅由 refreshHistoryDocMaterials 更新数据后早退
    if (!tree) { refreshHistoryDocMaterials(); return; }
    refreshHistoryDocMaterials();
    const files = getAllMaterials();
    const totalCountEl = document.getElementById('totalMaterialCount');
    if (totalCountEl) totalCountEl.textContent = files.length;

    const searchInput = document.getElementById('materialSearchInput');
    const keyword = searchInput ? searchInput.value.toLowerCase().trim() : '';

    // v1.36: 材料树仅展示 parseStatus === 'success' 的文件
    const successFiles = files.filter(f => getParseStatus(f) === 'success');
    const stats = getCaseParseStats(caseItem);

    if (!files.length) {
        tree.innerHTML = '<div class="material-empty"><i class="fas fa-folder-open"></i><div>暂无材料</div></div>';
        updateMaterialCount();
        return;
    }

    // v1.36: 存在未解析完成或异常文件时，顶部显示解析进度概览
    let overviewHtml = '';
    if (stats.parsing > 0 || stats.error > 0) {
        const parts = [`共 ${stats.total} 个`];
        if (stats.success > 0) parts.push(`已解析 ${stats.success} 个`);
        if (stats.parsing > 0) parts.push(`<span class="parse-overview-parsing"><i class="fas fa-spinner fa-spin"></i> 解析中 ${stats.parsing} 个</span>`);
        if (stats.error > 0) parts.push(`<span class="parse-overview-error"><i class="fas fa-exclamation-triangle"></i> 异常 ${stats.error} 个</span>`);
        overviewHtml = `<div class="material-parse-overview">${parts.join('，')}</div>`;
    }

    if (!successFiles.length) {
        tree.innerHTML = overviewHtml + '<div class="material-empty"><i class="fas fa-clock"></i><div>材料解析中，请稍候...</div></div>';
        updateMaterialCount();
        return;
    }

    // 按类别分组：根据文件名关键词简单分类
    const categories = classifyMaterials(successFiles);

    tree.innerHTML = overviewHtml + Object.entries(categories).map(([categoryName, categoryFiles]) => {
        const visibleFiles = keyword ? categoryFiles.filter(f => f.name.toLowerCase().includes(keyword)) : categoryFiles;
        if (keyword && !visibleFiles.length) return '';

        const expanded = !keyword; // 搜索时展开所有，否则默认展开
        return `
            <div class="material-category ${expanded ? 'expanded' : ''}" data-category="${categoryName}">
                <div class="material-category-header" onclick="toggleCategory(this)">
                    <div class="material-category-header-left">
                        <i class="fas fa-chevron-right"></i>
                        <span>${categoryName}</span>
                    </div>
                    <div class="material-category-header-right">
                        ${isReadOnly || categoryName === '历史文书' || categoryName === 'AI问答笔记' ? '' : `<button class="material-category-upload" onclick="event.stopPropagation();openUploadModal('${categoryName}')" title="上传至该分类"><i class="fas fa-upload"></i> 上传</button>`}
                        <span class="material-category-count">${visibleFiles.length}</span>
                    </div>
                </div>
                <div class="material-category-children">
                    ${visibleFiles.map(f => renderMaterialItem(f)).join('')}
                </div>
            </div>
        `;
    }).join('');

    updateMaterialCount();
}

function renderMaterialItem(f) {
    const isSelected = selectedMaterialIds.has(f.id);
    const isHist = !!f.isHistoryDoc; // V1.3.38 / v1.89: 虚拟文书材料（历史文书 / AI问答笔记）——可勾选，不可重命名/删除
    const icon = getFileIcon(f.name);
    const shortName = f.name.length > 8 ? f.name.substring(0, 7) + '…' : f.name;
    const categoryTag = f.category ? ` [${f.category}]` : '';
    const previewFn = isHist ? `viewHistoryDocVersion('${f.versionId}')` : `previewFile('${f.id}')`;
    const downloadFn = isHist ? `downloadHistoryDocVersion('${f.versionId}')` : `downloadFile('${f.id}')`;
    // 只读模式/历史文书隐藏「更多」菜单（编辑名称/设置分类/删除），仅保留预览/下载
    const moreMenuHtml = (isReadOnly || isHist) ? '' : `
                <div class="material-more-wrap">
                    <button class="material-item-action" onclick="event.stopPropagation();toggleMaterialMoreMenu(this)" title="更多"><i class="fas fa-ellipsis-v"></i></button>
                    <div class="material-more-menu">
                        <div class="material-more-menu-item" onclick="event.stopPropagation();startRename('${f.id}')"><i class="fas fa-edit"></i> 编辑名称</div>
                        <div class="material-more-menu-item" onclick="event.stopPropagation();startChangeCategory('${f.id}')"><i class="fas fa-folder"></i> 设置分类</div>
                        <div class="material-more-menu-item danger" onclick="event.stopPropagation();confirmDeleteFile('${f.id}')"><i class="fas fa-trash-alt"></i> 删除</div>
                    </div>
                </div>`;
    // 只读模式/历史文书下材料名点击不触发重命名
    const nameClick = (isReadOnly || isHist) ? '' : `onclick="event.stopPropagation(); startRename('${f.id}')"`;
    // 只读模式下隐藏复选框（不允许勾选）
    const checkboxHtml = isReadOnly ? '' : `<input type="checkbox" ${isSelected ? 'checked' : ''} onclick="event.stopPropagation(); toggleMaterial('${f.id}', event)">`;
    return `
        <div class="material-item ${isSelected ? 'selected' : ''}" data-id="${f.id}" ${isReadOnly ? '' : `onclick="toggleMaterial('${f.id}', event)"`}>
            ${checkboxHtml}
            <i class="fas ${icon} material-item-icon"></i>
            <span class="material-item-name" title="${f.name}${categoryTag}" ${nameClick}>${shortName}</span>
            <div class="material-item-actions">
                <button class="material-item-action" onclick="event.stopPropagation();${previewFn}" title="预览"><i class="fas fa-eye"></i></button>
                <button class="material-item-action" onclick="event.stopPropagation();${downloadFn}" title="下载"><i class="fas fa-download"></i></button>
                <button class="material-item-action" style="display:none;" title="设置分类" aria-hidden="true"></button>
                ${moreMenuHtml}
            </div>
        </div>
    `;
}

function toggleMaterialMoreMenu(btn) {
    const menu = btn.nextElementSibling;
    if (!menu) return;
    const isOpen = menu.classList.contains('show');
    document.querySelectorAll('.material-more-menu.show').forEach(m => m.classList.remove('show'));
    if (!isOpen) menu.classList.add('show');
}

function classifyMaterials(files) {
    const categories = {};

    files.forEach(f => {
        const name = f.name || '';
        let category = f.category || '';

        // 未指定分类时按文件名关键词自动分类
        if (!category) {
            for (const [cat, keys] of Object.entries(MATERIAL_CATEGORIES)) {
                if (cat === '其他材料') continue;
                if (keys.some(k => name.includes(k))) {
                    category = cat;
                    break;
                }
            }
        }
        if (!category) category = '其他材料';

        if (!categories[category]) categories[category] = [];
        categories[category].push(f);
    });

    // 移除空分类
    Object.keys(categories).forEach(k => {
        if (!categories[k].length) delete categories[k];
    });

    return categories;
}

function toggleCategory(header) {
    const category = header.closest('.material-category');
    category.classList.toggle('expanded');
}

function previewFile(fileId) {
    const f = caseItem.files.find(x => x.id === fileId);
    if (!f) return;
    showNotification(`预览文件：${f.name}`, 'success');
}

function downloadFile(fileId) {
    const f = caseItem.files.find(x => x.id === fileId);
    if (!f) return;
    // 模拟下载
    const blob = new Blob(['这是 ' + f.name + ' 的内容占位'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = f.name;
    a.click();
    URL.revokeObjectURL(url);
}

function toggleMaterial(fileId, event) {
    if (selectedMaterialIds.has(fileId)) {
        selectedMaterialIds.delete(fileId);
    } else {
        selectedMaterialIds.add(fileId);
    }
    renderMaterialTree();
    updateAllSelectedCounts();
    // 若分步面板已渲染，同步刷新关联材料
    if (currentGenMethod === 'steps') {
        syncStepMaterialsWithSelection();
        renderSteps();
    }
}

function toggleSelectAllMaterials() {
    const files = getAllMaterials(); // V1.3.38: 全选含历史文书虚拟材料
    if (selectedMaterialIds.size === files.length) {
        selectedMaterialIds.clear();
    } else {
        files.forEach(f => selectedMaterialIds.add(f.id));
    }
    renderMaterialTree();
    updateAllSelectedCounts();
    if (currentGenMethod === 'steps') {
        syncStepMaterialsWithSelection();
        renderSteps();
    }
}

function syncStepMaterialsWithSelection() {
    Object.values(stepData).forEach(data => {
        if (data && data.materials) {
            data.materials = new Set([...data.materials].filter(id => selectedMaterialIds.has(id)));
        }
    });
}

function updateMaterialCount() {
    const selectedEl = document.getElementById('selectedMaterialCount');
    const totalEl = document.getElementById('totalMaterialCount');
    const selectAllBtn = document.getElementById('selectAllBtn');
    if (selectedEl) selectedEl.textContent = selectedMaterialIds.size;
    if (totalEl) totalEl.textContent = getAllMaterials().length; // V1.3.38: 材料总数含历史文书
    if (selectAllBtn) {
        const allSelected = selectedMaterialIds.size > 0 && selectedMaterialIds.size === getAllMaterials().length;
        selectAllBtn.textContent = allSelected ? '取消选择' : '全选';
    }
    const batchBtn = document.getElementById('batchDeleteBtn');
    if (batchBtn) {
        batchBtn.classList.toggle('show', selectedMaterialIds.size > 0);
    }
}

function updateAllSelectedCounts() {
    const count = selectedMaterialIds.size;
    renderCoreMaterialsAlert();
    checkMaterialLimit();
    updateMatGenerateButtonState();

    const coreAlert = document.getElementById('coreMaterialsAlert');
    const matInfo = document.querySelector('.mat-gen-info');
    if (coreAlert) coreAlert.style.display = count === 0 ? 'flex' : 'none';
    if (matInfo) matInfo.style.display = count > 0 ? 'flex' : 'none';
}

// 根据已选材料与文书类型更新【生成文书】按钮可用性
function updateMatGenerateButtonState() {
    const btn = document.getElementById('matGenerateBtn');
    if (!btn) return;

    const controls = document.getElementById('matGenControls');
    // 超限时由 checkMaterialLimit 统一置灰整个表单，此处不再覆盖
    if (controls && controls.classList.contains('disabled')) return;

    const docType = ''; // V1.3 A7: 文书类型维度已移除，流程选中态由 matWorkflowId 承担
    // v2.22: 可用材料=已选且 parseStatus==='success'；全部异常时置灰
    const availableCount = getSelectedFiles().length;
    const stats = getCaseParseStats(caseItem);
    if (stats.total > 0 && stats.success === 0) {
        // 全部文件异常，按钮置灰
        btn.disabled = true;
        btn.title = '无可用材料，请先上传并解析文件';
        return;
    }
    const canGenerate = availableCount > 0 && !!matWorkflowId;
    btn.disabled = !canGenerate;
    btn.title = canGenerate ? '' : (availableCount === 0 ? '请先在左侧勾选材料' : '当前文书类型下暂无可用生成流程，请补全案件案由/案字或切换文书类型');
}

function renderCoreMaterialsAlert() {
    const count = selectedMaterialIds.size;
    const countEl = document.getElementById('coreMaterialsCount');
    const textEl = document.getElementById('coreMaterialsText');
    const alertEl = document.getElementById('coreMaterialsAlert');
    if (!countEl || !textEl || !alertEl) return;

    countEl.textContent = count;
    if (count === 0) {
        alertEl.classList.add('empty');
        textEl.textContent = '未选择核心材料，请在左侧勾选生成文书所需的材料';
    } else {
        alertEl.classList.remove('empty');
        const names = getAllMaterials()
            .filter(f => selectedMaterialIds.has(f.id))
            .slice(0, 3)
            .map(f => f.name.length > 8 ? f.name.substring(0, 7) + '…' : f.name)
            .join('、');
        const suffix = count > 3 ? `等 ${count} 件` : `共 ${count} 件`;
        textEl.textContent = names ? `${names} ${suffix}` : `已选 ${count} 件核心材料`;
    }
}

function scrollToMaterialTree() {
    const col = document.getElementById('materialCol');
    if (col.classList.contains('collapsed')) {
        col.classList.remove('collapsed');
    }
    const searchInput = document.getElementById('materialSearchInput');
    if (searchInput) {
        searchInput.focus();
        // 滚动到材料树顶部
        col.scrollIntoView({ behavior: 'smooth' });
    }
}

// ===== 上下文占用计算 =====
// v2.22: getSelectedFiles 仅返回 parseStatus==='success' 的已选文件（部分异常不阻塞生成）
function getSelectedFiles() {
    const files = getAllMaterials(); // V1.3.38: 勾选的历史文书作为生成材料进入上下文
    return files.filter(f => selectedMaterialIds.has(f.id) && getParseStatus(f) === 'success');
}

function getSelectedEstimatedTokens() {
    // v2.23 (任务 8.2): Token 估算逻辑已移除，保留函数避免报错，始终返回 0
    return 0;
}

function canUseMaterialGeneration() {
    // v2.23 (任务 8.2): 不再做前端 Token 超限前置判断，直接交给 workflow 处理
    return true;
}

function getCurrentModel() {
    return AI_MODELS.find(m => m.id === getCurrentModelId()) || AI_MODELS.find(m => m.id === DEFAULT_MODEL_ID);
}

// v2.20: 模型由 workflow 的 modelId 决定（agentflow 平台镜像），用户侧不可修改
// V1.3 A7: 直接取当前选中流程的 modelId（不再按文书类型+案字+案由匹配）
// 在流程切换/生成方式/初始化/修改生成设置等时机调用，刷新模型下拉为只读展示
function refreshModelFromWorkflow() {
    const modelSelect = document.getElementById('modelSelect');
    if (!modelSelect) return;
    const wf = getSelectedWorkflow(currentGenMethod === 'steps');
    const modelId = (wf && wf.modelId) ? wf.modelId : DEFAULT_MODEL_ID;
    const model = getModelById(modelId);
    modelSelect.innerHTML = `<option value="${model.id}" selected>${model.name}（${formatNumber(model.limit)}）</option>`;
    modelSelect.disabled = true;
    modelSelect.title = '模型由 workflow 配置决定，不可手动修改';
    // 同步到 localStorage，供 case-data.js 的 getCurrentModelId() 读取
    localStorage.setItem('ai_current_model', model.id);
    updateContextUsageHint();
    checkMaterialLimit();
}

// v2.20: onModelChange 已废弃，模型改为只读，保留为 no-op 防止报错
function onModelChange() {
    // no-op: 模型由 workflow 决定，用户不可修改
}

function updateContextUsageHint() {
    const hint = document.getElementById('contextUsageHint');
    if (!hint) return;
    if (selectedMaterialIds.size === 0) {
        hint.textContent = '请选择材料';
        hint.className = 'context-usage-hint';
        return;
    }
    // v2.23 (任务 8.2): 不再展示 Token 估算，仅显示已选数量
    hint.innerHTML = `已选 ${selectedMaterialIds.size} 件材料`;
    hint.className = 'context-usage-hint';
}

// ===== 智能推荐卡片 / 视图切换 =====
function checkMaterialLimit() {
    // v2.23 (任务 8.2): 移除前端 Token 超限前置判断，不再置灰表单
    // 保留函数避免调用报错，仅更新数量提示
    const recommendCard = document.getElementById('stepRecommendCard');
    if (recommendCard) recommendCard.style.display = 'none';
    updateContextUsageHint();
}

function switchToStepView(options = {}) {
    // v2.23 (任务 9.3): Tab 切换前检查已选材料，弹确认框
    if (!options.skipConfirm && !options.auto && selectedMaterialIds.size > 0) {
        if (!confirm('切换至分步生成将清空当前已选材料，是否继续？')) return;
        // v2.24 (任务 9.3): 确认后实际清空一步生成已选材料
        selectedMaterialIds.clear();
        renderMaterialTree();
        updateAllSelectedCounts();
    }
    syncStepConfigFromMaterial();
    refreshStepsConfig();  // v2.35: 内部已尝试恢复上次草稿；不再强制清空各步材料
    // V1.3 A24: AI问答已迁出为右侧抽屉，中间栏仅剩材料生成/分步生成两个视图
    document.querySelectorAll('.gen-panel').forEach(p => p.classList.remove('active'));
    document.getElementById('panel-steps').classList.add('active');
    currentGenMethod = 'steps';

    // 更新顶部 Tab 激活状态
    document.querySelectorAll('.gen-tab').forEach(t => t.classList.toggle('active', t.dataset.method === 'steps'));

    const autoAlert = document.getElementById('autoSwitchAlert');
    if (autoAlert) {
        autoAlert.querySelector('span').textContent = '已选材料预估超出系统单次处理上限，已切换为分步生成，请为每一步手动选择所需材料。';
        autoAlert.classList.toggle('show', !!options.auto);
    }

    renderStepGenConfig();
    resetStepFlowUI();
    renderSteps();

    // v2.25: 分步生成 tab 隐藏顶部"核心材料"提示条（分步生成每步独立选材料，与材料树全局勾选无关）
    const coreAlert = document.getElementById('coreMaterialsAlert');
    if (coreAlert) coreAlert.style.display = 'none';
    // V1.3.22 A29: 进入分步视图时刷新案由/案字两列常显区（替代 v1.45 案件阶段行）
    renderCaseInfoBoxes();
    updateStartStepsButtonState();
}

// 获取某步骤实际生效的关联材料（与核心材料表的交集，过滤已删除文件）
function getEffectiveStepMaterials(stepId) {
    const stepMats = stepData[stepId]?.materials || new Set();
    const fileIds = new Set((caseItem.files || []).map(f => f.id));
    return new Set([...stepMats].filter(id => fileIds.has(id)));
}

// 构建已完成步骤的已选材料摘要 HTML（大量材料场景下仅展示数量与前 3 个名称）
function buildStepSelectedMaterialsSummary(effectiveMats) {
    const ids = [...effectiveMats];
    if (!ids.length) return '';
    const names = ids.slice(0, 3).map(id => {
        const f = caseItem.files.find(x => x.id === id);
        const name = f ? f.name : id;
        return name.length > 16 ? name.substring(0, 15) + '…' : name;
    }).join('、');
    const suffix = ids.length > 3 ? `等共 ${ids.length} 件` : `共 ${ids.length} 件`;
    return `<div class="step-selected-mats"><i class="fas fa-paperclip"></i> 本步已选材料：${names}（${suffix}）</div>`;
}

function backToMainView() {
    // v2.35: 取消 v2.23/v2.24 的「切回材料生成清空各步材料」逻辑——分步内容现按案件持久化，
    // 切走再切回应保留（清空只能经【清空分步内容】按钮显式触发）
    syncMaterialConfigFromStep();
    // V1.3 A24: AI问答已迁出为右侧抽屉，中间栏仅剩材料生成/分步生成两个视图
    document.querySelectorAll('.gen-panel').forEach(p => p.classList.remove('active'));
    document.getElementById('panel-main').classList.add('active');
    currentGenMethod = 'material';

    // 更新顶部 Tab 激活状态
    document.querySelectorAll('.gen-tab').forEach(t => t.classList.toggle('active', t.dataset.method === 'material'));

    const autoAlert = document.getElementById('autoSwitchAlert');
    if (autoAlert) autoAlert.classList.remove('show');
    // V1.3 A7: 流程由用户在卡片上手选，切回一步生成视图不再重新匹配（原 refreshMaterialWorkflow 已移除）

    // v2.25: 恢复显示顶部"核心材料"提示条
    const coreAlert = document.getElementById('coreMaterialsAlert');
    if (coreAlert) coreAlert.style.display = '';
    // v1.45 链 C: 返回一步生成视图时更新【生成文书】按钮状态
    updateMatGenerateButtonState();
}

function toggleMaterialCol() {
    document.getElementById('materialCol').classList.toggle('collapsed');
}

// 切换详情页布局状态：'generating' 为配置态，'generated' 为生成完成态
function setLayoutState(state) {
    const body = document.getElementById('detailBody');
    if (!body) return;
    body.classList.remove('generated');
    if (state === 'generated') {
        body.classList.add('generated');
    }
    // v1.91: 顶部工具栏与右栏同步显隐（生成完成态才出现操作按钮）
    const header = document.querySelector('.detail-header');
    if (header) {
        header.classList.remove('generated');
        if (state === 'generated') header.classList.add('generated');
    }
    if (state !== 'generated') {
        closeCaseDataDropdown();
        closePolishPanel(); // v1.107: 回配置态收起精修面板，编辑器内容不销毁
    }
    refreshAiAssistantButton(); // v1.107: 单一入口随布局态刷新可用性与标题
}

// ===== v1.91: 案件资料下拉（对齐实际系统截图） =====
// 状态文案一律从原入口元素读取，不新增数据模型、不改任何持久化结构
function toggleCaseDataDropdown(e) {
    if (e) e.stopPropagation();
    const dd = document.getElementById('caseDataDropdown');
    if (!dd) return;
    const willOpen = !dd.classList.contains('open');
    dd.classList.toggle('open', willOpen);
    const trigger = document.getElementById('caseDataTrigger');
    if (trigger) trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) syncCaseDataMenu();
}

function closeCaseDataDropdown() {
    const dd = document.getElementById('caseDataDropdown');
    if (!dd) return;
    dd.classList.remove('open');
    const trigger = document.getElementById('caseDataTrigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
}

function syncCaseDataMenu() {
    const elemCnt = document.getElementById('caseElementsEntryCount');
    const elemSub = document.getElementById('caseDataElementsSub');
    if (elemSub) {
        const n = elemCnt ? parseInt(elemCnt.textContent, 10) : 0;
        elemSub.textContent = n > 0 ? '已配置 ' + n + ' 项要件' : '尚未配置，点击添加';
    }
    const lawCnt = document.getElementById('caseLawsEntryCount');
    const lawBadge = document.getElementById('caseLawsEntryBadge');
    const lawSub = document.getElementById('caseDataLawsSub');
    if (lawSub) {
        const badge = lawBadge ? lawBadge.textContent.trim() : '';
        if (badge && badge.indexOf('检索中') !== -1) lawSub.textContent = '正在检索候选法条…';
        else if (badge && badge.indexOf('已确认') !== -1) lawSub.textContent = badge;
        else lawSub.textContent = '有候选法条待确认';
    }
    const docSub = document.getElementById('caseDataDocsSub');
    if (docSub) {
        const n = (typeof getAllDocumentVersions === 'function' && caseItem) ? getAllDocumentVersions(caseItem.id).length : 0;
        docSub.textContent = n > 0 ? n + ' 份 · 查看本案历史生成结果' : '查看本案历史生成结果';
    }
    // 状态徽标：要件已配置或法条已确认即视为「已完善」（静态口径，无持久化）
    const state = document.getElementById('caseDataState');
    if (state) {
        const lawOk = lawBadge && lawBadge.textContent.indexOf('已确认') !== -1;
        const elemOk = elemCnt && parseInt(elemCnt.textContent, 10) > 0;
        state.textContent = (lawOk || elemOk) ? '已完善' : '待完善';
    }
}

function openCaseDataPanel(kind) {
    closeCaseDataDropdown();
    if (kind === 'elements') toggleElementsDrawer();
    else if (kind === 'laws') toggleLawsDrawer();
    else if (kind === 'docs') toggleHistoryTasks();
}

// v1.93: 顶部 AI问答入口——中栏原地切换为问答视图（不跳页、不改标题/材料树）
function openAiChatPage() {
    if (typeof caseItem === 'undefined' || !caseItem) return;
    closeCaseDataDropdown();
    openAiChatDrawer();
}

// ===== v1.107: 单一入口「AI 助手」——按是否已有生成文书分流到问答 / 同页右侧精修面板 =====
let polishChatInited = false;
let polishSuggestions = {};
let isNotePolishMode = false; // v1.108: true=正在精修存下来的 AI 笔记（保存覆盖笔记版本），false=精修生成文书

function isDocGeneratingNow() {
    return !!isGenerating || !!streamingTimer || !!document.querySelector('.streaming-output-area');
}

function refreshAiAssistantButton() {
    const btn = document.getElementById('aiqTopEntryBtn');
    if (!btn) return;
    const generated = !!document.querySelector('.detail-body.generated');
    btn.disabled = isDocGeneratingNow();
    btn.title = btn.disabled ? '文书生成中，请稍候'
        : (generated ? '对照本案材料打磨当前文书' : '基于本案材料提问、梳理争点');
    btn.classList.toggle('active', !btn.disabled && (!!document.querySelector('.detail-body.aiq-mode') || !!document.querySelector('.detail-body.polish-open')));
}

function openAiAssistant() {
    if (typeof caseItem === 'undefined' || !caseItem) return;
    if (isDocGeneratingNow()) {
        showNotification('文书生成中，请稍候', 'warning');
        return;
    }
    closeCaseDataDropdown();
    const generated = !!document.querySelector('.detail-body.generated');
    if (generated && resultContent) {
        closeAiChatDrawer();
        isNotePolishMode = false; // v1.108: 从顶部 AI 助手进的是生成文书精修，非笔记
        openPolishPanel();
    } else {
        closePolishPanel();
        openAiChatPage();
    }
    refreshAiAssistantButton();
}

function openPolishPanel() {
    const body = document.getElementById('detailBody');
    const panel = document.getElementById('polishPanel');
    if (!body || !panel) return;
    body.classList.add('polish-open');
    const nameEl = document.getElementById('resultDocInfoTitle');
    const name = (nameEl && nameEl.textContent) || resultDocTitle || '当前文书';
    const sub = document.getElementById('polishDocName');
    if (sub) sub.textContent = name;
    // v1.108: 精修笔记时底部提示改为覆盖口径，与生成文书精修区分
    const foot = document.getElementById('polishPanelFoot');
    if (foot) foot.textContent = isNotePolishMode
        ? '接受的修改会写入笔记，需点顶部「保存」覆盖该笔记'
        : '接受的修改会写入编辑器，需点顶部「保存」才落库';
    if (!polishChatInited) {
        polishChatInited = true;
        polishSuggestions = {};
    }
    updatePolishSendBtn();
    refreshAiAssistantButton();
    setTimeout(function () {
        const input = document.getElementById('polishChatInput');
        // v1.116: 聚焦但不滚动页面，避免打开面板时头部与空态被推出视口
        if (input) input.focus({ preventScroll: true });
    }, 100);
}

// v1.108（甲方案）: 存笔记选「保存并进入精修」——把笔记正文载入详情页编辑器，
// 关闭问答视图、切到生成完成态、打开同页右侧面板；保存目标指向该笔记版本（覆盖分支）
function openNotePolishWorkspace(content, title, version) {
    // 关闭问答视图（移除 aiq-mode），保留会话数据
    closeAiChatDrawer();
    // 复用 showResult 载入正文到 resultDocEditor 并切到 generated 布局，静默避免「文书生成完成」toast
    showResult(content || '', title || 'AI问答笔记', { silent: true });
    // 关键：把保存目标指向刚存的笔记版本，使顶部【保存】走 saveResult() 覆盖分支（只改 content，不改 source）
    if (version && version.versionId) lastSavedVersionId = version.versionId;
    // 文书信息条显示笔记标题；版本号取该笔记在版本序列中的实际序号（showResult 已设为总数+1）
    if (typeof getAllDocumentVersions === 'function' && caseItem && version && version.versionId) {
        const versions = getAllDocumentVersions(caseItem.id);
        const idx = versions.findIndex(v => v.versionId === version.versionId);
        if (idx >= 0) resultDocVersionNo = idx + 1;
    }
    updateResultDocInfo();
    // 打开同页右侧精修面板（笔记精修口径）
    isNotePolishMode = true;
    openPolishPanel();
}

function closePolishPanel() {
    const body = document.getElementById('detailBody');
    if (body) body.classList.remove('polish-open');
    refreshAiAssistantButton();
}

// v1.116: 精修空态 HTML（右上角「新建对话」重置时复用，与实际系统一致）
const POLISH_EMPTY_HTML = `
    <div class="polish-empty" id="polishEmpty">
        <div class="polish-empty-icon"><i class="fas fa-wand-magic-sparkles"></i></div>
        <div class="polish-empty-title">和 AI 助手一起处理这份文书</div>
        <div class="polish-empty-desc">描述要改什么，AI 助手会对照本案材料给出具体修改，<br>你逐条确认后才写入文书</div>
        <span class="polish-empty-scope"><i class="fas fa-folder-open"></i> 本案材料已参与检索</span>
        <div class="polish-empty-try"><i class="fas fa-wand-magic-sparkles"></i> 试试这样问</div>
        <button type="button" class="polish-sample-chip" onclick="fillPolishSample()"><span>统一全文的当事人称谓与条款编号</span><i class="fas fa-undo"></i></button>
    </div>`;

// v1.116: 右上角「新建对话」——仅重置精修对话，不销毁中间文书编辑器正文
function newPolishChat() {
    const box = document.getElementById('polishChatMessages');
    const input = document.getElementById('polishChatInput');
    if (box) box.innerHTML = POLISH_EMPTY_HTML;
    polishSuggestions = {};
    if (input) { input.value = ''; input.style.height = 'auto'; }
    updatePolishSendBtn();
    showNotification('已新建精修对话', 'success');
}

function updatePolishSendBtn() {
    const input = document.getElementById('polishChatInput');
    const btn = document.getElementById('polishSendBtn');
    if (!btn) return;
    btn.disabled = !(input && input.value.trim()) || isDocGeneratingNow();
}

function fillPolishSample() {
    const input = document.getElementById('polishChatInput');
    if (!input) return;
    input.value = '统一全文的当事人称谓与条款编号';
    input.focus();
    updatePolishSendBtn();
}

function handlePolishChatKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendPolishChat();
        return;
    }
    const input = event.target;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 110) + 'px';
}

function appendPolishMsg(role, html) {
    const box = document.getElementById('polishChatMessages');
    if (!box) return;
    const empty = document.getElementById('polishEmpty');
    if (empty) empty.remove();
    const wrap = document.createElement('div');
    wrap.className = 'polish-msg ' + role;
    wrap.innerHTML = '<div class="polish-msg-avatar"><i class="fas ' +
        (role === 'user' ? 'fa-user' : 'fa-robot') + '"></i></div><div class="polish-msg-bubble">' + html + '</div>';
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
}

function sendPolishChat() {
    const input = document.getElementById('polishChatInput');
    const sendBtn = document.getElementById('polishSendBtn');
    if (!input || !sendBtn) return;
    const text = (input.value || '').trim();
    if (!text || isDocGeneratingNow()) return;
    appendPolishMsg('user', escapeHtmlForElements(text));
    input.value = '';
    input.style.height = 'auto';
    sendBtn.disabled = true;
    setTimeout(function () {
        const sid = 'ps-' + Date.now();
        const tips = [
            { id: sid + '-1', title: '表述建议', text: '将「' + escapeHtmlForElements(text.slice(0, 18)) + '」相关内容表述为规范裁判文书语气，并补充事实对应。' },
            { id: sid + '-2', title: '依据补充', text: '建议在说理部分补充与本案已确认法条的对应关系，增强论证完整性。' }
        ];
        tips.forEach(function (t) { polishSuggestions[t.id] = t; });
        const cards = tips.map(function (t) {
            return '<div class="polish-suggestion" data-sid="' + t.id + '">' +
                '<div class="polish-suggestion-title">' + t.title + '</div>' +
                '<div class="polish-suggestion-text">' + t.text + '</div>' +
                '<button type="button" class="polish-suggestion-accept" onclick="acceptPolishSuggestion(\'' + t.id + '\')">接受</button>' +
                '</div>';
        }).join('');
        appendPolishMsg('assistant', '已对照本案材料梳理出 ' + tips.length + ' 条修改建议，请逐条确认：' + cards);
        updatePolishSendBtn();
    }, 650);
}

function acceptPolishSuggestion(sid) {
    const tip = polishSuggestions[sid];
    if (!tip) return;
    const card = document.querySelector('.polish-suggestion[data-sid="' + sid + '"]');
    const btn = card ? card.querySelector('.polish-suggestion-accept') : null;
    if (btn && btn.disabled) return;
    if (resultDocEditor) {
        const html = resultDocEditor.getContent() + '<p>' + escapeHtmlForElements(tip.text) + '</p>';
        resultDocEditor.setContent(html);
        resultContent = resultDocEditor.getContent();
    } else {
        resultContent = (resultContent || '') + '<p>' + escapeHtmlForElements(tip.text) + '</p>';
    }
    if (btn) { btn.disabled = true; btn.textContent = '已接受'; }
    showNotification('修改已写入编辑器，需点顶部「保存」落库', 'success');
}

// v1.96: 历史会话浮框开合（右对齐、默认关闭；不持久化，每次进问答视图回到关闭态）
function toggleAiChatSessionBar() {
    const bar = document.getElementById('aiqSessionBar');
    const btn = document.getElementById('aiqHistoryToggleBtn');
    if (!bar) return;
    const opened = bar.classList.toggle('open');
    if (btn) {
        btn.classList.toggle('active', opened);
        btn.title = opened ? '收起历史对话列表' : '展开历史对话列表';
        btn.innerHTML = '<i class="fas fa-history"></i> ' + (opened ? '收起对话' : '历史对话');
    }
}

// v1.96: 重置会话浮框为关闭态（进入/离开问答视图时调用）
function resetAiChatSessionBar() {
    const bar = document.getElementById('aiqSessionBar');
    const btn = document.getElementById('aiqHistoryToggleBtn');
    if (bar) bar.classList.remove('open');
    if (btn) {
        btn.classList.remove('active');
        btn.title = '展开历史对话列表';
        btn.innerHTML = '<i class="fas fa-history"></i> 历史对话';
    }
}

// v1.93: 问答视图切换（复用 aiChatDrawerOpen 作为视图激活标志，会话/渲染/ESC 口径不变）
function openAiChatView() { openAiChatPage(); }
function backToGenView() {
    closeAiChatDrawer();
    // 问答沉淀提示已落库，回到生成视图时不做自动回填（材料树可勾选 AI问答笔记）
}

// v2.19/v1.37: 修改生成设置（原「重新配置」，V1.2.24 文案修订）——默认回填最近一次生成时的参数
// v1.37: 改用 getAllDocumentVersions 取最新版本，从 version.config 回填（任务 4.4）
// 回填内容：文书类型 / 模板 / 指令 / 已选材料集合 / 生成方式
// 模型由 workflow 决定（v2.20 不恢复），回填 docType 后由 refreshModelFromWorkflow 自动刷新
function reconfigWithLatestSnapshot() {
    if (guardReadOnly('reconfigWithLatestSnapshot')) return;

    // 先切回配置态
    setLayoutState('generating');

    // v1.37: 取最近一次历史文书版本（扁平化，按时间倒序）
    const versions = getAllDocumentVersions(caseItem.id);
    if (versions.length === 0) {
        // 无历史文书：保持默认配置态（空表单 + 全部材料未勾选）
        showNotification('已返回配置，请选择材料与文书类型', 'info');
        return;
    }
    const latest = versions[0]; // 最新版本
    const cfg = latest.config || {};

    // v2.20: 模型由 workflow 决定，不再从历史文书恢复（恢复 docType 后由 refreshModelFromWorkflow 自动刷新）

    // 2. 生成流程 / 模板 / 指令（材料生成视图）——V1.3 A7: 按 config.workflowId（旧数据按 docType 映射）回填
    if (cfg.docType || cfg.workflowId) {
        selectMaterialWorkflow(cfg.workflowId || defaultMaterialWorkflowIdForDocType(cfg.docType), false);
        const matTemplateEl = document.getElementById('matTemplate');
        if (matTemplateEl && cfg.template) matTemplateEl.value = cfg.template;
        renderMatTplPreview();   // V1.2.29: 回填最近一次生成的模板后同步预览
    }
    if (cfg.prompt !== undefined) {
        const matRequirementEl = document.getElementById('matRequirement');
        if (matRequirementEl) matRequirementEl.value = cfg.prompt;
    }

    // 同步到分步生成视图配置
    syncStepConfigFromMaterial();

    // 3. 已选材料集合（v1.37: 从 version.config.materialIds 回填）
    selectedMaterialIds.clear();
    if (Array.isArray(cfg.materialIds) && cfg.materialIds.length) {
        cfg.materialIds.forEach(id => selectedMaterialIds.add(id));
    }
    renderMaterialTree();
    updateAllSelectedCounts();

    // 4. 生成方式：若原为分步生成，切换到分步生成视图
    if (latest.genMethod === 'step') {
        switchToStepView({ auto: false });
        // v2.35: 不再强制清空 stepStates/stepData——重新配置沿用了「展示上次内容」口径
        resetStepFlowUI();
    } else {
        // 材料生成视图：确保回到材料生成 tab
        backToMainView && backToMainView();
    }

    showNotification('已沿用最近一次生成的设置，修改后可重新生成', 'success');
}

// 初始化左栏材料树宽度拖拽调节
function initColResizer() {
    const resizer = document.getElementById('materialResizer');
    const body = document.getElementById('detailBody');
    if (!resizer || !body) return;

    let isDragging = false;
    let startX = 0;
    let startWidth = 0;

    resizer.addEventListener('mousedown', function(e) {
        isDragging = true;
        startX = e.clientX;
        const bodyRect = body.getBoundingClientRect();
        const materialCol = document.getElementById('materialCol');
        if (materialCol && materialCol.classList.contains('collapsed')) {
            materialCol.classList.remove('collapsed');
        }
        const currentPercent = parseFloat(getComputedStyle(body).getPropertyValue('--material-width')) || 25;
        startWidth = bodyRect.width * currentPercent / 100;
        body.classList.add('resizing');
        resizer.classList.add('resizing');
        document.body.style.userSelect = 'none';
        e.preventDefault();
    });

    document.addEventListener('mousemove', function(e) {
        if (!isDragging) return;
        const delta = e.clientX - startX;
        const bodyRect = body.getBoundingClientRect();
        let newWidth = startWidth + delta;
        const minWidth = 180;
        const maxWidth = bodyRect.width * 0.5;
        newWidth = Math.max(minWidth, Math.min(maxWidth, newWidth));
        const percent = (newWidth / bodyRect.width * 100).toFixed(2);
        body.style.setProperty('--material-width', percent + '%');
    });

    document.addEventListener('mouseup', function() {
        if (!isDragging) return;
        isDragging = false;
        body.classList.remove('resizing');
        resizer.classList.remove('resizing');
        document.body.style.userSelect = '';
    });
}

function getFileIcon(name) {
    if (!name) return 'fa-file';
    const ext = name.split('.').pop().toLowerCase();
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp'].includes(ext)) return 'fa-file-image';
    if (['pdf'].includes(ext)) return 'fa-file-pdf';
    if (['doc', 'docx'].includes(ext)) return 'fa-file-word';
    if (['xls', 'xlsx'].includes(ext)) return 'fa-file-excel';
    if (['mp4', 'avi', 'mov'].includes(ext)) return 'fa-file-video';
    if (['mp3', 'wav'].includes(ext)) return 'fa-file-audio';
    if (['zip', 'rar', '7z'].includes(ext)) return 'fa-file-archive';
    if (['txt'].includes(ext)) return 'fa-file-alt';
    return 'fa-file';
}

function formatFileSize(bytes) {
    if (typeof bytes === 'string') return bytes;
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

// ===== 中栏 - Tab 切换 =====
// v2.21: 控制分步生成 Tab 可见性
// 仅当前业务系统在 stepConfigsByOrg 中有配置时才显示分步生成 Tab
// V1.1 仅法院裁判文书（judgment）支持分步生成，其他类型/业务系统隐藏 Tab
function updateStepsTabVisibility() {
    const orgKey = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    const stepConfigOrg = (typeof stepConfigsByOrg !== 'undefined' && stepConfigsByOrg[orgKey]) || {};
    // 兼容两种结构：数组（旧）或对象（按案字分组，v1.36）
    const hasStepConfig = Object.keys(stepConfigOrg).some(key => {
        const entry = stepConfigOrg[key];
        if (Array.isArray(entry)) return entry.length > 0;
        if (entry && typeof entry === 'object') {
            return Object.keys(entry).some(k => Array.isArray(entry[k]) && entry[k].length > 0);
        }
        return false;
    });
    const stepsTab = document.querySelector('.gen-tab[data-method="steps"]');
    if (stepsTab) {
        stepsTab.style.display = hasStepConfig ? '' : 'none';
    }
    // 若当前正在分步生成视图但已无配置，切回一步生成
    if (!hasStepConfig && currentGenMethod === 'steps') {
        currentGenMethod = 'material';
    }
}

function switchGenMethod(method) {
    if (method === currentGenMethod) return;
    // V1.3 A24: 「AI问答」已由中间栏 tab 迁出为右侧抽屉（入口在材料树顶部搜索框上方，见 openAiChatDrawer），
    // 此处仅剩「材料生成」「分步生成」两个视图
    if (method === 'steps') {
        switchToStepView({ auto: false });
    } else {
        backToMainView();
    }
    // V1.2.29: 切换生成方式后刷新模板预览（两处都刷，幂等，作为兜底）
    renderMatTplPreview();
    renderStepTplPreview();
}

// ===== 方法1 - 材料生成 =====
// ===== V1.3 A7/A8: workflow 平铺选择 =====
// 一步生成 tab：type='material' 的流程卡片单选（通用兜底流程固定末尾）；
// 分步生成 tab：type='step' 的流程卡片单选。选完流程后再出示例/指令（按流程过滤 + 通用 + 我的）。

// V1.3 A27: 过滤逻辑上提到 case-data.js 的 getWorkflowsForCase，列表页快速生成复用同一口径
// （口径说明见 case-data.js：mode 过滤 + 通用兜底恒展示 + A14 案字/案由过滤）
// V1.3.22 A29 修订: 案由、案字任一缺失 → 仅保留通用兜底流程（isGeneral），补齐后恢复完整过滤
// V1.3.29 A36: 拆两层——先按 mode + 案件过滤（不按类型），再按表单首项选中的文书类型过滤。
//   未过滤层 getOrgWorkflowsUnfiltered 供「文书类型」下拉取可用并集；
//   过滤层 getOrgWorkflowsForView 供「生成流程」下拉使用。
function getOrgWorkflowsUnfiltered(isSteps) {
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    const caseWord = (typeof extractCaseWordFromCaseNumber === 'function') ? extractCaseWordFromCaseNumber() : '';
    const cause = (typeof currentCase !== 'undefined' && currentCase && currentCase.cause)
        || (typeof caseItem !== 'undefined' && caseItem && caseItem.cause)
        || '';
    let list = (typeof getWorkflowsForCase === 'function')
        ? getWorkflowsForCase(org, isSteps ? 'step' : 'material', caseWord, cause)
        : [];
    if (!caseWord || !cause) list = list.filter(wf => wf.isGeneral === true);
    return list;
}

// 当前视图选中类型的 key（'' = 通用）
function currentDocTypeKey(isSteps) {
    return isSteps ? stepDocType : matDocType;
}

// V1.3.29 A36: 当前生成方式下有可用流程的文书类型列表。
//   只列「确实有流程可跑」的类型——全量列出会把空类型也摆出来，选完拿到空流程下拉等于让用户试错。
//   具名类型按管理端 getAdminDocTypes 顺序，通用排末位（与流程列表里通用兜底恒在末位一致）。
function getAvailableDocTypes(isSteps) {
    const list = getOrgWorkflowsUnfiltered(isSteps);
    const set = {};
    list.forEach(wf => { set[wf.domain || ''] = true; });
    let types = {};
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    if (typeof getAdminDocTypes === 'function') types = getAdminDocTypes(org) || {};
    const out = [];
    Object.keys(types).forEach(k => { if (set[k]) out.push({ key: k, name: types[k].name || k }); });
    // domain 存在但已被管理员删掉类型的流程：兜底显示 key 本身
    Object.keys(set).forEach(k => { if (k && !types[k]) out.push({ key: k, name: k }); });
    if (set['']) out.push({ key: '', name: '通用' });
    return out;
}

// 渲染「文书类型」下拉（首项）。选中值失效（类型下已无可用流程）时回落到第一个。
function renderDocTypeSelect(isSteps) {
    const sel = document.getElementById(isSteps ? 'stepDocTypeSelect' : 'matDocTypeSelect');
    const hint = document.getElementById(isSteps ? 'stepDocTypeHint' : 'matDocTypeHint');
    if (!sel) return;
    const types = getAvailableDocTypes(isSteps);
    let current = currentDocTypeKey(isSteps);

    if (!types.length) {
        sel.innerHTML = '<option value="">暂无可用文书类型</option>';
        sel.value = '';
        sel.disabled = true;
        if (isSteps) stepDocType = ''; else matDocType = '';
        if (hint) {
            hint.textContent = getOrgWorkflowRawCount(isSteps) > 0
                ? '当前案件的案号/案由没有匹配的生成流程，请补全案件信息，或在管理后台配置不限制案字案由的流程'
                : '当前业务系统暂无可用流程，请先在管理后台「文书流程管理」中配置';
            hint.style.display = 'block';
        }
        return;
    }

    // null = 未初始化：优先落到第一个具名类型（通用排在最末，不会被优先选中）
    if (current === null || !types.some(t => t.key === current)) current = types[0].key;
    if (isSteps) stepDocType = current; else matDocType = current;

    sel.disabled = false;
    sel.innerHTML = types.map(t =>
        '<option value="' + escapeHtmlForStreaming(t.key) + '"' + (t.key === current ? ' selected' : '') + '>'
        + escapeHtmlForStreaming(t.name) + '</option>'
    ).join('');
    if (hint) { hint.textContent = ''; hint.style.display = 'none'; }
}

// 切换文书类型 → 重选该类型下第一个流程，并级联刷新流程/示例/指令
function selectMaterialDocType(key) {
    matDocType = key || '';
    renderDocTypeSelect(false);
    const list = getOrgWorkflowsForView(false);
    selectMaterialWorkflow(list.length ? list[0].id : '', false);
}

function selectStepDocType(key) {
    stepDocType = key || '';
    renderDocTypeSelect(true);
    const list = getOrgWorkflowsForView(true);
    selectStepWorkflow(list.length ? list[0].id : '');
}
window.selectMaterialDocType = selectMaterialDocType;
window.selectStepDocType = selectStepDocType;

function getOrgWorkflowsForView(isSteps) {
    const key = currentDocTypeKey(isSteps);
    return getOrgWorkflowsUnfiltered(isSteps).filter(wf => (wf.domain || '') === key);
}

// V1.3 A14: 未过滤的本模式流程数（用于区分「一个流程都没有」与「都被案件条件过滤掉了」两种空态）
// V1.3 A27: 同样改调 case-data.js
function getOrgWorkflowRawCount(isSteps) {
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    return (typeof getWorkflowsRawCount === 'function')
        ? getWorkflowsRawCount(org, isSteps ? 'step' : 'material')
        : 0;
}

function getSelectedWorkflow(isSteps) {
    const id = isSteps ? stepWorkflowId : matWorkflowId;
    if (!id) return null;
    return getOrgWorkflowsForView(isSteps).find(wf => wf.id === id) || null;
}

// 按原文书类型 key 找默认一步生成流程（旧版本/列表页参数兼容：历史 config 只存了 docType）
// V1.3.29 A36: 参数允许跨类型选中，故按未过滤列表查找；命中则同步类型下拉（渲染由调用方触发）
function defaultMaterialWorkflowIdForDocType(docTypeKey) {
    const list = getOrgWorkflowsUnfiltered(false);
    if (docTypeKey) {
        const hit = list.find(wf => (wf.domain || '') === docTypeKey);
        if (hit) {
            matDocType = docTypeKey;
            renderDocTypeSelect(false);
            return hit.id;
        }
    }
    return list.length ? list[0].id : '';
}

// V1.3.30: 可见「生成流程」下拉已移除——后台配置规则为（文书类型 + 生成方式 + 案字/案由）唯一确定一条 workflow，
//   选定文书类型后流程已唯一，由 selectMaterialDocType / selectStepDocType 内部经 getOrgWorkflowsForView 自动解析并写入
//   matWorkflowId / stepWorkflowId，不再向用户展示流程下拉。原 renderWorkflowSelect 整段删除。

// V1.3.29 A36: 示例改按文书类型组装（类型项 + 通用项；我的示例平铺在后）
//   此前按 workflowId 过滤：管理端 A34 起已停止写入 workflowIds，所有示例都会退化成"通用"、
//   在每个流程下都出现，筛选能力等于失效。
function getDocTypeTemplateOptions(docTypeKey) {
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    const out = {};
    (typeof getTemplatesByDocType === 'function')
        ? getTemplatesByDocType(org, docTypeKey).forEach(t => { out[t.key] = { name: t.name, content: t.content }; })
        : null;
    (typeof getMyDocTemplatesFlat === 'function')
        ? (typeof filterMineByDocType === 'function' ? filterMineByDocType(getMyDocTemplatesFlat(org), docTypeKey) : getMyDocTemplatesFlat(org))
            .forEach(t => { out[t.key] = { name: t.name, content: t.content, source: 'mine' }; })
        : null;
    return out;
}

// 一步生成：选中流程后刷新示例/指令/模型/按钮态（V1.3.22 A29 起无案件阶段行，改用案由/案字补全行）
function selectMaterialWorkflow(workflowId, shouldSync = true) {
    matWorkflowId = workflowId || '';
    // V1.3.30: 可见流程下拉已移除，仅维护内部 matWorkflowId 并刷新下游（示例/指令/模型/按钮态）
    const templateSelect = document.getElementById('matTemplate');
    const templates = getDocTypeTemplateOptions(matDocType);
    const templateKeys = Object.keys(templates);
    if (templateSelect) {
        templateSelect.innerHTML = buildTemplateSelectHtml(templates, null);
        if (templateKeys.length) templateSelect.value = templateKeys[0];
    }
    renderMatReqTemplates(matDocType);
    renderMatTplPreview();
    refreshStepsConfig();
    refreshModelFromWorkflow();
    renderCaseInfoBoxes();
    updateMatGenerateButtonState();
    if (shouldSync) syncStepConfigFromMaterial();
}

// 分步生成：选中流程后刷新步骤序列/示例
function selectStepWorkflow(workflowId) {
    stepWorkflowId = workflowId || '';
    const wf = getSelectedWorkflow(true);
    stepDocType = wf ? (getWorkflowDomain(wf) || 'judgment') : '';
    // V1.3.30: 可见流程下拉已移除，仅维护内部 stepWorkflowId 并刷新下游
    const templateSelect = document.getElementById('stepTemplate');
    const templates = getDocTypeTemplateOptions(stepDocType);
    const templateKeys = Object.keys(templates);
    if (templateSelect) {
        templateSelect.innerHTML = buildTemplateSelectHtml(templates, stepTemplate);
        if (templates[stepTemplate]) {
            templateSelect.value = stepTemplate;
        } else if (templateKeys.length) {
            stepTemplate = templateKeys[0];
            templateSelect.value = stepTemplate;
        }
    }
    refreshStepsConfig();
    renderCaseInfoBoxes();
    updateStartStepsButtonState();
    renderSteps();
    renderStepTplPreview();
}

function initMaterialGen() {
    // V1.3.22 A29: 先渲染案由/案字两列常显区（替代 v1.45 案件阶段选择项）
    renderCaseInfoBoxes();
    // V1.3.29 A36: 先定文书类型（下拉初始化会顺带确定 matDocType），再在该类型下选第一条流程
    renderDocTypeSelect(false);
    // V1.3 A7: 一步生成改为 workflow 平铺卡片单选，默认选第一个
    const list = getOrgWorkflowsForView(false);
    if (list.length) {
        selectMaterialWorkflow(list[0].id, false);
    } else {
        // V1.3.30: 可见流程下拉已移除；无可用流程时仅清空态（matWorkflowId 保持空，生成按钮置灰）
        renderMatReqTemplates(matDocType);
    }
    syncStepConfigFromMaterial();
    renderMatTplPreview();   // V1.2.29: 初始化后渲染模板预览
}

// V1.3.22 A29 修订 / V1.3.31 修正: 案由/案字两列常显（替代 v1.45 案件阶段选择项）
// V1.3.31: 推翻 A29「有值只读 + 灰字『来自案件信息』」——两列恒为下拉，当前值预选，用户随时可改；来源灰字删除
function renderCaseInfoBoxes() {
    const cause = (typeof extractCauseFromCase === 'function') ? extractCauseFromCase() : '';
    const caseWord = currentCaseWordValue();
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    const words = (typeof caseWordListByOrg !== 'undefined' && caseWordListByOrg[org]) || [];
    const causeHtml = buildCaseInfoSelectHtml('cause', cause, buildCauseOptionsHtml());
    const wordHtml = words.length > 0
        ? buildCaseInfoSelectHtml('word', caseWord, words.map(w => `<option value="${escapeHtmlForStreaming(w)}">${escapeHtmlForStreaming(w)}</option>`).join(''))
        : `<div class="gen-caseinfo-value gen-caseinfo-empty">—</div>`;
    [['matCauseBox', causeHtml], ['stepCauseBox', causeHtml], ['matCaseWordBox', wordHtml], ['stepCaseWordBox', wordHtml]].forEach(([id, html]) => {
        const box = document.getElementById(id);
        if (box) box.innerHTML = html;
    });
}

// V1.3.31: 案由/案字恒为下拉（替代 A29 只读展示）。当前值预选；值不在选项列表时追加为首项可选（避免选不中已识别值）
function buildCaseInfoSelectHtml(field, value, optionsHtml) {
    const placeholder = field === 'cause' ? '请选择案由' : '请选择案字';
    const escVal = escapeHtmlForStreaming(value || '');
    let html = `<select class="gen-form-select" onchange="onMaterialCaseInfoSelect('${field}', this.value)"><option value="">${placeholder}</option>`;
    const inOptions = !!(value && (optionsHtml || '').indexOf(`value="${escVal}"`) !== -1);
    if (value && !inOptions) {
        html += `<option value="${escVal}" selected>${escVal}</option>`;
    }
    html += (optionsHtml || '').replace(/<option value="([^"]*)"/g, function (m, v) {
        return `<option value="${v}"${v === escVal ? ' selected' : ''}`;
    });
    html += '</select>';
    return html;
}

// V1.3.22 A29: 构建案由下拉选项（optgroup=案由分类；组名与叶子均可选，叶子加缩进前缀）
function buildCauseOptionsHtml() {
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    const tree = (typeof causeTreeDataByOrg !== 'undefined' && causeTreeDataByOrg[org]) || [];
    let html = '';
    tree.forEach(cat => {
        let inner = '';
        (cat.children || []).forEach(child => {
            if (typeof child === 'string') {
                inner += `<option value="${escapeHtmlForStreaming(child)}">${escapeHtmlForStreaming(child)}</option>`;
            } else if (child && typeof child === 'object') {
                inner += `<option value="${escapeHtmlForStreaming(child.name)}">${escapeHtmlForStreaming(child.name)}</option>`;
                (child.children || []).forEach(leaf => {
                    inner += `<option value="${escapeHtmlForStreaming(leaf)}">　└ ${escapeHtmlForStreaming(leaf)}</option>`;
                });
            }
        });
        if (inner) html += `<optgroup label="${escapeHtmlForStreaming(cat.name)}">${inner}</optgroup>`;
    });
    return html;
}

// V1.3.22 A29: 取案件案字——优先案件已保存的 caseWord 字段（补全/编辑后），回退案号解析
function currentCaseWordValue() {
    if (typeof caseItem !== 'undefined' && caseItem && caseItem.caseWord) return caseItem.caseWord;
    if (typeof currentCase !== 'undefined' && currentCase && currentCase.caseWord) return currentCase.caseWord;
    return (typeof extractCaseWordFromCaseNumber === 'function') ? extractCaseWordFromCaseNumber() : '';
}

// V1.3.22 A29: 案由/案字补全选择（材料生成与分步生成视图共用）
// 选中即写回案件数据并持久化，随后联动刷新两视图的流程下拉与步骤序列
function onMaterialCaseInfoSelect(field, val) {
    if (!val) return;
    const target = (typeof caseItem !== 'undefined' && caseItem)
        ? caseItem
        : (typeof currentCase !== 'undefined' && currentCase) || null;
    if (!target) return;
    if (field === 'cause') target.cause = val;
    if (field === 'word') target.caseWord = val;
    target.updatedAt = new Date().toISOString().split('T')[0];
    if (typeof saveBusinessSystems === 'function') saveBusinessSystems();
    showNotification(field === 'cause' ? '案由已补全' : '案字已补全', 'success');
    refreshAfterCaseInfoChange();
}

// V1.3.22 A29: 案由/案字补全后的联动刷新
// 两视图的流程下拉按新案由/案字重过滤：选中流程仍有效则仅刷新选项，否则回落第一个并级联下游
function refreshAfterCaseInfoChange() {
    renderCaseInfoBoxes();
    // V1.3.29 A36: 先按新案由/案字重算可用文书类型（选中失效则回落，连带设定选中类型）
    renderDocTypeSelect(false);
    renderDocTypeSelect(true);
    // 材料生成视图：案由/案字变化后，若当前流程仍在该类型可用列表内则维持，否则回落首条
    const matList = getOrgWorkflowsForView(false);
    if (!matList.some(w => w.id === matWorkflowId)) {
        selectMaterialWorkflow(matList.length ? matList[0].id : '', false);
    }
    // 分步生成视图同理
    const stepList = getOrgWorkflowsForView(true);
    if (!stepList.some(w => w.id === stepWorkflowId)) {
        selectStepWorkflow(stepList.length ? stepList[0].id : '');
    }
    // 步骤序列依赖案字推导的案件阶段，必须重解析
    refreshStepsConfig();
    renderSteps();
}

// v1.46 链 D: 「开始生成」按钮已移除，此函数保留为空操作避免调用点报错
function updateStartStepsButtonState() {
    // 无操作——分步生成视图直接展示步骤序列，案件阶段校验由各步骤的「生成本步」按钮承担
}

// v1.24: 构建模板下拉 HTML，按来源分组（标准 / 我的）
// templates: 对象 {key: {name, source, ...}}；selectedKey: 当前选中 key
function buildTemplateSelectHtml(templates, selectedKey) {
    const stdOpts = [], myOpts = [];
    const keys = Object.keys(templates);
    keys.forEach(key => {
        const val = templates[key];
        const name = getTemplateName(val);
        // V1.2.32: 只显示模板名，不再追加任何后缀。
        //   来源由下方 optgroup 分组（标准模板 / 我的模板）表达，章节数在模板内容中本就可见。
        const sel = key === selectedKey ? 'selected' : '';
        const opt = `<option value="${key}" ${sel}>${name}</option>`;
        if (val && val.source === 'mine') myOpts.push(opt); else stdOpts.push(opt);
    });
    // V1.3 A8: 两段式——系统预设（按所选流程过滤 + 通用）在前，我的示例平铺在后
    if (stdOpts.length && myOpts.length) {
        return `<optgroup label="系统预设">${stdOpts.join('')}</optgroup><optgroup label="我的示例">${myOpts.join('')}</optgroup>`;
    } else if (stdOpts.length) {
        return stdOpts.join('');
    } else if (myOpts.length) {
        return `<optgroup label="我的示例">${myOpts.join('')}</optgroup>`;
    }
    return `<option value="">暂无可用示例</option>`;
}

// ===== V1.2.32: 模板内容查看入口（取代 V1.2.29 的「选中即内联展开卡片」）=====
// 设计要点：
//   1. 按需查看——下拉框下方只放一行文字链，内容收在弹窗里。
//      为什么改：V1.2.29 的零点击内联只在「模板内容短」时成立——内容一多会把下方指令、要件等
//      表单项整体推低；且模板数量少、法官记得住时，常驻内容纯属噪音。**可查 ≠ 常驻**。
//   2. 弹窗展示 content 原文，不做结构化加工（PRD 13.5）
//   3. content 为空 → 入口置灰 + hover 提示（沿用 V1.1.2 修改建议按钮 / V1.2.20 确认生成按钮范式，
//      状态前置优于「点击后才提示」）
//   4. 技术约束：原生 <select> 的 <option> 只能放纯文本，无法为每个模板各带一个入口；
//      故入口针对【当前选中】的模板，置于下拉框外侧
const TPL_VIEW_EMPTY_TIP = '该模板暂未配置内容，生成将按默认结构输出';

function renderTemplatePreviewInto(containerId, templateKey) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!templateKey) {
        el.style.display = 'none';
        el.innerHTML = '';
        return;
    }
    const all = (typeof getCurrentTemplates === 'function') ? getCurrentTemplates() : {};
    const tpl = all[templateKey];
    if (!tpl) {
        el.style.display = 'none';
        el.innerHTML = '';
        return;
    }
    const hasContent = !!(tpl.content && tpl.content.trim());
    const icon = '<i class="fas fa-file-alt" style="margin-right:5px;"></i>';
    if (hasContent) {
        el.innerHTML = `<a class="tpl-view-link" href="javascript:void(0)"`
            + ` onclick="openTemplateContentModal('${containerId}')">${icon}查看模板内容</a>`;
    } else {
        el.innerHTML = `<span class="tpl-view-link is-disabled" title="${TPL_VIEW_EMPTY_TIP}">`
            + `${icon}查看模板内容</span>`;
    }
    el.style.display = 'block';
}

// 弹窗展示当前选中模板的 content 原文
function openTemplateContentModal(containerId) {
    const selectId = (containerId === 'matTplPreview') ? 'matTemplate' : 'stepTemplate';
    const sel = document.getElementById(selectId);
    const key = sel ? sel.value : '';
    const all = (typeof getCurrentTemplates === 'function') ? getCurrentTemplates() : {};
    const tpl = all[key];
    if (!tpl || !tpl.content || !tpl.content.trim()) return;
    const name = (typeof getTemplateName === 'function') ? getTemplateName(tpl) : (tpl.name || '模板内容');

    closeTemplateContentModal();

    const overlay = document.createElement('div');
    overlay.id = 'tplContentOverlay';
    overlay.className = 'modal-overlay show';
    overlay.onclick = closeTemplateContentModal;

    const dialog = document.createElement('div');
    dialog.id = 'tplContentModal';
    dialog.className = 'modal-dialog show';
    dialog.style.width = '620px';
    dialog.onclick = function (e) { e.stopPropagation(); };
    dialog.innerHTML = `
        <div class="modal-header">
            <h3>${escapeHtmlForStreaming(name)}</h3>
            <button class="modal-close" onclick="closeTemplateContentModal()"><i class="fas fa-times"></i></button>
        </div>
        <div class="modal-body">
            <pre class="tpl-content-raw">${escapeHtmlForStreaming(tpl.content)}</pre>
        </div>
        <div class="modal-footer">
            <button class="modal-btn-secondary" onclick="closeTemplateContentModal()">关闭</button>
        </div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(dialog);
}

function closeTemplateContentModal() {
    const o = document.getElementById('tplContentOverlay');
    if (o) o.remove();
    const d = document.getElementById('tplContentModal');
    if (d) d.remove();
}

function renderMatTplPreview() {
    const sel = document.getElementById('matTemplate');
    renderTemplatePreviewInto('matTplPreview', sel ? sel.value : '');
}

function renderStepTplPreview() {
    const sel = document.getElementById('stepTemplate');
    renderTemplatePreviewInto('stepTplPreview', sel ? sel.value : '');
}

// V1.3 A7: onMatDocTypeChange 已由 selectMaterialWorkflow 取代（保留空函数避免旧调用点报错）
function onMatDocTypeChange() {
    if (typeof selectMaterialWorkflow === 'function') {
        selectMaterialWorkflow(matWorkflowId, false);
    }
}

// V1.3.29 A36: 指令改按文书类型读取（类型项 + 通用项），我的指令平铺在后
function renderMatReqTemplates(docTypeKey) {
    const container = document.getElementById('matReqTemplates');
    const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
    const std = (typeof getReqTemplatesByDocType === 'function') ? getReqTemplatesByDocType(org, docTypeKey) : [];
    // V1.3.30: 我的指令按所选文书类型过滤（含通用项）
    const mine = (typeof getMyPromptTemplatesFlat === 'function')
        ? (typeof filterMineByDocType === 'function' ? filterMineByDocType(getMyPromptTemplatesFlat(org), docTypeKey) : getMyPromptTemplatesFlat(org))
        : [];
    const templates = [...std, ...mine];
    if (!templates.length) {
        container.innerHTML = '';
        container.style.display = 'none';
        return;
    }
    container.style.display = 'flex';
    // v1.24: 先标准后我的，两类同时存在时中间插分隔线
    const renderTag = t => {
        const cls = t.source === 'mine' ? 'req-template-tag mine' : 'req-template-tag';
        return `<button type="button" class="${cls}" onclick="applyMatReqTemplate(this)" data-text="${(t.text || '').replace(/"/g, '&quot;')}">${t.name}</button>`;
    };
    let html = '';
    if (std.length) html += std.map(renderTag).join('');
    if (mine.length) {
        if (std.length) html += '<span class="req-template-divider"></span>';
        html += mine.map(renderTag).join('');
    }
    container.innerHTML = html;
}

function applyMatReqTemplate(btn) {
    document.getElementById('matRequirement').value = btn.dataset.text.replace(/\\n/g, '\n');
    document.querySelectorAll('#matReqTemplates .req-template-tag').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    syncStepConfigFromMaterial();
}

function syncStepConfigFromMaterial() {
    // V1.3 A7: 两 tab 流程各自独立选择，不再同步文书类型；仅同步模板与指令
    const matTemplateEl = document.getElementById('matTemplate');
    const matRequirementEl = document.getElementById('matRequirement');
    stepTemplate = matTemplateEl ? matTemplateEl.value : stepTemplate;
    stepRequirement = matRequirementEl ? matRequirementEl.value : stepRequirement;
}

function syncMaterialConfigFromStep() {
    const matTemplateEl = document.getElementById('matTemplate');
    const matRequirementEl = document.getElementById('matRequirement');

    // V1.3 A7: 仅回同步模板与指令（流程选择两 tab 独立）
    const templates = getDocTypeTemplateOptions(matDocType);
    const templateKeys = Object.keys(templates);
    if (matTemplateEl) {
        matTemplateEl.innerHTML = buildTemplateSelectHtml(templates, stepTemplate);
        if (templates[stepTemplate]) {
            matTemplateEl.value = stepTemplate;
        } else if (templateKeys.length) {
            matTemplateEl.value = templateKeys[0];
        }
    }

    if (matRequirementEl) matRequirementEl.value = stepRequirement || '';
    renderMatReqTemplates(matDocType);
    renderMatTplPreview();   // V1.2.29: 由分步视图回同步后刷新模板预览
}

function renderStepGenConfig() {
    const templateSelect = document.getElementById('stepTemplate');
    if (!templateSelect) return;

    // V1.3.29 A36: 先渲染文书类型下拉（顺带确定 stepDocType），再渲染该类型下的流程
    renderDocTypeSelect(true);

    // V1.3 A7: 分步生成改为 workflow 平铺卡片单选（仅 type='step' 的裁判文书类流程）
    const workflows = getOrgWorkflowsForView(true);
    if (!workflows.length) {
        // V1.3.30: 可见流程下拉已移除；无可用流程时仅清空态
        templateSelect.innerHTML = '';
        stepWorkflowId = '';
        return;
    }
    if (!workflows.find(wf => wf.id === stepWorkflowId)) {
        selectStepWorkflow(workflows[0].id);
        return;
    }
    selectStepWorkflow(stepWorkflowId);
}

function onStepTemplateChange(templateKey) {
    stepTemplate = templateKey;
    renderStepTplPreview();   // V1.2.29: 切换模板后立即刷新预览
}

function generateByMaterial() {
    if (guardReadOnly('generateByMaterial')) return;
    // V1.3.22 A29: 材料生成无案件阶段概念，案由/案字补全行仅为可选补全，不强制校验
    // v2.22: 全部文件异常时阻止生成
    const stats = getCaseParseStats(caseItem);
    if (stats.total > 0 && stats.success === 0) {
        showNotification('无可用材料，请先上传并解析文件', 'warning');
        return;
    }
    if (selectedMaterialIds.size === 0) {
        showNotification('请先在左侧选择材料', 'warning');
        return;
    }
    // v2.22: 已选材料中无 success 文件时提示（部分异常情况）
    if (getSelectedFiles().length === 0) {
        showNotification('已选材料均解析异常，请重新选择或等待解析完成', 'warning');
        return;
    }
    // v2.23 (任务 8.2): 移除前端 Token 超限前置判断，直接调用 workflow

    const _org = localStorage.getItem('currentBusiness') || 'court';
    const _cw = parseCaseWord(caseItem.caseNumber, _org);
    const allPresets = mergeCaseElements(getAllElementPresets(caseItem.cause, _org, _cw), caseItem.id);
    // v1.27: 要件仅在「裁判文书」(judgment) 时才询问引入
    // V1.3 A7: 文书类型维度已移除，改由所选流程的文书域（domain）判定是否为裁判文书
    const _matWf = getSelectedWorkflow(false);
    const _matDocType = _matWf ? (getWorkflowDomain(_matWf) || '') : '';
    const _hasElements = (allPresets.standard && allPresets.standard.length > 0) || (allPresets.mine && allPresets.mine.length > 0) || (allPresets.case && allPresets.case.length > 0);
    // V1.2.4（清单 1/3）: 全部文书类型均需先经法条确认，再由法条确认回调触发文书渲染
    const proceedToLawConfirm = (answers) => {
        proceedToGenerateWithLaws((laws) => { doGenerateByMaterial(answers, laws); });
    };
    if (_matDocType === 'judgment' && _hasElements) {
        // V1.2: 统一先弹轻量询问弹框；选择「引入案由要件」后打开本案要件抽屉（生成模式）确认答案
        showPreElementConfirmModal(allPresets,
            () => { proceedToLawConfirm(null); },
            (answers) => { proceedToLawConfirm(answers); }
        );
    } else {
        proceedToLawConfirm(null);
    }
}

function autoGenerateWithAllElements() {
    // v2.22: 全部文件异常时阻止生成
    const stats = getCaseParseStats(caseItem);
    if (stats.total > 0 && stats.success === 0) {
        showNotification('无可用材料，请先上传并解析文件', 'warning');
        return;
    }
    if (selectedMaterialIds.size === 0) {
        showNotification('请先在左侧选择材料', 'warning');
        return;
    }
    if (getSelectedFiles().length === 0) {
        showNotification('已选材料均解析异常，请重新选择或等待解析完成', 'warning');
        return;
    }
    // v2.23 (任务 8.2): 移除前端 Token 超限前置判断，直接调用 workflow

    const _org2 = localStorage.getItem('currentBusiness') || 'court';
    const _cw2 = parseCaseWord(caseItem.caseNumber, _org2);
    const allPresets = mergeCaseElements(getAllElementPresets(caseItem.cause, _org2, _cw2), caseItem.id);
    const hasPresets = (allPresets.standard && allPresets.standard.length > 0) || (allPresets.mine && allPresets.mine.length > 0) || (allPresets.case && allPresets.case.length > 0);
    // v1.27: 要件仅在「裁判文书」(judgment) 时才自动引入——V1.3 A7: 以所选流程的文书域判定
    const _autoWf = getSelectedWorkflow(false);
    const _autoIsJudgment = !!(_autoWf && getWorkflowDomain(_autoWf) === 'judgment');

    if (_autoIsJudgment && hasPresets) {
        // v1.48: 列表页直接引入所有可用要件，不弹框确认
        const all = [
            ...((allPresets.standard || []).map(p => ({ ...p, source: 'standard' }))),
            ...((allPresets.mine || []).map(p => ({ ...p, source: 'mine' }))),
            ...((allPresets.case || []).map(p => ({ ...p, source: 'case' })))
        ];
        const elementAnswers = all.map(p => ({
            name: p.name,
            question: p.question,
            answer: (caseElementsAnswers[p.name] || '').trim() || generateMockElementAnswer(p, caseItem)
        }));
        // V1.2.4: 列表页快捷生成同样需经法条确认（要件已自动引入，不再弹框）
        proceedToGenerateWithLaws((laws) => { doGenerateByMaterial(elementAnswers, laws); });
    } else {
        proceedToGenerateWithLaws((laws) => { doGenerateByMaterial(null, laws); });
    }
}

// v2.23 (任务 8.2): 估算已选材料总字数（仅用于超限提示参考，不再做前置拦截）
// v2.25 修复：改用 estimatedTokens 估算（1 token≈1 中文字），避免按文件 size 字节误算导致动辄百万字误触发超限
function getSelectedMaterialCharCount() {
    const files = getSelectedFiles();
    let total = 0;
    files.forEach(f => {
        if (f && typeof f.estimatedTokens === 'number' && f.estimatedTokens > 0) {
            total += f.estimatedTokens;
        } else if (typeof estimateFileTokens === 'function') {
            total += estimateFileTokens(f);
        } else {
            total += 500; // 无 estimatedTokens 时兜底
        }
    });
    return total;
}

// v2.23 (任务 8.6/9.6): workflow 超限异常决策辅助弹框
// V1.3 A7: 参数由 docType 改为所选 workflow 对象
function showWorkflowOverflowModal(workflow) {
    const charCount = getSelectedMaterialCharCount();
    const charWan = (charCount / 10000).toFixed(1);
    const suggestWan = 8; // 硬编码建议上限
    const isJudgment = !!(workflow && getWorkflowDomain(workflow) === 'judgment');

    // 移除已有弹框
    const old = document.getElementById('workflowOverflowOverlay');
    if (old) old.remove();
    const oldDialog = document.getElementById('workflowOverflowModal');
    if (oldDialog) oldDialog.remove();

    const overlay = document.createElement('div');
    overlay.id = 'workflowOverflowOverlay';
    overlay.className = 'modal-overlay show';
    overlay.onclick = function() { closeWorkflowOverflowModal(); };

    const dialog = document.createElement('div');
    dialog.id = 'workflowOverflowModal';
    dialog.className = 'modal-dialog show';
    dialog.style.width = '460px';
    dialog.onclick = function(e) { e.stopPropagation(); };
    dialog.innerHTML = `
        <div class="modal-header">
            <h3><i class="fas fa-exclamation-triangle" style="color:#d97706;"></i> 材料量过大</h3>
            <button class="modal-close" onclick="closeWorkflowOverflowModal()"><i class="fas fa-times"></i></button>
        </div>
        <div class="modal-body">
            <p style="margin:0 0 14px 0;line-height:1.6;color:var(--text-primary);">当前已选材料约 <strong style="color:#d97706;">${charWan}</strong> 万字，建议控制在 <strong>${suggestWan}</strong> 万字以内以保证生成质量。</p>
            <div style="background:var(--bg-secondary);padding:14px 16px;border-radius:8px;font-size:13px;color:var(--text-secondary);line-height:1.8;">
                <div style="margin-bottom:4px;font-weight:600;color:var(--text-primary);">建议操作：</div>
                <div>1. 点击"按材料类型筛选"精简材料</div>
                <div>2. 减少非必要材料的选择</div>
                ${isJudgment ? '<div>3. 切换至分步生成，逐步处理</div>' : ''}
            </div>
        </div>
        <div class="modal-footer">
            <button class="modal-btn-secondary" onclick="closeWorkflowOverflowModal()">取消</button>
            <button class="modal-btn-secondary" onclick="filterMaterialByCategory()"><i class="fas fa-filter" style="margin-right:4px;"></i>按材料类型筛选</button>
            ${isJudgment ? '<button class="modal-btn-primary" onclick="closeOverflowAndSwitchStep()"><i class="fas fa-list-ol" style="margin-right:4px;"></i>切换至分步生成</button>' : ''}
        </div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(dialog);
}

function closeWorkflowOverflowModal() {
    const overlay = document.getElementById('workflowOverflowOverlay');
    const dialog = document.getElementById('workflowOverflowModal');
    if (overlay) overlay.remove();
    if (dialog) dialog.remove();
}

// 按材料类型筛选（打开材料分类筛选）
function filterMaterialByCategory() {
    const modal = document.getElementById('workflowOverflowModal');
    if (modal) modal.remove();
    // 滚动到材料树顶部并高亮分类
    const tree = document.getElementById('materialTree');
    if (tree) {
        tree.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const categories = tree.querySelectorAll('.material-category-header');
        categories.forEach(c => c.style.boxShadow = '0 0 0 2px #2563eb');
        setTimeout(() => categories.forEach(c => c.style.boxShadow = ''), 2000);
    }
    showNotification('请按材料类型勾选所需材料，取消非必要材料', 'info');
}

function closeOverflowAndSwitchStep() {
    const modal = document.getElementById('workflowOverflowModal');
    if (modal) modal.remove();
    switchToStepView({ auto: false });
    showNotification('已切换至分步生成', 'success');
}

function doGenerateByMaterial(elementAnswers, confirmedLaws) {
    // V1.3 A7: 以所选流程为生成入口（不再按文书类型+案字+案由自动匹配）
    const wf = getSelectedWorkflow(false);
    if (!wf) {
        showNotification('请选择生成流程', 'warning');
        return;
    }

    // v2.23 (任务 8.2/9.6): mock workflow 超限异常（材料字数 > 8万 时触发）
    const charCount = getSelectedMaterialCharCount();
    if (charCount > 80000) {
        showWorkflowOverflowModal(wf);
        return;
    }

    // v2.23 (任务 8.8/9.5): 流式输出展示
    const template = document.getElementById('matTemplate').value;
    const templateObj = getCurrentTemplates()[template] || {};
    const templateName = templateObj.name || '';
    // V1.1.2: 取模板 content（内容参考文本）作为第一步生成的结构指引
    const templateContent = templateObj.content || '';
    // V1.2.4: 法条确认环节已确认的适用法条一并传入，作为「法律适用依据」并入正文
    const fullContent = generateMockDocument(caseItem, org, wf, templateName, elementAnswers, templateContent, confirmedLaws);

    startStreamingOutput(fullContent, templateName);
}

// V1.2.4: 已确认法条 → 「法律适用依据」章节 HTML（脚本匹配渲染，不使用大模型生成）
function buildLawSectionHtml(confirmedLaws) {
    if (!confirmedLaws || !confirmedLaws.length) return '';
    const items = confirmedLaws.map(function (l) {
        const name = escapeHtmlForStreaming(l.name || '');
        const content = escapeHtmlForStreaming(l.content || '');
        return '<p>' + name + (content ? '：' + content : '') + '</p>';
    }).join('');
    return '<h3>法律适用依据</h3>' + items;
}

// 生成 Mock 文书内容
// V1.1.2: 两步生成流程——第一步按模板 content 内容指引生成；第二步按匹配 workflow 的格式骨架套版填充占位符
// V1.2.4: 新增 confirmedLaws 参数（法条确认环节结果）；输出统一使用 script-render-doc 脚本渲染样式
// V1.3 A7: 第三参数由 docTypeName 改为所选 workflow 对象（标题取流程名，材料总结分支按文书域判定）
function generateMockDocument(caseData, orgType, workflow, templateName, elementAnswers, templateContent, confirmedLaws) {
    const docTypeName = (workflow && workflow.name) || '法律文书';
    const workflowId = (workflow && workflow.id) || '';
    const cause = caseData.cause || '纠纷';
    const caseName = caseData.caseName || caseData.caseNumber || '';
    const caseNumber = caseData.caseNumber || '';
    const partyA = caseData.partyA || '原告';
    const partyB = caseData.partyB || '被告';
    const courtName = caseData.courtName || 'XX人民法院';
    const title = templateName || docTypeName || '法律文书';

    // v1.71: 正文不再包含「已引入案由要件辅助生成」提示条，生成结果即为实际可用文书

    // ===== 特殊类型分支：材料总结（保持原有逻辑，不参与两步生成）=====
    if (workflow && getWorkflowDomain(workflow) === 'materialSummary') {
        return `<div class="result-doc script-render-doc">
            <h2>${title}</h2>
            <div class="result-doc-meta">案件：${caseName} | 生成时间：${new Date().toLocaleString('zh-CN')}</div>
            <p>案由：${cause}</p>
            <p>当事人：${partyA} 与 ${partyB}</p>
            <h3>一、材料清单</h3>
            <p>根据已选材料，整理形成如下材料清单，包含案件基本信息、证据材料、程序性文书等。</p>
            <h3>二、核心事实摘要</h3>
            <p>${partyA}与${partyB}因${cause}产生争议。结合现有材料，核心事实可归纳如下……</p>
            <h3>三、证据与争议点</h3>
            <p>对现有证据进行梳理，提炼与${cause}相关的主要证据及双方争议焦点。</p>
            <h3>四、待补充或关注事项</h3>
            <p>基于当前材料，建议进一步核实关键事实、补充缺失证据，并关注法律适用问题。</p>
            ${buildLawSectionHtml(confirmedLaws)}
            <p style="text-align:right;margin-top:32px;">${getSignerLabel(orgType)}</p>
            <p style="text-align:right;">${new Date().toLocaleDateString('zh-CN')}</p>
        </div>`;
    }

    // ===== 第一步·按模板 content 内容指引生成 =====
    // 支持两种模板格式：
    //   A. 完整文书结构（含 [占位符]，如裁判文书模板）→ 替换 [占位符] 后直接作为完整文书输出
    //   B. 板块列表（"1. 板块名：描述"格式）→ 按板块生成正文，可继续第二步套格式骨架
    //   C. 空模板 → 回退默认 4 段结构，可继续第二步套格式骨架
    const sections = parseTemplateSections(templateContent);
    let bodyHtml = '';
    let isFullDocTemplate = false;  // 标记是否为完整文书结构模板（A 类）

    if (sections.length > 0) {
        // B 类：板块列表格式
        const cnNums = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
        sections.forEach((sec, idx) => {
            const num = cnNums[idx] || (idx + 1);
            bodyHtml += `<h3>${num}、${escapeHtmlForStreaming(sec.title)}</h3>`;
            bodyHtml += `<p>${generateSectionContent(sec.title, sec.desc, caseData, orgType)}</p>`;
        });
    } else if (templateContent && templateContent.trim()) {
        // A 类：完整文书结构模板（含 [占位符]）——替换 [占位符] 后直接输出，跳过第二步套格式骨架
        isFullDocTemplate = true;
        bodyHtml = applyTemplateContent(templateContent, {
            cause, caseName, caseNumber, partyA, partyB, courtName, orgType
        });
    } else {
        // C 类：空模板回退默认 4 段结构（含法条引用，便于演示文书精修页"法条链接 Ctrl+点击查看"功能）
        bodyHtml = `<h3>一、案件基本情况</h3>
            <p>经审理查明，${partyA}与${partyB}因${cause}产生纠纷。根据已选材料分析，案件基本事实如下...</p>
            <h3>二、证据分析</h3>
            <p>根据当事人提交的证据材料，本院对证据的真实性、合法性、关联性进行了审查...</p>
            <h3>三、本院认为</h3>
            <p>本院认为，本案的争议焦点在于${cause}的相关事实认定和法律适用。行为人因过错侵害他人民事权益造成损害的，应当依照《中华人民共和国民法典》第一千一百六十五条之规定承担侵权责任。结合本案证据与事实，对原告诉讼请求及被告答辩内容逐一分析认定...</p>
            <h3>四、判决/决定结果</h3>
            <p>综上，依照《中华人民共和国民法典》第一千一百六十五条、第一千一百七十九条、第一千一百八十三条、第一千二百零八条，《中华人民共和国道路交通安全法》第七十六条，《中华人民共和国民事诉讼法》第一百六十二条之规定，本院作出如下判决/决定...</p>`;
    }

    // A 类完整文书模板：第一步已生成完整文书，直接返回（不再套格式骨架，避免框架重复）
    if (isFullDocTemplate) {
        return `<div class="result-doc script-render-doc">
            <div class="result-doc-meta" style="margin-bottom:8px;">案件：${caseName} | 生成时间：${new Date().toLocaleString('zh-CN')}</div>
            ${bodyHtml}
            ${buildLawSectionHtml(confirmedLaws)}
        </div>`;
    }

    // ===== 第二步·按匹配 workflow 的格式骨架套版填充占位符 =====
    // V1.2.4: 已确认法条并入正文，供格式骨架或兜底输出一并渲染
    bodyHtml += buildLawSectionHtml(confirmedLaws);
    let formatSkeleton = null;
    try {
        if (workflowId && typeof getAdminWorkflowFormat === 'function') {
            formatSkeleton = getAdminWorkflowFormat(orgType, workflowId);
        }
    } catch (e) { /* ignore */ }

    if (formatSkeleton && formatSkeleton.content) {
        return applyFormatSkeleton(formatSkeleton.content, {
            title, caseName, caseNumber, cause, partyA, partyB, courtName,
            bodyHtml, orgType
        });
    }

    // 未配置格式骨架时直接输出第一步内容
    return `<div class="result-doc script-render-doc">
        <h2>${title}</h2>
        <div class="result-doc-meta">案件：${caseName} | 生成时间：${new Date().toLocaleString('zh-CN')}</div>
        <p>案由：${cause}</p>
        <p>当事人：${partyA} 与 ${partyB}</p>
        ${bodyHtml}
        <p style="text-align:right;margin-top:32px;">${getSignerLabel(orgType)}</p>
        <p style="text-align:right;">${new Date().toLocaleDateString('zh-CN')}</p>
    </div>`;
}

// V1.1.2: 替换模板 content 中的 [占位符] 为 mock 数据（A 类完整文书模板专用）
// [占位符] 为描述性占位符（给 AI 看的格式要求），mock 阶段按关键词匹配替换为真实/mock 数据
function applyTemplateContent(templateContent, ctx) {
    const cause = ctx.cause || '纠纷';
    const partyA = ctx.partyA || '原告';
    const partyB = ctx.partyB || '被告';
    const courtName = ctx.courtName || 'XX人民法院';
    const caseNumber = ctx.caseNumber || '';
    const signer = getSignerLabel(ctx.orgType);
    const now = new Date();
    const year = now.getFullYear();
    const p = n => (n < 10 ? '0' + n : '' + n);
    const dateStr = `${year}年${p(now.getMonth() + 1)}月${p(now.getDate())}日`;
    const cnDateStr = `${year}年${p(now.getMonth() + 1)}月${p(now.getDate())}日`;

    // 从案号提取案字代字与案号（如（2025）苏0105民初123号 → 苏0105 / 民初 / 123）
    let caseWord = 'XX', caseSeq = 'XXX';
    const cnMatch = caseNumber.match(/[（(](\d{4})[)）](\S+?)(民初|民终|刑初|刑终|行初|行终|执|赔|监)(\d+)号/);
    if (cnMatch) {
        caseWord = cnMatch[2];
        caseSeq = cnMatch[4];
    }

    // 通用 mock 数据
    const mockAddr = 'XX市XX区XX路XX号';
    const mockId = 'XXXXXXXXXXXXXXXXXX';
    const mockBirth = 'XXXX年XX月XX日';
    const mockNation = '汉族';
    const mockGender = '男';
    const mockAgent = '张XX';
    const mockLawFirm = 'XX律师事务所律师';
    const mockCompanyPos = '该公司总经理';
    const mockLegalRep = '李XX';
    const mockClerk = '王XX';
    const mockAssistant = '赵XX';
    const mockProcedure = '简易程序';
    const mockCourtSession = '如期到庭参加诉讼';

    // 按 [占位符] 内容关键词匹配替换；未匹配的 [占位符] 替换为 "……"
    let out = templateContent;
    // 先替换包含具体格式的复合占位符（优先级高，避免被通用规则误替换）
    const complexRules = [
        [/\[法院名称[：:][^\]]*\]/g, courtName],
        [/\[原告名称\]/g, partyA],
        [/\[原告姓名\]/g, partyA],
        [/\[被告名称\]/g, partyB],
        [/\[被告姓名\]/g, partyB],
        [/\[原告住所地\]/g, mockAddr],
        [/\[原告现住址\]/g, mockAddr],
        [/\[被告住所地\]/g, mockAddr],
        [/\[被告现住址\]/g, mockAddr],
        [/\[法定代表人姓名\]/g, mockLegalRep],
        [/\[该公司职位[^\]]*\]/g, mockCompanyPos],
        [/\[原告性别\]/g, mockGender],
        [/\[被告性别\]/g, mockGender],
        [/\[XXXX年XX月XX日出生\]/g, mockBirth],
        [/\[原告民族\]/g, mockNation],
        [/\[被告民族\]/g, mockNation],
        [/\[原告公民身份号码\]/g, mockId],
        [/\[被告公民身份号码\]/g, mockId],
        [/\[原告委托诉讼代理人姓名\]/g, mockAgent],
        [/\[被告委托诉讼代理人姓名\]/g, mockAgent],
        [/\[XX律所律师[^\]]*\]/g, mockLawFirm],
        [/\[年份\]/g, String(year)],
        [/\[案字代字\]/g, caseWord],
        [/\[案号\]/g, caseSeq],
        [/\[案由\]/g, cause],
        [/\[立案日期XXXX年XX月XX日\]/g, dateStr],
        [/\[开庭日期XXXX年XX月XX日\]/g, dateStr],
        [/\[适用程序\]/g, mockProcedure],
        [/\[审判员XXX\]/g, signer],
        [/\[审判员姓名\]/g, signer],
        [/\[原告方到庭情况\]/g, `${partyA}${mockCourtSession}`],
        [/\[被告方到庭情况\]/g, `${partyB}${mockCourtSession}`],
        [/\[原告诉讼请求[^\]]*\]/g, '1、……；2、……；3、……（结合材料按原文输出）'],
        [/\[按照原文内容输出事实与理由[^\]]*\]/g, '（结合材料按原文输出事实与理由，不总结、不遗漏）……'],
        [/\[被告答辩内容[^\]]*\]/g, '（引用原文内容输出被告答辩）……'],
        [/\[经审理查明的案件事实[^\]]*\]/g, `经审理查明：${partyA}与${partyB}因${cause}产生纠纷……（结合材料认定案件事实）`],
        [/\[从法院角度[^\]]*\]/g, `本院认为，本案的争议焦点在于${cause}的相关事实认定和法律适用。行为人因过错侵害他人民事权益造成损害的，应当依照《中华人民共和国民法典》第一千一百六十五条之规定承担侵权责任。结合本案证据与事实，对原告诉讼请求及被告答辩内容逐一分析认定……`],
        [/\[结合本案事实及法律法规[^\]]*\]/g, '结合本案事实及《中华人民共和国民法典》《中华人民共和国民事诉讼法》等相关法律法规进行综合论述'],
        // 模板原文为"依照《[相关法律法规及条款]》之规定"，替换值吃掉尾部》避免重复
        [/\[相关法律法规及条款\]》/g, '中华人民共和国民法典》第一千一百六十五条、第一千一百七十九条、第一千一百八十三条、第一千二百零八条，《中华人民共和国道路交通安全法》第七十六条，《中华人民共和国民事诉讼法》第一百六十二条'],
        [/\[相关法律法规及条款\]/g, '《中华人民共和国民法典》第一千一百六十五条、第一千一百七十九条、第一千一百八十三条、第一千二百零八条，《中华人民共和国道路交通安全法》第七十六条，《中华人民共和国民事诉讼法》第一百六十二条'],
        [/\[判决主文第一项\]/g, '……'],
        [/\[判决主文第二项\]/g, '……'],
        [/\[XXX\]/g, 'XXX'],
        [/\[负担方\]/g, partyB],
        [/\[上级法院名称\]/g, 'XX市中级人民法院'],
        [/\[二○XX年XX月XX日\]/g, cnDateStr],
        [/\[法官助理姓名\]/g, mockAssistant],
        [/\[书记员姓名\]/g, mockClerk],
        // 程序段（含嵌套占位符的整段）
        [/\[原告XXXXXX[^\]]*\]/g, `${partyA}诉${partyB}${cause}一案，本院于${dateStr}立案后，依法适用${mockProcedure}由${signer}公开开庭进行了审理。${partyA}与${partyB}均${mockCourtSession}，本案现已审理终结。`]
    ];
    complexRules.forEach(([reg, val]) => { out = out.replace(reg, val); });
    // 剩余未匹配的 [占位符] 替换为 "……"
    out = out.replace(/\[[^\]]*\]/g, '……');

    // 纯文本转 HTML：按空行分段为 <p>，保留换行
    const paragraphs = out.split(/\n\s*\n/);
    const html = paragraphs.map(para => {
        const trimmed = para.trim();
        if (!trimmed) return '';
        return '<p style="line-height:1.9;margin:0 0 12px 0;">' + escapeHtmlForStreaming(trimmed).replace(/\n/g, '<br>') + '</p>';
    }).join('');
    return html;
}

// V1.1.2: 解析模板 content 中的板块列表
// 支持格式："1. 板块名：描述" 或 "1. 板块名" （冒号后为描述）
function parseTemplateSections(templateContent) {
    if (!templateContent || !templateContent.trim()) return [];
    const sections = [];
    const lines = templateContent.split(/\r?\n/);
    const reg = /^\s*\d+[\.、\)]\s*(.+?)$/;
    for (const line of lines) {
        const m = line.match(reg);
        if (m) {
            const rest = m[1].trim();
            const parts = rest.split(/[：:]/);
            const title = (parts[0] || '').trim();
            const desc = parts.slice(1).join('：').trim();
            if (title) sections.push({ title, desc });
        }
    }
    return sections;
}

// V1.1.2: 根据板块名生成 mock 内容（按关键词匹配）
function generateSectionContent(title, desc, caseData, orgType) {
    const cause = caseData.cause || '纠纷';
    const partyA = caseData.partyA || '原告';
    const partyB = caseData.partyB || '被告';
    const t = (title || '');
    if (t.indexOf('诉请') >= 0 || t.indexOf('诉讼请求') >= 0 || t.indexOf('原告诉') >= 0) {
        return `${partyA}提出诉讼请求：...（结合材料归纳原告的诉讼请求及事实理由）`;
    }
    if (t.indexOf('答辩') >= 0 || t.indexOf('抗辩') >= 0 || t.indexOf('被告诉') >= 0 || t.indexOf('上诉人') >= 0) {
        return `${partyB}答辩：...（结合材料归纳被告的答辩意见及抗辩理由）`;
    }
    if (t.indexOf('争议焦点') >= 0 || t.indexOf('争议') >= 0) {
        return `本案争议焦点为：...（结合双方主张提炼核心争议）`;
    }
    if (t.indexOf('事实') >= 0 && t.indexOf('认定') >= 0) {
        return `经审理查明：${partyA}与${partyB}因${cause}产生纠纷...（结合材料认定案件事实）`;
    }
    if (t.indexOf('事实') >= 0) {
        return `经审理查明：${partyA}与${partyB}因${cause}产生纠纷...（结合材料归纳案件事实）`;
    }
    // V1.2.29: 法律适用分支——B 类模板显式设「法律适用依据」章节后，生成结果必须含法条。
    //   背景：模板补齐 content 后生成由 C 类兜底切到 B 类，而 B 类原先不输出法条，
    //   会掐断「文书精修页法条链接 Ctrl+点击查看」的演示链路，故在此补回。
    //   匹配词刻意不含裸「依据」——避免误吞「执行依据」「报告义务依据」等非法条章节。
    if (t.indexOf('法律适用') >= 0 || t.indexOf('法律依据') >= 0 || t.indexOf('法条') >= 0) {
        return `本案适用的法律适用依据为：《中华人民共和国民法典》第一千一百六十五条、第一千一百七十九条、第一千一百八十三条、第一千二百零八条，《中华人民共和国道路交通安全法》第七十六条，《中华人民共和国民事诉讼法》第一百六十二条。（结合本案事实准确引用具体条款）`;
    }
    if (t.indexOf('理由') >= 0 || t.indexOf('认为') >= 0) {
        return `本院认为，本案的争议焦点在于${cause}的相关事实认定和法律适用...（结合要件与证据进行说理）`;
    }
    if (t.indexOf('裁判结果') >= 0 || t.indexOf('判决') >= 0 || t.indexOf('主文') >= 0) {
        return `综上，依照相关法律规定，判决如下：...（裁判主文）`;
    }
    if (desc) {
        return `${desc}（结合材料生成具体内容）`;
    }
    return `（结合材料生成${title}相关内容）`;
}

// V1.1.2: 按格式骨架套版填充占位符
// 支持占位符：{{courtName}} {{caseNumber}} {{caseName}} {{cause}} {{partyA}} {{partyB}}
//             {{title}} {{body}} {{signer}} {{date}}
// v1.71: {{elementHint}} 不再写入正文，占位符映射保留仅用于兼容历史骨架数据（恒替换为空串）
function applyFormatSkeleton(skeleton, ctx) {
    let out = skeleton;
    const dateStr = new Date().toLocaleDateString('zh-CN');
    const replacements = {
        '{{courtName}}': ctx.courtName || '',
        '{{caseNumber}}': ctx.caseNumber || '',
        '{{caseName}}': ctx.caseName || '',
        '{{cause}}': ctx.cause || '',
        '{{partyA}}': ctx.partyA || '',
        '{{partyB}}': ctx.partyB || '',
        '{{title}}': ctx.title || '',
        '{{body}}': ctx.bodyHtml || '',
        '{{signer}}': getSignerLabel(ctx.orgType),
        '{{date}}': dateStr,
        '{{elementHint}}': ''
    };
    Object.entries(replacements).forEach(([k, v]) => {
        out = out.split(k).join(v);
    });
    return `<div class="result-doc script-render-doc">${out}</div>`;
}

function getSignerLabel(orgType) {
    if (orgType === 'procuratorate') return '检察员';
    if (orgType === 'justice') return '复议机关';
    return '审判员';
}

// ===== 方法2 - 分步生成 =====
function initStepsGen() {
    refreshStepsConfig();
    renderStepGenConfig();
    resetStepFlowUI();
    renderSteps();
    // V1.3.22 A29: 分步生成视图初始化后刷新案由/案字两列常显区（替代 v1.45 案件阶段行）
    renderCaseInfoBoxes();
    updateStartStepsButtonState();
}

// 重置分步生成流程 UI（切换 tab/文书类型时调用）
function resetStepFlowUI() {
    // v1.46 链 D: 移除 stepGenerationStarted 与 startStepsBtn 控制
    // 分步生成视图直接展示 stepFlowArea，仅重置底部 nextArea
    const nextArea = document.getElementById('stepNextActionArea');
    if (nextArea) nextArea.style.display = 'none';
}

function refreshStepsConfig() {
    // V1.3 A7: 步骤序列按所选分步流程的文书域（判决书类）+ 案件阶段解析；
    // 「步骤方案」下拉已由流程卡片取代，currentStepPlanId 直接取所选流程
    const wf = getSelectedWorkflow(true);
    const docTypeKey = wf ? (getWorkflowDomain(wf) || 'judgment') : '';
    currentStepPlanId = stepWorkflowId;
    const caseWord = extractCaseWordFromCaseNumber();
    const cause = extractCauseFromCase();
    // v1.45 链 C: 获取当前案件阶段，按案件阶段解析步骤序列
    const caseStage = getCurrentCaseStage();
    // v1.46 链 D: 判决书类型案件阶段未明确时（无案字）不展示步骤序列
    // 用户经案字补全行选择案字后自动渲染对应的 5步/6步序列（V1.3.22 A29）
    // v1.46: 再审暂不支持分步生成，同样置空步骤序列
    if (docTypeKey === 'judgment' && (!caseStage || caseStage === 'retrial')) {
        stepsConfig = [];
        stepStates = [];
        stepData = {};
        return;
    }
    stepsConfig = getStepsConfigForDocTypeWithFallback(docTypeKey, caseWord, cause, currentStepPlanId, caseStage);
    stepStates = stepsConfig.map(() => 'waiting');
    stepData = {};
    // v2.35: 重置后尝试恢复本案上次内容（签名匹配才生效），实现「每次进入分步生成展示上次内容」
    restoreStepDraft();
}

// v1.22: 从当前案件案号提取案字（如 民初/民终/刑初...）
// V1.3.22 A29: 优先读案件已保存的 caseWord 字段（补全/案号编辑后），再扫描案号
function extractCaseWordFromCaseNumber() {
    try {
        if (typeof caseItem !== 'undefined' && caseItem && caseItem.caseWord) return caseItem.caseWord;
        if (typeof currentCase !== 'undefined' && currentCase && currentCase.caseWord) return currentCase.caseWord;
        const cn = (typeof currentCaseNumber !== 'undefined' && currentCaseNumber)
            || (typeof currentCase !== 'undefined' && currentCase && currentCase.caseNumber)
            || (typeof caseItem !== 'undefined' && caseItem && caseItem.caseNumber)
            || '';
        if (!cn) return '';
        const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
        const wordList = (typeof caseWordListByOrg !== 'undefined' && caseWordListByOrg[org]) || [];
        for (const w of wordList) {
            if (cn.indexOf(w) >= 0) return w;
        }
    } catch (e) { /* ignore */ }
    return '';
}

// v1.45 链 C: 获取当前案件阶段（V1.3.22 A29 起为内部逻辑，无用户可见选择器）
// 仅按案字→阶段映射自动判定（案字优先取案件已保存的 caseWord 字段）
// 返回: 'first' / 'second' / 'retrial' / '' (空表示未确定，无案字)
function getCurrentCaseStage() {
    const caseWord = extractCaseWordFromCaseNumber();
    if (caseWord && typeof getCaseStageByCaseWord === 'function') {
        return getCaseStageByCaseWord(caseWord);
    }
    return '';
}

// v1.32: 从当前案件提取案由（用于 workflow 双维度匹配）
function extractCauseFromCase() {
    try {
        if (typeof caseItem !== 'undefined' && caseItem && caseItem.cause) {
            return caseItem.cause;
        }
        if (typeof currentCase !== 'undefined' && currentCase && currentCase.cause) {
            return currentCase.cause;
        }
    } catch (e) { /* ignore */ }
    return '';
}

// v1.22: 优先走 case-data.js 的 getStepsConfigForDocType（按案字匹配 workflow）
// v1.28: 仅匹配分步型 workflow（type='step'）
// v1.32: 匹配维度升级为案字+案由
// v1.45 链 C: 增加 caseStage 参数，优先按案件阶段解析步骤序列
// 保留原有 fallback 逻辑：未匹配到 workflow 时回退到内置 stepConfigsByOrg
function getStepsConfigForDocTypeWithFallback(docTypeKey, caseWord, cause, stepPlanId, caseStage) {
    // 1. 优先用 case-data.js 的全局函数（读 localStorage.adminWorkflows）
    if (typeof getWorkflowsForDocType === 'function' && docTypeKey) {
        const org = (typeof currentBusiness !== 'undefined') ? currentBusiness : 'court';
        // v1.28: 仅取分步型 workflow
        const workflows = getWorkflowsForDocType(org, docTypeKey, 'step');
        if (workflows.length > 0) {
            // 优先用用户选中的 workflow
            if (stepPlanId) {
                const selected = workflows.find(w => w.id === stepPlanId);
                if (selected && Array.isArray(selected.steps) && selected.steps.length > 0) {
                    return selected.steps;
                }
            }
            // 否则按案字+案由+案件阶段匹配
            if (typeof getStepsConfigForDocType === 'function') {
                const steps = getStepsConfigForDocType(docTypeKey, caseWord, cause, caseStage);
                if (steps && steps.length > 0) return steps;
            }
        }
    }
    // 2. fallback：内置 stepConfigsByOrg + fallbackMap（v1.45 起按案件阶段解析）
    const orgConfigs = (typeof stepConfigsByOrg !== 'undefined')
        ? (stepConfigsByOrg[org] || stepConfigsByOrg.court)
        : {};
    // v1.45 链 C: 优先用 resolveStepsByCaseStage（按案件阶段），无 caseStage 时回退 resolveStepsByCaseWord
    const resolveFn = (entry) => {
        if (caseStage && typeof resolveStepsByCaseStage === 'function') {
            return resolveStepsByCaseStage(entry, caseStage);
        }
        if (typeof resolveStepsByCaseWord === 'function') {
            return resolveStepsByCaseWord(entry, caseWord);
        }
        return entry;
    };
    if (docTypeKey && orgConfigs[docTypeKey]) {
        return resolveFn(orgConfigs[docTypeKey]);
    }

    const fallbackMap = {
        reconsideration: 'review',
        notice: 'review',
        court: 'prosecution'
    };
    const key = fallbackMap[docTypeKey];
    if (key && orgConfigs[key]) {
        return resolveFn(orgConfigs[key]);
    }

    const firstDocType = Object.keys(getCurrentDocTypes())[0];
    if (firstDocType && orgConfigs[firstDocType]) {
        return resolveFn(orgConfigs[firstDocType]);
    }

    const firstEntry = Object.values(orgConfigs)[0] || [];
    return resolveFn(firstEntry);
}

// v2.21: 构建步骤依赖提示 HTML
// 规则：
//   - 无 prev_step 依赖：显示蓝色信息条"本步无前置依赖"
//   - 必填依赖未完成：显示红色阻止条"需先完成：XX（未完成）"，调用方应据此禁用生成本步按钮
//   - 可选依赖未完成：显示黄色警告条"建议先完成：XX（未完成）；可空值执行"
//   - 所有依赖已完成：显示蓝色信息条"前置依赖已完成：XX（已完成）"
function buildStepDependencyHintHtml(stepIdx) {
    const step = stepsConfig[stepIdx];
    if (!step || !Array.isArray(step.inputs)) return '';

    const prevDeps = step.inputs.filter(inp => inp.source === 'prev_step' && inp.fromStep);
    // v1.60: 无前置依赖的步骤（如第一步）不显示依赖提示条，直接返回空串
    if (prevDeps.length === 0) return '';

    // 解析依赖项的完成状态
    const depStatuses = prevDeps.map(dep => {
        const fromIdx = stepsConfig.findIndex(s => s.id === dep.fromStep);
        const fromName = fromIdx >= 0 ? stepsConfig[fromIdx].name : dep.fromStep;
        const done = fromIdx >= 0 && stepStates[fromIdx] === 'done';
        return { ...dep, fromName, fromIdx, done };
    });

    const allDone = depStatuses.every(d => d.done);
    const hasRequired = depStatuses.some(d => d.required);
    const requiredUndone = depStatuses.filter(d => d.required && !d.done);
    const optionalUndone = depStatuses.filter(d => !d.required && !d.done);

    if (allDone) {
        const doneNames = depStatuses.map(d => d.fromName).join('、');
        return `<div class="step-dependency-hint info"><i class="fas fa-check-circle"></i><span>前置依赖已完成：${doneNames}</span></div>`;
    }

    // 必填依赖未完成 → 阻止
    if (requiredUndone.length > 0) {
        const items = depStatuses.map(d => {
            const icon = d.done ? 'fa-check-circle' : 'fa-times-circle';
            const status = d.done ? '已完成' : '未完成';
            const reqTag = d.required ? '必填' : '选填';
            return `<span class="dep-item"><i class="fas ${icon}"></i>${d.fromName}<span class="dep-status">（${reqTag}·${status}）</span></span>`;
        }).join('');
        const undoneNames = requiredUndone.map(d => d.fromName).join('、');
        return `<div class="step-dependency-hint blocked"><i class="fas fa-ban"></i><span>需先完成：${undoneNames}（未完成）<br>${items}</span></div>`;
    }

    // 仅可选依赖未完成 → 警告
    if (optionalUndone.length > 0) {
        const items = depStatuses.map(d => {
            const icon = d.done ? 'fa-check-circle' : 'fa-exclamation-circle';
            const status = d.done ? '已完成' : '未完成';
            const reqTag = d.required ? '必填' : '选填';
            return `<span class="dep-item"><i class="fas ${icon}"></i>${d.fromName}<span class="dep-status">（${reqTag}·${status}）</span></span>`;
        }).join('');
        const undoneNames = optionalUndone.map(d => d.fromName).join('、');
        return `<div class="step-dependency-hint warning"><i class="fas fa-exclamation-triangle"></i><span>建议先完成：${undoneNames}（未完成）；当前配置为选填，可空值执行<br>${items}</span></div>`;
    }

    return '';
}

function renderSteps() {
    const list = document.getElementById('stepsList');
    // v1.46 链 D: step-view-hint 显隐控制
    const viewHint = document.getElementById('stepViewHint');
    if (!stepsConfig.length) {
        // V1.3.22 A29: 案字未识别时给出友好提示，并隐藏 step-view-hint
        // V1.3 A7: 以选中分步流程的文书域判定（分步流程均为判决书类）
        const wf = (typeof getSelectedWorkflow === 'function') ? getSelectedWorkflow(true) : null;
        const isJudgment = !!(wf && getWorkflowDomain(wf) === 'judgment');
        const stage = (typeof getCurrentCaseStage === 'function') ? getCurrentCaseStage() : '';
        let hint = '暂无步骤配置';
        let hideHint = false;
        if (isJudgment && stage === 'retrial') {
            // v1.46: 再审暂不支持分步生成
            hint = '再审案件暂不支持分步生成，请使用材料生成';
            hideHint = true;
        } else if (isJudgment && !stage) {
            hint = '请先选择案字，系统将按案字判定审理阶段并展示对应步骤序列（一审 5 步 / 二审 6 步）';
            hideHint = true;
        }
        list.innerHTML = `<div style="color:var(--text-muted);padding:20px;text-align:center;">${hint}</div>`;
        if (viewHint) viewHint.style.display = hideHint ? 'none' : '';
        updateStepDraftBar();
        return;
    }
    if (viewHint) viewHint.style.display = '';

    // 确保每一步都有 material Set；未初始化时默认为空，由用户手动选择
    stepsConfig.forEach(s => {
        if (!stepData[s.id]) {
            stepData[s.id] = { items: [], materials: new Set() };
        }
    });

    // v1.55: 单步视图——计算当前查看步骤索引
    // 仅生成中（isGenerating）时强制聚焦 current 步骤；非生成中允许用户自由切换查看任意步骤
    const viewIdx = (function() {
        if (isGenerating) {
            const genIdx = stepStates.findIndex(st => st === 'current');
            if (genIdx >= 0) { expandedStepIndex = genIdx; return genIdx; }
        }
        if (expandedStepIndex >= 0 && expandedStepIndex < stepsConfig.length) return expandedStepIndex;
        const firstUndone = stepStates.findIndex(st => st !== 'done');
        const idx = firstUndone >= 0 ? firstUndone : stepsConfig.length - 1;
        expandedStepIndex = idx;
        return idx;
    })();

    // v1.53: 渲染顶部水平 Stepper（取代手风琴堆叠）
    const stepperEl = document.getElementById('stepStepper');
    if (stepperEl) {
        stepperEl.innerHTML = stepsConfig.map((ss, ii) => {
            const st = stepStates[ii];
            // v1.55: 当前查看步骤（viewIdx）显示 current 高亮（主题色+outline），其他按 stepStates 显示 done/waiting
            const cls = ii === viewIdx ? 'current' : (st === 'done' ? 'done' : 'waiting');
            const numContent = st === 'done' ? '<i class="fas fa-check"></i>' : (ii + 1);
            const lineCls = st === 'done' ? 'done' : '';
            const line = ii < stepsConfig.length - 1 ? `<span class="step-line ${lineCls}"></span>` : '';
            return `<div class="step-node ${cls}" onclick="selectStep(${ii})" style="cursor:pointer" title="${escapeHtmlForStreaming(ss.name)}"><span class="sn-num">${numContent}</span><span>${escapeHtmlForStreaming(ss.name)}</span></div>${line}`;
        }).join('');
    }

    // v1.53: 单步视图——仅渲染当前查看步骤
    list.innerHTML = (() => {
        const i = viewIdx;
        const s = stepsConfig[i];
        const state = stepStates[i];
        const data = stepData[s.id];
        let contentHtml = '';

        if (state === 'current' && isGenerating) {
            contentHtml = '<div class="step-skeleton"><div class="step-skeleton-line" style="width:90%"></div><div class="step-skeleton-line" style="width:70%"></div><div class="step-skeleton-line" style="width:80%"></div></div>';
        } else if (state === 'done' && data) {
            // v1.53: done 状态按"子内容块"拆分为独立只读卡片展示
            // 数据源 stepData[stepId].items 数组，每项一个子块；文本前缀"子块名："即子块标题
            // 至少一项有冒号前缀→多块拆分；全部无冒号→单块（如事实认定沿用单块不拆，块名=步骤名）
            const items = data.items || [];
            const hasColonPrefix = items.some(it => typeof it === 'string' && it.indexOf('：') > 0);
            if (hasColonPrefix) {
                const blocksHtml = items.map((item, bIdx) => {
                    let blockName = s.name;
                    let blockText = item;
                    const colonIdx = item.indexOf('：');
                    if (colonIdx > 0) {
                        blockName = item.substring(0, colonIdx);
                        blockText = item.substring(colonIdx + 1);
                    }
                    return `
                        <div class="step-block-card" id="stepBlock_${i}_${bIdx}">
                            <div class="step-block-body" id="stepBlockBody_${i}_${bIdx}">
                                <div class="step-block-name">${escapeHtmlForStreaming(blockName)}</div>
                                <div class="step-block-text">${escapeHtmlForStreaming(blockText)}</div>
                            </div>
                        </div>
                    `;
                }).join('');
                contentHtml = `<div class="step-blocks">${blocksHtml}</div>`;
            } else {
                // v1.59: 单块（事实认定等）不套卡片包装，直接展示纯文本（继承 .step-content-area 排版）
                const singleText = items.join('\n');
                contentHtml = `<div style="white-space:pre-wrap">${escapeHtmlForStreaming(singleText)}</div>`;
            }

            // v1.61: 优化记录（含「优化前原始内容」回填入口；历史各轮回填恢复该轮结束时的完整内容）
            if (data.followUps && data.followUps.length > 0 && data.originalItems) {
                const originalPreview = (data.originalItems.join(' ') || '').replace(/\s+/g, ' ');
                const originalEntry = `
                    <div class="step-followup-item">
                        <div class="step-followup-q"><i class="fas fa-file-alt"></i> 优化前原始内容</div>
                        <div class="step-followup-a"><i class="fas fa-comment-dots"></i> ${escapeHtmlForStreaming(originalPreview.length > 60 ? originalPreview.substring(0, 60) + '…' : originalPreview)}</div>
                        <div class="step-followup-actions">
                            <button class="step-action-btn" onclick="restoreStepOriginal(${i})"><i class="fas fa-undo"></i> 回填</button>
                        </div>
                    </div>
                `;
                const historyItems = data.followUps.slice(0, -1).map((f, idx) => {
                    // v1.62: 该轮的"生成内容"展示=该轮优化前的块内容记录（而非 mock 答案文本）
                    // 解析链：f.beforeItems（新数据）→ idx=0 用 originalItems → idx>0 用上一轮 appliedItems → 兜底 f.a
                    let beforeArr = f.beforeItems;
                    if (!beforeArr && idx === 0 && data.originalItems) beforeArr = data.originalItems;
                    if (!beforeArr && idx > 0 && data.followUps[idx - 1] && data.followUps[idx - 1].appliedItems) beforeArr = data.followUps[idx - 1].appliedItems;
                    const answerHtml = beforeArr
                        ? `<div class="step-followup-a" style="white-space:pre-wrap"><i class="fas fa-comment-dots"></i> ${escapeHtmlForStreaming(beforeArr.map(it => { const t = (it || '').replace(/\s+/g, ' ').trim(); return '· ' + (t.length > 60 ? t.substring(0, 60) + '…' : t); }).join('\n'))}</div>`
                        : `<div class="step-followup-a"><i class="fas fa-comment-dots"></i> ${escapeHtmlForStreaming(f.a)}</div>`;
                    return `
                    <div class="step-followup-item">
                        <div class="step-followup-q"><i class="fas fa-question-circle"></i> 第 ${idx + 1} 轮：${escapeHtmlForStreaming(f.q)}</div>
                        ${answerHtml}
                        <div class="step-followup-actions">
                            <button class="step-action-btn" onclick="backfillStepOptimization(${i}, ${idx})"><i class="fas fa-undo"></i> 回填</button>
                            <button class="step-action-btn danger" onclick="deleteStepOptimization(${i}, ${idx})"><i class="fas fa-trash-alt"></i> 删除</button>
                        </div>
                    </div>
                `;}).join('');
                contentHtml += `
                    <details class="step-optimization-history">
                        <summary>优化记录（已优化 ${data.followUps.length} 轮，可回填历史状态）</summary>
                        ${originalEntry}
                        ${historyItems}
                    </details>
                `;
            }
        }

        const materialsHtml = renderStepMaterials(s.id);
        const effectiveMats = getEffectiveStepMaterials(s.id);
        const matCount = effectiveMats.size;

        // 已完成步骤展示已选材料摘要
        const selectedMatsSummaryHtml = (state === 'done' && data)
            ? buildStepSelectedMaterialsSummary(effectiveMats)
            : '';

        // 当前生成中的步骤默认展开；其他按用户选择展开
        let isExpanded = (i === expandedStepIndex);
        if (state === 'current') {
            isExpanded = true;
            expandedStepIndex = i;
        }

        // 步骤输入模式（合规要求）：
        //   - manualOnly: 仅直接输入（裁判结果），不展示材料区/生成本步/直接输入按钮
        //     waiting 状态直接展示输入框+友好提示，用户打字即交互，无需点击按钮
        //   - allowDirectInput: 既支持材料生成也支持直接输入（二审事实认定）
        //   - 默认: 仅材料生成，不展示直接输入按钮
        const isManualOnly = !!s.manualOnly;
        const showDirectInput = !isManualOnly && !!s.allowDirectInput;
        const showGenerate = !isManualOnly;
        const showMaterials = !isManualOnly;

        const matCountHtml = showMaterials ? `<span class="step-acc-mat-count">已选 ${matCount} 件</span>` : '';
        const materialsAreaHtml = showMaterials ? materialsHtml : '';
        const matsSummaryHtml = showMaterials ? selectedMatsSummaryHtml : '';
        // manualOnly 步骤无前置依赖，跳过依赖提示条
        const depHintHtml = isManualOnly ? '' : buildStepDependencyHintHtml(i);

        // manualOnly 步骤（裁判结果）waiting 状态直接展示输入框，无需点击「直接输入」按钮
        let manualInputHtml = '';
        if (isManualOnly && state === 'waiting' && !isGenerating) {
            manualInputHtml = `
                <div class="step-manual-hint"><i class="fas fa-info-circle"></i><span>本步为法官主观判断内容，合规要求不由 AI 生成，请直接在下方输入框填写裁判结果</span></div>
                <textarea class="step-edit-textarea" id="stepDirectInput_${i}" placeholder="请直接输入裁判结果，支持多段（每行一段）..."></textarea>
                <div class="step-actions">
                    <button class="step-action-btn save" onclick="saveDirectInput(${i})"><i class="fas fa-save"></i> 保存</button>
                </div>
            `;
        }

        return `
            <div class="step-accordion ${state === 'current' ? 'current' : ''} ${state === 'done' ? 'done' : ''} ${isExpanded ? 'expanded' : ''}" id="step_${i}">
                <div class="step-acc-header" onclick="toggleStep(${i})">
                    <div class="step-acc-title">
                        <div class="step-acc-num ${state}">${state === 'done' ? '<i class="fas fa-check"></i>' : (i + 1)}</div>
                        <span>${s.name}</span>
                        ${matCountHtml}
                    </div>
                    <div style="display:flex;align-items:center;gap:12px;">
                        <span class="step-acc-status ${state}">${state === 'current' ? '生成中' : (state === 'done' ? '已完成' : '等待中')}</span>
                        <i class="fas fa-chevron-down step-acc-toggle"></i>
                    </div>
                </div>
                <div class="step-acc-body">
                    ${depHintHtml}
                    ${materialsAreaHtml}
                    ${matsSummaryHtml}
                    <div class="step-content-area" id="stepContent_${i}">${contentHtml}</div>
                    ${manualInputHtml}
                    ${state === 'done' ? `
                        <div class="step-actions">
                            <button class="step-action-btn" onclick="editStep(${i})"><i class="fas fa-edit"></i> 编辑</button>
                            ${showGenerate ? `
                                <button class="step-action-btn" onclick="regenerateStep(${i})"><i class="fas fa-redo"></i> 重新生成</button>
                                <button class="step-action-btn" onclick="contentOptimizeStep(${i})" ${((stepData[s.id].followUps || []).length >= 3) ? 'disabled title="已达到最大优化轮次（3 轮）"' : ''}><i class="fas fa-magic-wand-sparkles"></i> 内容优化${((stepData[s.id].followUps || []).length > 0) ? `（${(stepData[s.id].followUps || []).length}/3）` : ''}</button>
                            ` : ''}
                        </div>
                    ` : (state === 'waiting' && !isGenerating ? `
                        <div class="step-actions">
                            ${showDirectInput ? `<button class="step-action-btn" onclick="directInputStep(${i})"><i class="fas fa-keyboard"></i> 直接输入</button>` : ''}
                            ${showGenerate ? (() => {
                                // v2.21: 必填依赖未完成时置灰生成本步按钮
                                const step = stepsConfig[i];
                                const prevDeps = (step.inputs || []).filter(inp => inp.source === 'prev_step' && inp.fromStep);
                                const requiredUndone = prevDeps.some(dep => {
                                    const fromIdx = stepsConfig.findIndex(s => s.id === dep.fromStep);
                                    return dep.required && (fromIdx < 0 || stepStates[fromIdx] !== 'done');
                                });
                                if (requiredUndone) {
                                    return `<button class="step-action-btn primary" disabled title="需先完成必填前置步骤"><i class="fas fa-play"></i> 生成本步</button>`;
                                }
                                return `<button class="step-action-btn primary" onclick="generateSingleStepManually(${i})"><i class="fas fa-play"></i> 生成本步</button>`;
                            })() : ''}
                        </div>
                    ` : '')}
                </div>
            </div>
        `;
    })();

    // v1.58: 恢复底部上一步/下一步导航（与 Stepper 节点点击双导航，提升可发现性）
    const navEl = document.getElementById('stepNav');
    if (navEl) {
        const prev = viewIdx > 0 ? `<button class="step-nav-btn" onclick="selectStep(${viewIdx - 1})"><i class="fas fa-chevron-left"></i> 上一步</button>` : `<span></span>`;
        const next = viewIdx < stepsConfig.length - 1 ? `<button class="step-nav-btn primary" onclick="selectStep(${viewIdx + 1})">下一步 <i class="fas fa-chevron-right"></i></button>` : `<span></span>`;
        navEl.innerHTML = prev + next;
    }

    updateStepGenerationButtons();
    // v2.35: 每次渲染即落盘（生成完成/编辑/追问/选材料后自动保存），并刷新顶部草稿条
    saveStepDraft();
    updateStepDraftBar();
}

// v2.19: 用户手动触发某一步的生成（替代原【生成剩余步骤】按钮）
async function generateSingleStepManually(index) {
    if (guardReadOnly('generateSingleStepManually')) return;
    if (isGenerating) return;
    if (index < 0 || index >= stepsConfig.length) return;
    if (stepStates[index] === 'done') return;

    const step = stepsConfig[index];
    // 合规例外：manualOnly 步骤（裁判结果）不允许 AI 生成，UI 已隐藏按钮，此处防御性拦截
    if (step.manualOnly) {
        showNotification('该步骤仅支持直接输入，不支持系统生成', 'warning');
        return;
    }

    // v2.21: 校验必填前置依赖是否已完成
    const requiredUndoneDeps = (step.inputs || [])
        .filter(inp => inp.source === 'prev_step' && inp.fromStep && inp.required)
        .filter(dep => {
            const fromIdx = stepsConfig.findIndex(s => s.id === dep.fromStep);
            return fromIdx < 0 || stepStates[fromIdx] !== 'done';
        });
    if (requiredUndoneDeps.length > 0) {
        const fromNames = requiredUndoneDeps.map(d => {
            const fromIdx = stepsConfig.findIndex(s => s.id === d.fromStep);
            return fromIdx >= 0 ? stepsConfig[fromIdx].name : d.fromStep;
        }).join('、');
        showNotification(`「${step.name}」需先完成：${fromNames}`, 'warning');
        return;
    }

    // 校验该步是否已选择材料
    const stepId = step.id;
    const stepTitle = step.name;  // v2.21: 字段从 title 改为 name
    const mats = getEffectiveStepMaterials(stepId);
    if (mats.size === 0) {
        showNotification(`请为「${stepTitle}」至少选择 1 件材料`, 'warning');
        const el = document.getElementById(`step_${index}`);
        if (el) el.classList.add('expanded');
        expandedStepIndex = index;
        renderSteps();
        return;
    }
    // v2.23 (任务 8.2): 移除分步生成的 Token 超限前置判断

    expandedStepIndex = index;
    await generateSingleStep(index, { silent: true });
    const el = document.getElementById(`step_${index}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// 渲染步骤的关联材料区域（紧凑标签 + 弹窗选择）
// v1.86: 建议材料提示改「建议上传：」且常驻（未选/已选/无案件材料均显示）
function renderStepMaterials(stepId) {
    // v2.32 / 交互说明 v1.103：一审取业务确认口径，二审沿用原表（dispute/facts 两审共用 id 靠此隔离）
    const hintSource = isSecondInstanceSteps() ? stepMaterialHints : { ...stepMaterialHints, ...firstInstanceStepMaterialHints };
    const hintText = (hintSource[stepId] || '').replace(/^建议选择/, '建议上传：');
    const hintHtml = hintText ? `<div class="step-material-hint"><i class="fas fa-lightbulb"></i> ${hintText}</div>` : '';

    const allFiles = caseItem.files || [];
    if (!allFiles.length) {
        return `
            <div class="step-materials">
                <div class="step-materials-header">
                    <div class="step-materials-title">关联材料</div>
                </div>
                <div class="no-selected-materials">暂无案件材料</div>
                ${hintHtml}
            </div>
        `;
    }

    const stepMats = getEffectiveStepMaterials(stepId);
    const selectedMats = allFiles.filter(f => stepMats.has(f.id));

    const tagsHtml = selectedMats.length
        ? selectedMats.map(f => `
            <div class="selected-tag" title="${f.name}">
                <span>${f.name}</span>
                <button class="selected-tag-remove" onclick="removeStepMaterial('${stepId}', '${f.id}')" title="移除">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('')
        : `<div class="no-selected-materials">未选择材料</div>`;

    return `
        <div class="step-materials">
            <div class="step-materials-header">
                <div class="step-materials-title">关联材料（已选 ${selectedMats.length} 件）</div>
                <button class="step-materials-btn" onclick="openMaterialSelector('${stepId}')">
                    <i class="fas fa-edit"></i> 选择材料
                </button>
            </div>
            <div class="selected-tags">
                ${tagsHtml}
            </div>
            ${hintHtml}
        </div>
    `;
}

// 移除步骤中的某件材料
function removeStepMaterial(stepId, fileId) {
    if (!stepData[stepId] || !stepData[stepId].materials) return;
    stepData[stepId].materials.delete(fileId);
    renderSteps();
}

// 打开材料选择器弹窗
function openMaterialSelector(stepId) {
    currentEditingStepId = stepId;
    const allFiles = caseItem.files || [];

    // 重置搜索，保证每次打开都是清爽状态
    document.getElementById('materialSelectorSearch').value = '';

    renderMaterialSelectorList(allFiles);
    updateMaterialSelectorCount();

    document.getElementById('materialSelectorOverlay').classList.add('show');
    document.getElementById('materialSelectorDialog').classList.add('show');
}

// 渲染材料选择器列表
function renderMaterialSelectorList(files) {
    const listEl = document.getElementById('materialSelectorList');
    if (!files.length) {
        listEl.innerHTML = '<div class="material-selector-empty"><i class="fas fa-inbox"></i><div>暂无案件材料</div></div>';
        return;
    }

    const stepMats = currentEditingStepId && stepData[currentEditingStepId]
        ? stepData[currentEditingStepId].materials || new Set()
        : new Set();

    listEl.innerHTML = files.map(f => `
        <div class="material-selector-item" data-id="${f.id}" data-name="${f.name.toLowerCase()}">
            <input type="checkbox" id="mat_sel_${f.id}" ${stepMats.has(f.id) ? 'checked' : ''} onchange="updateMaterialSelectorCount()">
            <label for="mat_sel_${f.id}" title="${f.name}">${f.name}</label>
        </div>
    `).join('');
}

// 根据文件名判断分类
function classifyMaterialName(name) {
    for (const [cat, keys] of Object.entries(MATERIAL_CATEGORIES)) {
        if (cat === '其他材料') continue;
        if (keys.some(k => name.includes(k))) return cat;
    }
    return '其他材料';
}

// 关闭材料选择器弹窗
function closeMaterialSelector() {
    document.getElementById('materialSelectorOverlay').classList.remove('show');
    document.getElementById('materialSelectorDialog').classList.remove('show');
    currentEditingStepId = null;
}

// 确认材料选择
async function confirmMaterialSelection() {
    if (!currentEditingStepId) return;

    const stepMats = new Set();
    document.querySelectorAll('#materialSelectorList input:checked').forEach(input => {
        const fileId = input.closest('.material-selector-item').dataset.id;
        stepMats.add(fileId);
    });

    if (!stepData[currentEditingStepId]) {
        stepData[currentEditingStepId] = { items: [], materials: new Set() };
    }
    stepData[currentEditingStepId].materials = stepMats;

    // 先保存步骤索引，再关闭弹窗（关闭会清空 currentEditingStepId）
    const stepIndex = stepsConfig.findIndex(s => s.id === currentEditingStepId);

    closeMaterialSelector();
    renderSteps();

    // v2.24: 不再选完材料后自动生成，由用户点击"生成本步"按钮手动触发
}

// 过滤材料选择器列表
function filterMaterialSelector() {
    const searchText = document.getElementById('materialSelectorSearch').value.toLowerCase().trim();

    document.querySelectorAll('.material-selector-item').forEach(item => {
        const name = item.dataset.name;
        const matchesSearch = !searchText || name.includes(searchText);
        item.style.display = matchesSearch ? 'flex' : 'none';
    });

    updateMaterialSelectorCount();
}

// 全选 / 取消全选（仅影响当前过滤后的可见项）
function selectAllMaterialSelector(select) {
    document.querySelectorAll('.material-selector-item').forEach(item => {
        if (item.style.display === 'none') return;
        const input = item.querySelector('input');
        if (input) input.checked = select;
    });
    updateMaterialSelectorCount();
}

// 更新材料选择器计数与 Token 校验
function updateMaterialSelectorCount() {
    const total = document.querySelectorAll('.material-selector-item').length;
    const visibleTotal = document.querySelectorAll('.material-selector-item:not([style*="display: none"])').length;
    const checkedInputs = document.querySelectorAll('#materialSelectorList input:checked');
    const selected = checkedInputs.length;
    const countEl = document.getElementById('materialSelectorCount');
    if (countEl) {
        countEl.innerHTML = `已选 <strong>${selected}</strong> / 共 ${total} 件` +
            (visibleTotal < total ? `（当前可见 ${visibleTotal} 件）` : '');
    }
    // v2.24 (任务 8.2): 移除前端 Token 超限前置判断，确认按钮始终可用
    const confirmBtn = document.getElementById('materialSelectorConfirmBtn');
    if (confirmBtn) confirmBtn.disabled = false;
}

// v1.53: Stepper 切换查看某一步（单步视图）
function selectStep(index) {
    if (index < 0 || index >= stepsConfig.length) return;
    if (isGenerating) return;  // 生成中不允许切换，避免打断
    expandedStepIndex = index;
    renderSteps();
    const el = document.getElementById('stepsList');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function toggleStep(index) {
    if (isGenerating) return;
    expandedStepIndex = index;
    // v1.53: 单步视图下仅切换当前步折叠/展开
    const el = document.getElementById(`step_${index}`);
    if (el) el.classList.toggle('expanded');
}

async function generateSingleStep(stepIndex, options = {}) {
    if (isGenerating) return false;

    const step = stepsConfig[stepIndex];
    if (!step) return false;

    // v1.46: manualOnly 步骤（裁判结果）不允许 AI 生成，应走直接输入
    if (step.manualOnly) {
        if (!options.silent) showNotification('裁判结果需由法官手动输入，不支持系统生成', 'warning');
        return false;
    }

    const stepId = step.id;
    const stepTitle = step.name;  // v2.21: 字段从 title 改为 name
    const mats = getEffectiveStepMaterials(stepId);
    if (mats.size === 0) {
        if (!options.silent) showNotification(`请为「${stepTitle}」至少选择 1 件材料`, 'warning');
        return false;
    }
    // v2.24 (任务 8.2): 移除前端 Token 超限前置判断，超限由 workflow 返回异常处理

    isGenerating = true;
    updateStepGenerationButtons();

    try {
        stepStates[stepIndex] = 'current';
        renderSteps();
        const el = document.getElementById(`step_${stepIndex}`);
        if (el) el.classList.add('expanded');

        await sleep(2000);

        const selectedMats = caseItem.files.filter(f => mats.has(f.id));
        stepData[stepId].items = generateStepContent(stepId, caseItem, org, selectedMats);
        stepStates[stepIndex] = 'done';
        renderSteps();
        const elDone = document.getElementById(`step_${stepIndex}`);
        if (elDone) elDone.classList.add('expanded');

        return true;
    } catch (err) {
        console.error('[generateSingleStep] 生成失败:', err);
        if (!options.silent) showNotification('生成失败，请重试', 'error');
        stepStates[stepIndex] = 'waiting';
        renderSteps();
        return false;
    } finally {
        isGenerating = false;
        renderSteps();  // 修复：isGenerating 重置后需重新渲染，确保 manualOnly 步骤输入框恢复
        updateStepGenerationButtons();
    }
}

function updateStepGenerationButtons() {
    // v1.46 链 D: 移除 startStepsBtn 处理（按钮已删除），仅保留底部 nextArea 控制
    const compileBtn = document.getElementById('compileStepsBtn');
    const nextArea = document.getElementById('stepNextActionArea');
    const nextBtn = document.getElementById('stepNextBtn');

    // 兼容旧版 DOM（compileStepsBtn 已废弃，保留兜底）
    if (compileBtn) {
        const allDone = stepsConfig.every((s, i) => stepStates[i] === 'done');
        compileBtn.style.display = allDone ? 'inline-flex' : 'none';
    }

    if (!nextArea || !nextBtn) return;

    // 生成中不显示底部按钮
    if (isGenerating) {
        nextArea.style.display = 'none';
        return;
    }

    const allDone = stepsConfig.every((s, i) => stepStates[i] === 'done');

    // v2.19: 去除【生成剩余步骤】按钮——每步生成完成后由用户手动展开下一步并点击该步的【生成本步】按钮触发；
    // 仅当全部步骤完成时显示【生成文书】
    if (allDone) {
        nextArea.style.display = 'flex';
        nextBtn.innerHTML = '<i class="fas fa-file-alt"></i> 生成文书';
    } else {
        nextArea.style.display = 'none';
    }
}

// v1.46 链 D: startStepGeneration 已废弃——「开始生成」按钮已移除，分步生成视图进入即展示步骤序列
// 保留空函数避免外部调用报错
async function startStepGeneration() {
    // 无操作
}

// 校验所有未生成步骤的材料
function validateStepMaterials() {
    // v2.24 (任务 8.2): 移除前端 Token 超限前置判断，超限由 workflow 返回异常处理
    for (let i = 0; i < stepsConfig.length; i++) {
        if (stepStates[i] === 'done') continue;

        const stepId = stepsConfig[i].id;
        const stepTitle = stepsConfig[i].name;  // v2.21: 字段从 title 改为 name
        const mats = getEffectiveStepMaterials(stepId);
        if (mats.size === 0) {
            showNotification(`请为「${stepTitle}」至少选择 1 件材料`, 'warning');
            // v1.46 链 D: stepFlowArea 默认展示，直接展开对应步骤
            const flowArea = document.getElementById('stepFlowArea');
            if (flowArea && flowArea.style.display !== 'none') {
                const el = document.getElementById(`step_${i}`);
                if (el) el.classList.add('expanded');
            }
            updateStepGenerationButtons();
            return false;
        }
    }
    return true;
}

// 继续生成下一个未完成的步骤；全部完成后按钮显示为【生成文书】
async function continueStepGeneration() {
    if (guardReadOnly('continueStepGeneration')) return;
    if (isGenerating) return;

    const nextIndex = stepsConfig.findIndex((s, i) => stepStates[i] !== 'done');
    if (nextIndex === -1) {
        // 全部已完成，点击即编译文书
        compileSteps();
        return;
    }

    const ok = await generateSingleStep(nextIndex, { silent: true });
    if (!ok) return;

    // 生成完成后滚动到当前步骤
    const el = document.getElementById(`step_${nextIndex}`);
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    updateStepGenerationButtons();
}

// 步骤内容生成器
function generateStepContent(stepId, caseData, orgType, selectedMaterials) {
    const cause = caseData.cause || '';
    const partyA = caseData.partyA || '原告';
    const partyB = caseData.partyB || '被告';

    const generators = {
        plaintiff: () => {
            if (cause.includes('借贷')) return [
                `案件信息：${partyA} 诉 ${partyB} ${cause}一案，基本信息已录入系统。`,
                `诉请内容：请求判令被告偿还借款本金及逾期利息，承担本案全部诉讼费用。`,
                `诉请分析：借贷关系成立，本金及利息计算依据明确，诉请方向合理。`,
                `证据分析：借条、转账记录等证据与诉请事实关联性强。`
            ];
            return [
                `案件信息：${partyA} 诉 ${partyB} ${cause || '纠纷'}一案，基本信息已录入系统。`,
                `诉请内容：请求判令${partyB}承担相应法律责任，承担本案诉讼费用。`,
                `诉请分析：原告诉请事实基础与法律依据初步分析，诉请方向明确。`,
                `证据分析：原告提交的证据材料与诉请事实的关联性分析。`
            ];
        },
        defendant: () => [
            '抗辩内容：被告对部分事实不予认可，请求法院依法审查。',
            '抗辩分析：被告抗辩理由的事实与法律依据分析。',
            '证据分析：被告提交的证据材料与抗辩主张的关联性分析。'
        ],
        dispute: () => [
            '争议焦点及分析：核心事实的认定及证据充分性、法律关系的性质及法律适用问题、责任承担方式及数额计算的合理性。',
            '庭审调查建议：重点询问的事实问题、需审查的证据材料清单。'
        ],
        facts: () => [
            '经审理查明，当事人之间存在明确的法律关系',
            '根据当事人提交的证据材料，主要事实可予认定',
            '部分争议事实因证据不足暂不予确认',
            '本院对全案证据进行了综合审查判断'
        ],
        verdict: () => [
            '根据已查明的事实和证据，依法作出判决',
            '支持原告合理部分的诉讼请求',
            '驳回原告缺乏依据的诉讼请求',
            '案件受理费由双方按比例负担'
        ],
        // 民终（二审）专属步骤
        originalReview: () => [
            `原审诉讼请求：${partyA} 诉 ${partyB} ${cause || '纠纷'}一案，原审原告提出相应诉讼请求。`,
            `原审查明事实：原审法院经审理认定了双方当事人的基本法律关系及主要事实。`,
            `原审法院认为：原审法院根据查明的事实和证据，对案件性质及责任承担作出认定，并据此作出原审判决。`
        ],
        appellant: () => [
            '上诉人诉请内容：上诉人不服原审判决，请求二审法院依法改判或发回重审。',
            '上诉人诉请分析：上诉人认为原审在事实认定、法律适用或程序上存在错误。',
            '上诉人证据分析：上诉人提交了新证据或对原审证据提出新的质证意见。'
        ],
        appellee: () => [
            '被上诉人抗辩内容：被上诉人认为原审判决认定事实清楚、适用法律正确，请求驳回上诉、维持原判。',
            '被上诉人抗辩分析：被上诉人对上诉人主张的事实及理由逐项予以反驳。',
            '被上诉人证据分析：被上诉人坚持原审证据的证明力，并对上诉人新证据的关联性提出异议。'
        ],
        // 检察院
        crimeFacts: () => [
            '经审查查明，犯罪嫌疑人实施了被指控的犯罪行为',
            '犯罪事实有物证、书证、证人证言等证据予以证实',
            '犯罪嫌疑人对主要犯罪事实供认不讳',
            '犯罪行为已达到追诉标准'
        ],
        evidence: () => [
            '物证、书证：能够证明案件事实的客观性证据',
            '证人证言：与案件事实具有关联性，来源合法',
            '犯罪嫌疑人供述：与客观证据相互印证',
            '鉴定意见：由具有资质的鉴定机构作出，程序合法'
        ],
        lawApply: () => [
            '犯罪嫌疑人的行为已构成相应罪名',
            '量刑情节：自首、坦白、退赃退赔等情节需综合考虑',
            '法定刑幅度及量刑建议的计算依据'
        ],
        conclusion: () => [
            '犯罪事实清楚，证据确实充分，依法应当追究刑事责任',
            '建议提起公诉/作出不起诉决定',
            '量刑建议：建议判处相应刑罚'
        ],
        // 司法局
        applicant: () => [
            '请求撤销/变更被申请人作出的行政行为',
            '请求确认被申请人的行政行为违法',
            '请求责令被申请人采取补救措施'
        ],
        respondent: () => [
            '被申请人认为原行政行为事实清楚、证据确凿',
            '被申请人适用法律正确，程序合法',
            '请求维持原行政行为'
        ],
        decision: () => [
            '根据查明的事实和法律规定，作出行政复议决定',
            '决定维持/撤销/变更/确认违法原行政行为',
            '责令被申请人在指定期限内重新作出行政行为'
        ],
        // 庭审提纲
        trialFocus: () => [
            '庭审重点：争议事实的调查和证据的质证',
            '需要重点询问的事实问题',
            '需要审查的证据材料清单'
        ],
        questions: () => [
            '对原告的询问要点：诉请的事实基础和法律依据',
            '对被告的询问要点：抗辩理由及事实依据',
            '对证人的询问要点：证言的真实性和关联性'
        ],
        notes: () => [
            '注意庭审程序的完整性',
            '注意当事人诉讼权利的保障',
            '注意庭审记录的准确性和完整性'
        ],
        // 执行
        execItems: () => ['执行标的及执行依据', '被执行人财产线索'],
        assets: () => ['已查控财产情况', '未发现可供执行财产的说明'],
        measures: () => ['已采取的执行措施', '拟采取的执行措施'],
        execResult: () => ['执行到位情况', '终结本次执行程序的条件']
    };

    const gen = generators[stepId];
    return gen ? gen() : ['暂无内容'];
}

// v2.24: 直接输入 —— 用户不通过 AI 生成，手动输入步骤内容
// 仅 manualOnly（裁判结果）与 allowDirectInput（二审事实认定）步骤允许直接输入
// 仅材料生成的步骤（前四步）防御性拦截
function directInputStep(index) {
    if (guardReadOnly('directInputStep')) return;
    const step = stepsConfig[index];
    if (!step.manualOnly && !step.allowDirectInput) {
        showNotification('该步骤仅支持材料生成，不支持直接输入', 'warning');
        return;
    }
    const stepId = step.id;
    if (!stepData[stepId]) stepData[stepId] = { items: [], materials: new Set() };

    const contentEl = document.getElementById(`stepContent_${index}`);
    if (!contentEl) return;
    contentEl.classList.add('editing');
    // manualOnly 步骤（裁判结果）使用合规专属提示文案
    const placeholder = step.manualOnly
        ? '请直接输入裁判结果（裁判方向属法官主观意识，合规要求不由 AI 生成），支持多段（每行一段）...'
        : '请直接输入本步骤的内容，支持多段（每行一段）...';
    contentEl.innerHTML = `
        <textarea class="step-edit-textarea" id="stepDirectInput_${index}" placeholder="${placeholder}"></textarea>
        <div class="step-actions">
            <button class="step-action-btn save" onclick="saveDirectInput(${index})"><i class="fas fa-save"></i> 保存</button>
            <button class="step-action-btn" onclick="renderSteps(); document.getElementById('step_${index}').classList.add('expanded');">取消</button>
        </div>
    `;
    const ta = document.getElementById(`stepDirectInput_${index}`);
    if (ta) ta.focus();
}

// v2.24: 保存直接输入的内容，将步骤标记为 done
function saveDirectInput(index) {
    const stepId = stepsConfig[index].id;
    const textarea = document.getElementById(`stepDirectInput_${index}`);
    if (!textarea) return;
    const lines = textarea.value.split('\n').filter(l => l.trim());
    if (lines.length === 0) {
        showNotification('请输入内容后再保存', 'warning');
        return;
    }
    stepData[stepId].items = lines;
    stepData[stepId].genMethod = 'manual';  // 标记为手动输入
    stepStates[index] = 'done';
    renderSteps();
    const el = document.getElementById(`step_${index}`);
    if (el) el.classList.add('expanded');
    showNotification('已保存直接输入的内容', 'success');
    updateStepGenerationButtons();
}

// v2.24: 追问 —— 在已完成步骤下方 toggle 追问输入区，支持多轮对话
// v1.48 链 G: 内容优化（原追问改名+轮次限制+展示方式调整）
function contentOptimizeStep(index) {
    if (guardReadOnly('contentOptimizeStep')) return;

    // 轮次限制：最多 3 轮
    const stepId = stepsConfig[index].id;
    const followUpCount = (stepData[stepId].followUps || []).length;
    if (followUpCount >= 3) {
        showNotification('已达到最大优化轮次（3 轮）', 'warning');
        return;
    }

    const existing = document.getElementById(`stepFollowUpArea_${index}`);
    if (existing) {
        existing.remove();
        return;
    }
    const contentEl = document.getElementById(`stepContent_${index}`);
    if (!contentEl) return;
    contentEl.insertAdjacentHTML('beforeend', `
        <div class="step-followup-area" id="stepFollowUpArea_${index}">
            <div class="step-followup-input-row">
                <input type="text" id="stepFollowUpInput_${index}" placeholder="输入优化要求，按回车发送" class="step-followup-text">
                <button class="step-action-btn primary" onclick="submitContentOptimize(${index})"><i class="fas fa-paper-plane"></i> 发送</button>
            </div>
        </div>
    `);
    const input = document.getElementById(`stepFollowUpInput_${index}`);
    if (input) {
        input.focus();
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); submitContentOptimize(index); }
        });
    }
}

// v1.48 链 G: 提交内容优化，模拟 AI 回答并持久化到 stepData
function submitContentOptimize(index) {
    const stepId = stepsConfig[index].id;
    const input = document.getElementById(`stepFollowUpInput_${index}`);
    if (!input || !input.value.trim()) return;

    // 轮次限制校验
    const followUpCount = (stepData[stepId].followUps || []).length;
    if (followUpCount >= 3) {
        showNotification('已达到最大优化轮次（3 轮）', 'warning');
        return;
    }

    const q = input.value.trim();
    if (!stepData[stepId].followUps) stepData[stepId].followUps = [];

    // v1.61: 首次优化前快照原始内容，供「优化前原始内容」回填（restoreStepOriginal）
    if (stepData[stepId].followUps.length === 0) {
        stepData[stepId].originalItems = [...(stepData[stepId].items && stepData[stepId].items.length ? stepData[stepId].items : [''])];
    }

    // v1.53: 直接以 stepData[stepId].items 为数据源（done 状态不再常驻单一 stepAnswer textarea，
    //         整步编辑由 editStep 写回 items；功能语义不变）
    // （原从 DOM stepAnswer_${index} textarea 读取的逻辑已废弃）

    // 原型 mock：基于步骤类型返回模拟回答
    const stepName = stepsConfig[index].name || '';
    const mockAnswers = [
        `根据所选材料分析，「${stepName}」部分的关键事实已得到充分支撑，建议保留。`,
        `补充说明：该部分法律适用依据为相关法条的规定，可在文书中引用具体条款。`,
        `经进一步分析，建议在「${stepName}」中补充相关证据链的说明以增强论证力。`
    ];
    const a = mockAnswers[stepData[stepId].followUps.length % mockAnswers.length];

    // v1.62: push 时快照该轮优化前的块内容（beforeItems），供优化记录展示"该轮优化前的块记录"
    const oldItems = (Array.isArray(stepData[stepId].items) && stepData[stepId].items.length > 0)
        ? [...stepData[stepId].items] : [''];
    stepData[stepId].followUps.push({ q, a, beforeItems: oldItems });

    // v1.65: 原型 mock 不改写正式内容（用户要求"已按「…」优化"提示不写入内容）
    // 真实系统接入后：此处将 items 替换为流程返回的改写后全文（无痕迹行）；快照链照常记录该轮状态

    // v1.61: 该轮优化应用后快照完整内容，供历史回填恢复该轮结束时的状态
    stepData[stepId].followUps[stepData[stepId].followUps.length - 1].appliedItems = [...stepData[stepId].items];

    renderSteps();
    const el = document.getElementById(`step_${index}`);
    if (el) el.classList.add('expanded');

    // 若未达 3 轮上限，重新展开优化输入框
    if (stepData[stepId].followUps.length < 3) {
        setTimeout(() => contentOptimizeStep(index), 0);
    }
}

// v1.48 链 G: 回填优化历史答案到正式答案文本框
function backfillStepOptimization(stepIndex, followUpIdx) {
    const stepId = stepsConfig[stepIndex].id;
    const data = stepData[stepId];
    if (!data || !data.followUps || followUpIdx >= data.followUps.length) return;
    const answer = data.followUps[followUpIdx].a;
    // v1.61: 回填=恢复该轮结束时的完整内容快照（v1.60 的追加写法会把已应用过的答案重复追加一遍）
    if (data.followUps[followUpIdx].appliedItems) {
        stepData[stepId].items = [...data.followUps[followUpIdx].appliedItems];
    } else {
        // 兜底（无快照的旧数据）：沿用 v1.60 追加逻辑
        const oldItems = (Array.isArray(stepData[stepId].items) && stepData[stepId].items.length > 0)
            ? stepData[stepId].items : [''];
        stepData[stepId].items = oldItems.map((it, idx) => {
            const isLast = idx === oldItems.length - 1;
            const colonIdx = it.indexOf('：');
            const prefix = colonIdx > 0 ? it.substring(0, colonIdx + 1) : '';
            const body = colonIdx > 0 ? it.substring(colonIdx + 1) : it;
            return prefix + (isLast ? (body ? body + '\n' : '') + answer : body);
        });
    }
    renderSteps();
    const el = document.getElementById(`step_${stepIndex}`);
    if (el) el.classList.add('expanded');
    showNotification('已回填第 ' + (followUpIdx + 1) + ' 轮优化答案', 'success');
}

// v1.61: 回填优化前的原始内容（首次优化前的快照）
function restoreStepOriginal(stepIndex) {
    const stepId = stepsConfig[stepIndex].id;
    const data = stepData[stepId];
    if (!data || !data.originalItems) return;
    data.items = [...data.originalItems];
    renderSteps();
    const el = document.getElementById(`step_${stepIndex}`);
    if (el) el.classList.add('expanded');
    showNotification('已恢复优化前的原始内容', 'success');
}

// v1.48 链 G: 删除优化历史记录
function deleteStepOptimization(stepIndex, followUpIdx) {
    const stepId = stepsConfig[stepIndex].id;
    const data = stepData[stepId];
    if (!data || !data.followUps || followUpIdx >= data.followUps.length) return;
    data.followUps.splice(followUpIdx, 1);
    renderSteps();
    const el = document.getElementById(`step_${stepIndex}`);
    if (el) el.classList.add('expanded');
    showNotification('已删除第 ' + (followUpIdx + 1) + ' 轮优化记录', 'info');
}

function editStep(index) {
    const stepId = stepsConfig[index].id;
    const data = stepData[stepId];
    if (!data) return;

    const contentEl = document.getElementById(`stepContent_${index}`);
    const text = (data.items || []).join('\n');
    contentEl.classList.add('editing');
    contentEl.innerHTML = `
        <textarea class="step-edit-textarea" id="stepEdit_${index}">${text}</textarea>
        <div class="step-actions">
            <button class="step-action-btn save" onclick="saveStep(${index})">保存</button>
            <button class="step-action-btn" onclick="renderSteps(); document.getElementById('step_${index}').classList.add('expanded');">取消</button>
        </div>
    `;
    const ta = document.getElementById(`stepEdit_${index}`);
    if (ta) ta.focus();
}

function saveStep(index) {
    const stepId = stepsConfig[index].id;
    const textarea = document.getElementById(`stepEdit_${index}`);
    if (!textarea) return;
    const lines = textarea.value.split('\n').filter(l => l.trim());
    stepData[stepId].items = lines;
    renderSteps();
    const el = document.getElementById(`step_${index}`);
    if (el) el.classList.add('expanded');
    showNotification('步骤内容已保存', 'success');
}

// v2.19: 分步生成「重新生成」（重新回答）
// PRD 逻辑（v1.33 / 用户侧PRD v1.3 登记，暂不实现）：
//   当用户在步骤 N（N ≥ 1）点击「重新生成」时，逻辑上应同时重置步骤 1 ~ N 的状态（全部回到 waiting）
//   与生成内容（清空 items / materials），即「该步及之前所有已完成步骤一并重新回答」。
//   设计意图：分步生成步骤之间存在上下文依赖（后一步基于前一步的结果），单独重置某一步会破坏上下文一致性。
// 当前原型实现：仅重置当前步（stepStates[index] = 'current'，重新生成该步内容）。
//   递归重置逻辑已在 PRD 中登记，后续迭代实现。实现时需：
//     1. for (let k = 0; k <= index; k++) { stepStates[k] = 'waiting'; stepData[stepsConfig[k].id] = { items: [], materials: new Set() }; }
//     2. 将 expandedStepIndex 重置为 0，引导用户从第一步重新生成
//     3. 调用 renderSteps() 与 updateStepGenerationButtons() 刷新 UI
function regenerateStep(index) {
    if (isGenerating) return;
    const stepId = stepsConfig[index].id;
    stepStates[index] = 'current';
    renderSteps();
    const el = document.getElementById(`step_${index}`);
    if (el) el.classList.add('expanded');

    setTimeout(() => {
        if (!stepData[stepId]) stepData[stepId] = { items: [], materials: new Set() };
        const selectedMatIds = getEffectiveStepMaterials(stepId);
        const selectedMats = caseItem.files.filter(f => selectedMatIds.has(f.id));
        stepData[stepId].items = generateStepContent(stepId, caseItem, org, selectedMats);
        stepStates[index] = 'done';
        renderSteps();
        const elDone = document.getElementById(`step_${index}`);
        if (elDone) elDone.classList.add('expanded');
    }, 1500);
}

function compileSteps() {
    if (guardReadOnly('compileSteps')) return;
    const _org3 = localStorage.getItem('currentBusiness') || 'court';
    const _cw3 = parseCaseWord(caseItem.caseNumber, _org3);
    const allPresets = mergeCaseElements(getAllElementPresets(caseItem.cause, _org3, _cw3), caseItem.id);
    // v1.27: 要件仅在「裁判文书」(judgment) 时才询问引入
    const _hasElements3 = (allPresets.standard && allPresets.standard.length > 0) || (allPresets.mine && allPresets.mine.length > 0) || (allPresets.case && allPresets.case.length > 0);
    // V1.2.4（清单 1/3）: 分步生成最终「生成文书」同样先经法条确认
    const proceedToLawConfirm = (answers) => {
        proceedToGenerateWithLaws((laws) => { doCompileSteps(answers, laws); });
    };
    if (stepDocType === 'judgment' && _hasElements3) {
        // V1.2: 统一先弹轻量询问弹框；选择「引入案由要件」后打开本案要件抽屉（生成模式）确认答案
        showPreElementConfirmModal(allPresets,
            () => { proceedToLawConfirm(null); },
            (answers) => { proceedToLawConfirm(answers); }
        );
    } else {
        proceedToLawConfirm(null);
    }
}

function doCompileSteps(elementAnswers, confirmedLaws) {
    // 将所有步骤内容编译为完整文书
    const allItems = [];
    stepsConfig.forEach(s => {
        const data = stepData[s.id];
        if (data && data.items && data.items.length) {
            allItems.push(`<h3>${s.name}</h3>`);
            data.items.forEach((item, i) => {
                allItems.push(`<p>${i + 1}. ${item}</p>`);
            });
        }
    });

    // v1.71: 正文不再包含「已引入案由要件辅助生成」提示条

    // V1.2.4: 已确认法条作为「法律适用依据」章节并入正文（脚本匹配渲染）
    const lawSectionHtml = buildLawSectionHtml(confirmedLaws);
    const templateName = getTemplateName(getCurrentTemplates()[stepTemplate]);
    // V1.3 A7: 标题取所选分步流程名
    const _stepWf = (typeof getSelectedWorkflow === 'function') ? getSelectedWorkflow(true) : null;
    const docTypeName = (_stepWf && _stepWf.name) || '法律文书';
    const title = templateName ? `${docTypeName}（${templateName}）` : docTypeName;
    const reqHint = stepRequirement ? `<div style="margin-bottom:12px;padding:8px 12px;background:#eff6ff;border-radius:6px;font-size:12px;color:#1e40af;"><i class="fas fa-info-circle"></i> 生成需求：${stepRequirement}</div>` : '';
    const content = `<div class="result-doc script-render-doc">
        <h2>${title}</h2>
        <div class="result-doc-meta">案件：${caseItem.caseName || caseItem.caseNumber} | 生成时间：${new Date().toLocaleString('zh-CN')}</div>
        ${reqHint}
        ${allItems.join('')}
        ${lawSectionHtml}
        <p style="text-align:right;margin-top:32px;">${getSignerLabel(org)}</p>
        <p style="text-align:right;">${new Date().toLocaleDateString('zh-CN')}</p>
    </div>`;

    // v2.24 (任务 8.8): 分步生成最终编译也接入流式输出
    startStreamingOutput(content, title);
}

// ===== V1.2: 本案要件抽屉 · 生成模式 =====
// 生成文书 → 轻量询问弹框选「引入案由要件」后，以生成模式打开本案要件抽屉，
// 复用抽屉的答案展示/编辑/重新生成/内容优化能力，底部显示【确认生成（引入 N 条要件）】。
let drawerGenerateMode = false;         // 抽屉是否处于生成模式
let drawerGenerateCallback = null;      // 确认生成后的回调（接收 elementAnswers 结构化数组）

// 展平当前案件全部可用要件（标准 + 我的 + 个案）
function getAllCaseElementsFlat() {
    const data = caseElementsCache || { standard: [], mine: [], case: [] };
    return [
        ...((data.standard || []).map(p => ({ ...p, source: 'standard' }))),
        ...((data.mine || []).map(p => ({ ...p, source: 'mine' }))),
        ...((data.case || []).map(p => ({ ...p, source: 'case' })))
    ];
}

// 生成模式打开抽屉：默认全选，显示确认生成按钮
function openElementsDrawerForGenerate(callback) {
    drawerGenerateMode = true;
    drawerGenerateCallback = (typeof callback === 'function') ? callback : null;
    loadCaseElementsAll();
    // 默认勾选全部可用要件（不沿用上次取消勾选的状态）
    const all = getAllCaseElementsFlat();
    caseElementsSelection = new Set(all.map(p => p.name));
    if (caseItem) saveElementSelection(caseItem.id, caseElementsSelection);
    renderElementsList();
    const bar = document.getElementById('drawerGenerateBar');
    if (bar) bar.classList.remove('hidden');
    updateDrawerGenerateBtn();
    document.getElementById('caseElementsOverlay').classList.add('show');
    document.getElementById('caseElementsDrawer').classList.add('show');
    caseElementsDrawerOpen = true;
}

// 退出生成模式：隐藏确认生成按钮并清理回调（不改动勾选与答案，已持久化）
function exitDrawerGenerateMode() {
    drawerGenerateMode = false;
    drawerGenerateCallback = null;
    const bar = document.getElementById('drawerGenerateBar');
    if (bar) bar.classList.add('hidden');
}

// V1.2.20: 确认生成按钮可用性 = N>0 且 非批量生成中（单点判定）；N=0 时按钮置灰并联动引导提示去点「一键生成」
// 文案策略：有勾选但都未答 → 引导去一键生成；未勾选任何 → 引导去勾选/一键生成
function updateDrawerGenerateBtn() {
    const btn = document.getElementById('drawerGenerateBtn');
    if (!btn) return;
    const all = getAllCaseElementsFlat();
    const n = collectDrawerElementAnswers().length;
    const checkedCount = all.reduce((acc, p) => acc + (caseElementsSelection.has(p.name) ? 1 : 0), 0);
    const disabled = aiBatchGenerating || n === 0;
    btn.innerHTML = `<i class="fas fa-file-signature"></i> 确认生成（引入 ${n} 条要件）`;
    btn.disabled = disabled;
    if (aiBatchGenerating) {
        btn.title = '答案生成中，请稍候';
    } else if (n === 0) {
        btn.title = checkedCount > 0 ? '请先点击一键生成生成答案' : '请先勾选要引入的要件，或点击一键生成';
    } else {
        btn.title = '';
    }
    // 联动引导提示：仅生成模式且 N=0 时显示，区分文案
    const hint = document.getElementById('drawerGenerateHint');
    if (hint) {
        const showHint = (n === 0) && !aiBatchGenerating;
        hint.classList.toggle('hidden', !showHint);
        if (showHint) {
            hint.innerHTML = checkedCount > 0
                ? `<i class="fas fa-magic"></i> 已勾选 <strong>${checkedCount}</strong> 项，请点击右下角「<strong>一键生成</strong>」批量生成答案（也可单条点击「生成答案」）`
                : `<i class="fas fa-hand-pointer"></i> 请勾选要引入的要件，或点击右下角「<strong>一键生成</strong>」生成答案`;
        }
    }
}

// 抽屉底部【确认生成】校验与触发
function confirmDrawerGenerate() {
    if (!drawerGenerateMode) return;
    if (aiBatchGenerating) {
        showNotification('答案生成中，请稍候', 'warning');
        return;
    }
    const answers = collectDrawerElementAnswers();
    if (answers.length === 0) {
        // 区分「勾选了但均无答案」与「未勾选任何要件」两种提示
        const hasChecked = getAllCaseElementsFlat().some(p => caseElementsSelection.has(p.name));
        if (hasChecked) {
            showNotification('尚无答案，建议先生成', 'warning');
        } else {
            showNotification('请先勾选要引入的要件', 'warning');
        }
        return;
    }
    const cb = drawerGenerateCallback;
    exitDrawerGenerateMode();
    closeElementsDrawer();
    if (typeof cb === 'function') cb(answers);
}

// ===== V1.2.4: 本案法条（清单 1/2/3） =====
// V1.2.5: 法条库改由 js/law-library.js 提供（LAW_LIBRARY_ALL 全量库 + LAW_RECOMMEND_RULES 推荐规则）
function getLawLibraryAll() {
    return (typeof LAW_LIBRARY_ALL !== 'undefined' && Array.isArray(LAW_LIBRARY_ALL)) ? LAW_LIBRARY_ALL : [];
}

// 按案由关键词匹配推荐规则，返回 { core: [条目...], optional: [条目...] }
// V1.2.8: 规则结构由 ids 改为 core / optional 两层，用于默认勾选策略（核心勾选、可补充不勾）
function matchLawsByCause(cause) {
    const rules = (typeof LAW_RECOMMEND_RULES !== 'undefined' && Array.isArray(LAW_RECOMMEND_RULES)) ? LAW_RECOMMEND_RULES : [];
    const c = String(cause || '');
    let matched = null;
    for (let i = 0; i < rules.length; i++) {
        const r = rules[i];
        if (!r || !Array.isArray(r.keys)) continue;
        if (r.keys.indexOf('__default__') !== -1) continue;
        if (r.keys.some(function (k) { return c.indexOf(k) !== -1; })) { matched = r; break; }
    }
    if (!matched) {
        matched = rules.filter(function (r) { return r && Array.isArray(r.keys) && r.keys.indexOf('__default__') !== -1; })[0]
            || { core: [], optional: [] };
    }
    const lib = getLawLibraryAll();
    const pick = function (ids) {
        return (ids || []).map(function (id) {
            return lib.find(function (l) { return l.id === id; });
        }).filter(Boolean);
    };
    // 兼容旧规则结构（仅有 ids）：整体视为 core
    if (!matched.core && !matched.optional && matched.ids) {
        return { core: pick(matched.ids), optional: [] };
    }
    return { core: pick(matched.core), optional: pick(matched.optional) };
}

// 法条运行状态
let caseLawsState = { status: 'idle', cause: '', items: [] };
let caseLawsDrawerOpen = false;
let lawsDrawerGenerateMode = false;
let lawsGenerateCallback = null;
let lawsRetrieveTimer = null;

function getCaseLawsKey(cid) {
    return 'caseLaws_' + (cid || (caseItem && caseItem.id) || 'unknown');
}

function loadCaseLaws(cid) {
    try {
        const raw = localStorage.getItem(getCaseLawsKey(cid));
        if (!raw) return null;
        const obj = JSON.parse(raw);
        if (!obj || !Array.isArray(obj.items)) return null;
        // V1.2.5: 历史数据 source 'system' 兼容映射为 'ai'
        const items = obj.items.map(function (i) {
            return Object.assign({}, i, { source: (i.source === 'system' || i.source === 'ai') ? 'ai' : 'manual' });
        });
        return { status: obj.status || 'done', cause: obj.cause || '', items: items };
    } catch (e) { return null; }
}

function saveCaseLaws() {
    try { localStorage.setItem(getCaseLawsKey(), JSON.stringify(caseLawsState)); } catch (e) { /* ignore */ }
}

// V1.2.5: 旧的按案由匹配法条库实现已移除，统一使用 3466 行的新实现（基于 js/law-library.js）

// V1.2.9: AI 推荐法条默认全部不勾选（不替用户预选，由用户自行判断）；
// tier 仅用于排序（core 排前），不再影响默认勾选与 UI 分组。
function buildLawItems(cause) {
    const grouped = matchLawsByCause(cause);
    const items = [];
    (grouped.core || []).forEach(function (l, i) {
        items.push({
            id: 'law_' + Date.now().toString(36) + '_c' + i,
            name: l.name, content: l.content, source: 'ai', tier: 'core', selected: false
        });
    });
    (grouped.optional || []).forEach(function (l, i) {
        items.push({
            id: 'law_' + Date.now().toString(36) + '_o' + i,
            name: l.name, content: l.content, source: 'ai', tier: 'optional', selected: false
        });
    });
    return items;
}

// 进入详情页初始化：已完成后不重跑；案由变更自动重跑；运行中续接
function initCaseLaws() {
    const saved = loadCaseLaws();
    const cause = (typeof extractCauseFromCase === 'function') ? extractCauseFromCase() : (caseItem && caseItem.cause) || '';
    if (saved) {
        caseLawsState = saved;
        if (caseLawsState.status === 'running') {
            startLawRetrieve(cause, true);
        } else if (caseLawsState.status === 'done' && caseLawsState.cause !== cause) {
            // 案由变更 → 清空并按新案由重跑（要件答案保留）
            startLawRetrieve(cause, false);
        }
    } else {
        startLawRetrieve(cause, false);
    }
    refreshCaseLawsEntry();
}

// 启动/续接法条异步检索（mock 4-6 秒）
// preserveManual=true 时仅重建 AI 推荐法条、保留手动添加的法条（供【AI推荐】按钮使用）；
// 首次生成 / 案由变更时 preserveManual 缺省为 false，全量重建（含手动，因案由已变）。
function startLawRetrieve(cause, isResume, preserveManual) {
    if (lawsRetrieveTimer) { clearTimeout(lawsRetrieveTimer); lawsRetrieveTimer = null; }
    caseLawsState.status = 'running';
    caseLawsState.cause = cause || '';
    // V1.2.9: 重新生成即重置确认态，入口徽标回到「待确认」
    caseLawsState.confirmed = false;
    if (!isResume) {
        caseLawsState.items = preserveManual
            ? (caseLawsState.items || []).filter(function (i) { return i.source === 'manual'; })
            : [];
    }
    saveCaseLaws();
    refreshCaseLawsEntry();
    renderLawsList();
    updateLawsGenerateBtn();

    const delay = 4000 + Math.random() * 2000;
    lawsRetrieveTimer = setTimeout(function () {
        lawsRetrieveTimer = null;
        caseLawsState.status = 'done';
        const newAiItems = buildLawItems(caseLawsState.cause);
        // preserveManual 时在原有手动法条之后追加新 AI 推荐；否则整体替换
        caseLawsState.items = preserveManual
            ? (caseLawsState.items || []).concat(newAiItems)
            : newAiItems;
        saveCaseLaws();
        refreshCaseLawsEntry();
        renderLawsList();
        updateLawsGenerateBtn();
    }, delay);
}

// 刷新材料树「本案法条」入口：检索中转圈，完成后显示条数
// V1.2.9: 增加必办状态徽标——检索中 / 待确认 / 已确认 N 条
function refreshCaseLawsEntry() {
    const btn = document.getElementById('caseLawsEntryBtn');
    const cnt = document.getElementById('caseLawsEntryCount');
    const badge = document.getElementById('caseLawsEntryBadge');
    if (!btn || !cnt) return;
    if (caseLawsState.status === 'running') {
        cnt.innerHTML = '<i class="fas fa-circle-notch fa-spin entry-spinner"></i>';
        btn.title = '正在检索适用法条…';
    } else if (caseLawsState.status === 'failed') {
        cnt.textContent = '!';
        btn.title = '法条检索失败，点击查看并重试';
    } else {
        cnt.textContent = String((caseLawsState.items || []).length);
        btn.title = '查看本案法条（生成文书前需确认）';
    }
    if (badge) {
        const selected = (caseLawsState.items || []).filter(function (i) { return i.selected; }).length;
        if (caseLawsState.status === 'running') {
            badge.className = 'entry-badge pending';
            badge.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> 检索中';
        // V1.2.25: 按勾选数判定（勾选即视为已确认），与生成流程保持一致；
        // 原判定要求 caseLawsState.confirmed（须点过【确认法条并生成文书】），会造成"徽标显示待确认、生成却不弹抽屉"的矛盾
        } else if (selected > 0) {
            badge.className = 'entry-badge confirmed';
            badge.innerHTML = '已确认 ' + selected + ' 条';
        } else {
            badge.className = 'entry-badge pending';
            badge.innerHTML = '待确认';
        }
    }
}

function toggleLawsDrawer() {
    if (caseLawsDrawerOpen) closeLawsDrawer();
    else openLawsDrawer();
}

function openLawsDrawer() {
    // 与要件抽屉互斥（同一时刻只打开一个）
    if (caseElementsDrawerOpen && !drawerGenerateMode) closeElementsDrawer();
    // V1.3.18 A24: 与 AI问答抽屉互斥
    if (aiChatDrawerOpen) closeAiChatDrawer();
    renderLawsList();
    document.getElementById('caseLawsOverlay').classList.add('show');
    document.getElementById('caseLawsDrawer').classList.add('show');
    caseLawsDrawerOpen = true;
}

function closeLawsDrawer() {
    closeLawsDefaultModal(); // V1.2.34: 抽屉关闭时一并收起零勾选确认框，避免残留浮层
    document.getElementById('caseLawsOverlay').classList.remove('show');
    document.getElementById('caseLawsDrawer').classList.remove('show');
    caseLawsDrawerOpen = false;
    closeLawLibraryModal();
    // 生成模式下关闭 = 放弃本次生成，回到配置区
    exitLawsGenerateMode();
}

// ---- 渲染法条清单 ----
function renderLawsList() {
    const body = document.getElementById('caseLawsBody');
    const stats = document.getElementById('caseLawsStats');
    if (!body) return;

    if (caseLawsState.status === 'running') {
        body.innerHTML = '<div class="law-retrieving-hint"><i class="fas fa-circle-notch fa-spin"></i><span>正在检索适用法条，请稍候…</span></div>';
        if (stats) stats.innerHTML = '';
        updateLawsGenerateBtn();
        return;
    }
    if (caseLawsState.status === 'failed') {
        body.innerHTML = '<div class="case-elements-empty"><div><i class="fas fa-triangle-exclamation"></i></div><div>法条检索失败</div></div>';
        if (stats) stats.innerHTML = '';
        updateLawsGenerateBtn();
        return;
    }

    const items = caseLawsState.items || [];
    // V1.2.9: 两组——AI推荐（默认全不选）/ 手动添加（默认勾选）；无手动法条时不渲染该组
    const aiItems = items.filter(function (i) { return i.source !== 'manual'; });
    const manualItems = items.filter(function (i) { return i.source === 'manual'; });

    if (stats) {
        const selected = items.filter(function (i) { return i.selected; }).length;
        stats.innerHTML =
            '<span class="stat-group">' +
                '<span class="stat-item"><span class="stat-dot standard"></span>共 ' + items.length + ' 条</span>' +
                '<span class="stat-item"><span class="stat-num">' + selected + '</span> 已选</span>' +
                (manualItems.length > 0 ? '<span class="stat-item"><span class="stat-dot case"></span>手动添加 ' + manualItems.length + '</span>' : '') +
            '</span>' +
            '<span class="law-batch-actions">' +
                '<button type="button" class="law-batch-btn" onclick="selectAllLaws(true)">全选</button>' +
                '<span class="law-batch-sep">|</span>' +
                '<button type="button" class="law-batch-btn" onclick="selectAllLaws(false)">清空</button>' +
            '</span>';
    }

    if (items.length === 0) {
        body.innerHTML = '<div class="case-elements-empty"><div><i class="fas fa-gavel"></i></div><div>暂无适用法条，可点击「手动检索」从法条库添加，或点「AI推荐」重新生成</div></div>';
        updateLawsGenerateBtn();
        return;
    }

    // V1.2.9: 按「AI推荐 / 手动添加」分组；组内已勾选置顶
    body.innerHTML =
        renderLawsGroup('AI推荐', sortLawsBySelected(aiItems)) +
        (manualItems.length > 0 ? renderLawsGroup('手动添加', sortLawsBySelected(manualItems)) : '');
    updateLawsGenerateBtn();
}

// V1.2.9: 已勾选法条置顶（同状态下保持原相对顺序，core 已在前）
function sortLawsBySelected(items) {
    return items.slice().sort(function (a, b) {
        const sa = a.selected ? 0 : 1;
        const sb = b.selected ? 0 : 1;
        return sa - sb;
    });
}

// V1.2.9: 全选 / 清空（作用于全部法条，含手动添加）
function selectAllLaws(checked) {
    (caseLawsState.items || []).forEach(function (i) { i.selected = !!checked; });
    saveCaseLaws();
    renderLawsList();
    updateLawsGenerateBtn();
    refreshCaseLawsEntry();   // V1.2.25: 全选/清空实时刷新入口徽标
}

// V1.2.9: 单个法条分组（复用要件抽屉分组样式）
function renderLawsGroup(title, items) {
    if (!items.length) return '';
    const listHtml = items.map(function (law) {
        const isManual = law.source === 'manual';
        const tagCls = isManual ? 'manual' : 'ai';
        const tagText = isManual ? '手动添加' : 'AI推荐';
        return '' +
            '<div class="case-elements-item' + (law.selected ? ' law-selected' : '') + '" data-law-id="' + law.id + '">' +
                '<input type="checkbox" ' + (law.selected ? 'checked' : '') + ' onchange="toggleLawSelection(\'' + law.id + '\', this.checked)">' +
                '<div class="case-elements-item-body">' +
                    '<div class="case-elements-item-title">' +
                        '<span class="law-item-name" ondblclick="editLawField(\'' + law.id + '\', \'name\')" title="双击编辑">' + escapeHtmlForElements(law.name) + '</span>' +
                        '<span class="source-tag ' + tagCls + '">' + tagText + '</span>' +
                        '<button type="button" class="case-elements-item-del-btn" title="从本案移除该法条" onclick="deleteCaseLaw(\'' + law.id + '\')"><i class="fas fa-trash-alt"></i></button>' +
                    '</div>' +
                    '<div class="law-item-text" ondblclick="editLawField(\'' + law.id + '\', \'content\')" title="双击编辑">' + escapeHtmlForElements(law.content || '（未填写法条内容）') + '</div>' +
                '</div>' +
            '</div>';
    }).join('');
    return '' +
        '<div class="case-elements-group">' +
            '<div class="case-elements-group-title">' + title + ' <span class="group-count">' + items.length + ' 项</span></div>' +
            listHtml +
        '</div>';
}

function toggleLawSelection(lawId, checked) {
    const law = (caseLawsState.items || []).find(function (i) { return i.id === lawId; });
    if (!law) return;
    law.selected = !!checked;
    saveCaseLaws();
    updateLawsGenerateBtn();
    refreshCaseLawsEntry();   // V1.2.25: 勾选变化实时刷新入口徽标（勾选即视为已确认）
    renderLawsList();
}

// 双击内联编辑法条名称/内容
function editLawField(lawId, field) {
    const law = (caseLawsState.items || []).find(function (i) { return i.id === lawId; });
    if (!law) return;
    const body = document.getElementById('caseLawsBody');
    const item = body ? body.querySelector('[data-law-id="' + lawId + '"]') : null;
    if (!item) return;
    const target = item.querySelector(field === 'name' ? '.law-item-name' : '.law-item-text');
    if (!target) return;
    const isText = field === 'content';
    const oldVal = law[field] || '';
    target.innerHTML =
        (isText
            ? '<textarea class="law-item-inline-input" id="lawInlineInput" rows="3">' + escapeHtmlForElements(oldVal) + '</textarea>'
            : '<input class="law-item-inline-input" id="lawInlineInput" type="text" value="' + escapeHtmlForElements(oldVal) + '">') +
        '<div class="law-item-inline-actions">' +
            '<button type="button" class="case-elements-item-edit-btn primary" onclick="saveLawField(\'' + lawId + '\', \'' + field + '\')">保存</button>' +
            '<button type="button" class="case-elements-item-edit-btn" onclick="renderLawsList()">取消</button>' +
        '</div>';
    const input = document.getElementById('lawInlineInput');
    if (input) input.focus();
}

function saveLawField(lawId, field) {
    const law = (caseLawsState.items || []).find(function (i) { return i.id === lawId; });
    const input = document.getElementById('lawInlineInput');
    if (!law || !input) return;
    const val = String(input.value || '').trim();
    if (field === 'name' && !val) {
        showNotification('法条名称不能为空', 'warning');
        return;
    }
    law[field] = val;
    saveCaseLaws();
    renderLawsList();
    showNotification('已保存修改', 'success');
}

// ===== V1.2.5: 法条库检索弹窗（手动添加）=====
let lawLibrarySelection = new Set();   // 弹窗中已勾选的法条库条目 id
let lawLibraryKeyword = '';            // 当前搜索关键词

function openLawLibraryModal() {
    lawLibrarySelection = new Set();
    lawLibraryKeyword = '';
    const input = document.getElementById('lawLibrarySearchInput');
    if (input) input.value = '';
    toggleLawCustomForm(false);
    renderLawLibraryResults();
    document.getElementById('lawLibraryOverlay').classList.add('show');
    document.getElementById('lawLibraryModal').classList.add('show');
}

function closeLawLibraryModal() {
    document.getElementById('lawLibraryOverlay').classList.remove('show');
    document.getElementById('lawLibraryModal').classList.remove('show');
    lawLibrarySelection = new Set();
    toggleLawCustomForm(false);
}

// 当前案件已有的法条名称集合（用于防重）
function getCaseLawNames() {
    return new Set((caseLawsState.items || []).map(function (i) { return String(i.name || '').trim(); }));
}

// 按关键词过滤法条库（名称 / 正文 / 分类）
function getFilteredLawLibrary() {
    const lib = getLawLibraryAll();
    const kw = String(lawLibraryKeyword || '').trim();
    if (!kw) return lib;
    return lib.filter(function (l) {
        return (l.name || '').indexOf(kw) !== -1
            || (l.content || '').indexOf(kw) !== -1
            || (l.category || '').indexOf(kw) !== -1;
    });
}

function filterLawLibrary() {
    const input = document.getElementById('lawLibrarySearchInput');
    lawLibraryKeyword = input ? input.value : '';
    renderLawLibraryResults();
}

function renderLawLibraryResults() {
    const list = document.getElementById('lawLibraryList');
    if (!list) return;
    const results = getFilteredLawLibrary();
    const existing = getCaseLawNames();

    if (results.length === 0) {
        list.innerHTML = '<div class="law-library-empty"><i class="fas fa-search"></i><div>未找到匹配的法条</div>'
            + '<button type="button" class="law-library-create-btn" onclick="toggleLawCustomForm(true)"><i class="fas fa-plus"></i> 新建自定义法条</button></div>';
    } else {
        list.innerHTML = results.map(function (l) {
            const added = existing.has(String(l.name).trim());
            const checked = lawLibrarySelection.has(l.id);
            return '' +
                '<label class="law-library-item' + (added ? ' added' : '') + '">' +
                    '<input type="checkbox" ' + (checked ? 'checked' : '') + (added ? ' disabled' : '') +
                        ' onchange="toggleLawLibraryItem(\'' + l.id + '\', this.checked)">' +
                    '<span class="law-library-item-body">' +
                        '<span class="law-library-item-title">' + escapeHtmlForElements(l.name) +
                            (added ? '<span class="law-added-tag">已添加</span>' : '') + '</span>' +
                        '<span class="law-library-item-content">' + escapeHtmlForElements(l.content) + '</span>' +
                    '</span>' +
                    '<span class="law-category-tag">' + escapeHtmlForElements(l.category) + '</span>' +
                '</label>';
        }).join('');
    }
    updateLawLibraryConfirmBtn();
}

function toggleLawLibraryItem(lawId, checked) {
    if (checked) lawLibrarySelection.add(lawId);
    else lawLibrarySelection.delete(lawId);
    updateLawLibraryConfirmBtn();
}

function updateLawLibraryConfirmBtn() {
    const btn = document.getElementById('lawLibraryConfirmBtn');
    if (!btn) return;
    const n = lawLibrarySelection.size;
    btn.textContent = '确认添加（' + n + ' 条）';
    btn.disabled = n === 0;
}

function confirmAddLawsFromLibrary() {
    const n = lawLibrarySelection.size;
    if (n === 0) return;
    const lib = getLawLibraryAll();
    let added = 0;
    lawLibrarySelection.forEach(function (id) {
        const l = lib.find(function (x) { return x.id === id; });
        if (!l) return;
        caseLawsState.items = caseLawsState.items || [];
        caseLawsState.items.push({
            id: 'law_' + Date.now().toString(36) + '_' + caseLawsState.items.length,
            name: l.name,
            content: l.content || '',
            source: 'manual',
            selected: true
        });
        added++;
    });
    saveCaseLaws();
    closeLawLibraryModal();
    refreshCaseLawsEntry();
    renderLawsList();
    showNotification('已添加 ' + added + ' 条法条', 'success');
}

// ---- 库内无匹配时：新建自定义法条 ----
function toggleLawCustomForm(show) {
    const form = document.getElementById('lawCustomForm');
    if (!form) return;
    form.classList.toggle('show', !!show);
    if (show) {
        const n = document.getElementById('customLawName');
        if (n) { n.value = ''; n.focus(); }
        const c = document.getElementById('customLawContent');
        if (c) c.value = '';
        const g = document.getElementById('customLawCategory');
        if (g) g.value = '';
    }
}

function addCustomLawConfirm() {
    const nameEl = document.getElementById('customLawName');
    const contentEl = document.getElementById('customLawContent');
    const categoryEl = document.getElementById('customLawCategory');
    if (!nameEl) return;
    const name = String(nameEl.value || '').trim();
    if (!name) {
        showNotification('请输入法条名称', 'warning');
        nameEl.focus();
        return;
    }
    caseLawsState.items = caseLawsState.items || [];
    caseLawsState.items.push({
        id: 'law_' + Date.now().toString(36) + '_' + caseLawsState.items.length,
        name: name,
        content: String((contentEl && contentEl.value) || '').trim(),
        category: String((categoryEl && categoryEl.value) || '').trim() || '自定义',
        source: 'manual',
        selected: true
    });
    saveCaseLaws();
    closeLawLibraryModal();
    refreshCaseLawsEntry();
    renderLawsList();
    showNotification('已添加自定义法条', 'success');
}

function deleteCaseLaw(lawId) {
    caseLawsState.items = (caseLawsState.items || []).filter(function (i) { return i.id !== lawId; });
    saveCaseLaws();
    refreshCaseLawsEntry();
    renderLawsList();
    showNotification('已移除 1 条法条', 'success');
}

// 【AI推荐】按钮（V1.2.9 文案）：仅重建 AI 推荐法条、保留手动添加的法条，按当前案由重跑
function reretrieveLaws() {
    if (!confirm('AI推荐将按当前案由重新生成法条，手动添加的法条将保留，是否继续？')) return;
    const cause = (typeof extractCauseFromCase === 'function') ? extractCauseFromCase() : (caseItem && caseItem.cause) || '';
    startLawRetrieve(cause, false, true);
    showNotification('已重新生成 AI 推荐法条', 'info');
}

// ---- 生成模式 ----
// V1.2.25: 生成前统一入口——已勾选法条 ≥ 1 条即视为已确认，**直接沿用、不再弹「本案法条」抽屉**；
// 一条未勾时仍弹抽屉；V1.2.34 起零勾选不再硬拦截——确认后默认勾选 AI 推荐前三条（详见 10.15）。
// 判定只看勾选数，不看 caseLawsState.confirmed 标记（对齐 V1.2 版本 PRD 10.14）。
function proceedToGenerateWithLaws(callback) {
    const laws = getConfirmedLawsIfAny();
    if (laws) { callback(laws); return; }
    openLawsDrawerForGenerate(callback);
}

function getConfirmedLawsIfAny() {
    if (typeof collectSelectedLaws !== 'function') return null;
    const laws = collectSelectedLaws();
    return (laws && laws.length > 0) ? laws : null;
}

function openLawsDrawerForGenerate(callback) {
    lawsDrawerGenerateMode = true;
    lawsGenerateCallback = callback || null;
    document.getElementById('caseLawsOverlay').classList.add('show');
    document.getElementById('caseLawsDrawer').classList.add('show');
    caseLawsDrawerOpen = true;
    const bar = document.getElementById('caseLawsGenerateBar');
    if (bar) bar.classList.remove('hidden');
    renderLawsList();
}

function exitLawsGenerateMode() {
    lawsDrawerGenerateMode = false;
    lawsGenerateCallback = null;
    const bar = document.getElementById('caseLawsGenerateBar');
    if (bar) bar.classList.add('hidden');
}

function collectSelectedLaws() {
    return (caseLawsState.items || [])
        .filter(function (i) { return i.selected; })
        .map(function (i) { return { name: i.name, content: i.content }; });
}

function updateLawsGenerateBtn() {
    const btn = document.getElementById('caseLawsGenerateBtn');
    if (!btn) return;
    const retrieving = caseLawsState.status === 'running';
    const n = collectSelectedLaws().length;
    // V1.2.8: 文案明示后果（勾选的法条将写入文书）
    btn.innerHTML = '<i class="fas fa-file-signature"></i> ' +
        (retrieving ? '法条检索中…' : '确认法条并生成文书（' + n + ' 条写入文书）');
    // V1.2.34: 零勾选不再置灰——避免「必须勾法条」的硬门槛阻塞生成；仅在检索中禁用
    btn.disabled = retrieving;
    btn.title = retrieving ? '正在检索适用法条，请稍候'
        : (n === 0 ? '未勾选法条时，将默认勾选 AI 推荐前三条并生成文书' : '');
}

function confirmLawsGenerate() {
    if (!lawsDrawerGenerateMode) return;
    if (caseLawsState.status === 'running') {
        showNotification('法条检索中，请稍候', 'warning');
        return;
    }
    const laws = collectSelectedLaws();
    if (laws.length === 0) {
        // V1.2.34: 不再拦截返回，弹确认框由用户决定是否默认勾选 AI 推荐前三条
        openLawsDefaultModal();
        return;
    }
    const cb = lawsGenerateCallback;
    // V1.2.9: 标记已确认 / V1.2.25: 该标记已不再驱动入口徽标（徽标改为按勾选数判定），仅作"点过确认按钮"的留痕
    caseLawsState.confirmed = true;
    saveCaseLaws();
    refreshCaseLawsEntry();
    exitLawsGenerateMode();
    closeLawsDrawer();
    if (typeof cb === 'function') cb(laws);
}

// ===== V1.2.34 / v1.102: 零勾选法条时的默认勾选确认 =====
function getAiRecommendedLawsForDefault(limit) {
    // 按数组原顺序（buildLawItems 的 core→optional），不按 UI 的「已选置顶」排序
    return (caseLawsState.items || [])
        .filter(function (i) { return i.source !== 'manual'; })
        .slice(0, limit || 3);
}

function openLawsDefaultModal() {
    const overlay = document.getElementById('caseLawsDefaultOverlay');
    const modal = document.getElementById('caseLawsDefaultModal');
    const desc = document.getElementById('caseLawsDefaultDesc');
    const confirmBtn = document.getElementById('caseLawsDefaultConfirmBtn');
    const aiCount = getAiRecommendedLawsForDefault(99).length;
    const n = Math.min(3, aiCount);
    if (desc) {
        desc.innerHTML = aiCount > 0
            ? '你尚未勾选适用法条。继续将默认勾选 <strong>AI 推荐的前 ' + n + ' 条</strong>法条，并写入文书「法律适用依据」章节。可在「本案法条」中再次调整。'
            : '你尚未勾选适用法条，且当前没有 AI 推荐法条。请先通过「手动检索」添加，或点「AI推荐」重新生成。';
    }
    if (confirmBtn) confirmBtn.disabled = aiCount === 0;
    if (overlay) overlay.classList.add('show');
    if (modal) modal.classList.add('show');
}

function closeLawsDefaultModal() {
    const overlay = document.getElementById('caseLawsDefaultOverlay');
    const modal = document.getElementById('caseLawsDefaultModal');
    if (overlay) overlay.classList.remove('show');
    if (modal) modal.classList.remove('show');
}

function confirmLawsDefaultGenerate() {
    const aiItems = getAiRecommendedLawsForDefault(3);
    if (aiItems.length === 0) {
        showNotification('暂无 AI 推荐法条，请先手动检索或重新生成', 'warning');
        return;
    }
    aiItems.forEach(function (i) { i.selected = true; });
    caseLawsState.confirmed = true;
    saveCaseLaws();
    refreshCaseLawsEntry();
    renderLawsList();
    const laws = collectSelectedLaws();
    const cb = lawsGenerateCallback;
    closeLawsDefaultModal();
    exitLawsGenerateMode();
    closeLawsDrawer();
    if (typeof cb === 'function') cb(laws);
}

// 流式输出期间禁用「本案法条」入口
function setCaseLawsEntryDisabled(disabled) {
    const btn = document.getElementById('caseLawsEntryBtn');
    if (!btn) return;
    btn.disabled = !!disabled;
    if (!disabled) refreshCaseLawsEntry();
    else btn.title = '文书生成中，暂不可修改法条';
}

// ===== 引入案由要件弹窗 =====
let pendingElementPresets = { standard: [], mine: [], case: [] };
let pendingElementDirectCallback = null;

function showPreElementConfirmModal(presets, onDirect, onIntroduce) {
    pendingElementPresets = presets || { standard: [], mine: [], case: [] };
    pendingElementDirectCallback = onDirect;
    pendingElementConfirmCallback = onIntroduce;

    const standardCount = (pendingElementPresets.standard || []).length;
    const mineCount = (pendingElementPresets.mine || []).length;
    const caseCount = (pendingElementPresets.case || []).length;
    const totalCount = standardCount + mineCount + caseCount;
    const countEl = document.getElementById('preElementConfirmCount');
    if (countEl) {
        // v2.27 (V1.1.8): 计数纳入个案要件；为 0 时省略"个案 0"段，文案更简洁
        const caseSeg = caseCount > 0 ? ` / 个案 ${caseCount}` : '';
        countEl.textContent = `共 ${totalCount} 个可用要件（标准 ${standardCount} / 我的 ${mineCount}${caseSeg}）`;
    }

    document.getElementById('preElementConfirmOverlay').classList.add('show');
    document.getElementById('preElementConfirmModal').classList.add('show');
}

function closePreElementConfirmModal() {
    document.getElementById('preElementConfirmOverlay').classList.remove('show');
    document.getElementById('preElementConfirmModal').classList.remove('show');
}

function chooseDirectGenerate() {
    closePreElementConfirmModal();
    if (pendingElementDirectCallback) pendingElementDirectCallback();
}

function chooseIntroduceElements() {
    // V1.2: 选择引入后不再弹小窗口，直接以生成模式打开本案要件抽屉展示与编辑答案
    closePreElementConfirmModal();
    openElementsDrawerForGenerate(pendingElementConfirmCallback);
}

function generateMockElementAnswer(preset, caseData) {
    const cause = caseData.cause || '本案';
    const partyA = caseData.partyA || '原告';
    const partyB = caseData.partyB || '被告';
    // 根据要件名称生成简易模拟答案
    const name = preset.name;
    if (name.includes('主体') || name.includes('资格')) return `${partyA}与${partyB}均具备本案适格主体资格。`;
    if (name.includes('事实')) return `经审查在案材料，${cause}相关基本事实已初步查清。`;
    if (name.includes('法律')) return `本案主要涉及${cause}相关法律规定。`;
    if (name.includes('程序')) return `案件受理及审理程序符合法律规定。`;
    if (name.includes('合同')) return `双方签订的合同文本内容明确，权利义务约定清晰。`;
    if (name.includes('履行')) return `现有证据显示合同履行存在一定争议。`;
    if (name.includes('责任')) return `需结合合同约定及实际履行情况认定责任。`;
    if (name.includes('损害')) return `损害后果及数额需结合证据进一步核实。`;
    if (name.includes('金额') || name.includes('数额')) return `相关金额以在案凭证记载为准。`;
    if (name.includes('还款')) return `借款人存在部分还款记录，具体金额需核对。`;
    if (name.includes('利息')) return `双方对利息有约定，利率水平需依法审查。`;
    if (name.includes('时效')) return `诉讼时效需结合催款记录判断。`;
    if (name.includes('证据')) return `现有证据基本能够支撑案件事实认定。`;
    if (name.includes('子女')) return `子女抚养问题需综合考虑子女权益及双方条件。`;
    if (name.includes('财产')) return `夫妻共同财产范围及分割方案需进一步查明。`;
    if (name.includes('债务')) return `共同债务认定需结合借款用途及双方确认情况。`;
    if (name.includes('伤情') || name.includes('后果')) return `损害后果以鉴定意见及医疗记录为准。`;
    if (name.includes('故意')) return `主观故意需结合行为人供述及客观行为综合判断。`;
    if (name.includes('数额') || name.includes('标准')) return `涉案金额已达到相关立案标准。`;
    return `关于“${name}”的问题，需结合案件具体材料进一步分析。`;
}

function openMyElements() {
    const cause = caseItem ? encodeURIComponent(caseItem.cause || '') : '';
    window.open(`my-elements.html${cause ? '?cause=' + cause : ''}`, '_blank');
}

function openMyElementsFromModal() {
    openMyElements();
}

// ===== 右栏 - 结果面板 =====
function showResultLoading() {
    document.getElementById('resultBody').innerHTML = `
        <div class="result-loading">
            <div class="spinner"></div>
            <div>AI正在生成文书...</div>
        </div>
    `;
}

// v2.30/v2.23 (任务 8.8/9.5): 流式输出展示 + 进度指示
// 不可取消，完成后自动渲染为文档编辑器
let streamingTimer = null;
let streamingStartTime = 0;

function startStreamingOutput(fullContent, title) {
    const body = document.getElementById('resultBody');

    // v2.31: 流式开始即切换到结果视图，让结果栏可见
    setLayoutState('generated');
    // 对齐实际系统：生成开始即展示文书信息条
    resultDocTitle = title || '法律文书';
    updateResultDocInfo();

    // 流式输出期间禁用【文书精修】【修改生成设置】按钮
    setResultActionButtonsDisabled(true);

    // V1.2: 流式输出期间禁用「本案要件」入口，避免边生成边修改要件答案
    setCaseElementsEntryDisabled(true);
    // V1.2.4: 流式输出期间同步禁用「本案法条」入口
    setCaseLawsEntryDisabled(true);

    // 清理旧编辑器实例
    if (resultDocEditor) {
        resultDocEditor.destroy();
        resultDocEditor = null;
    }

    // v2.31: 构建流式输出区（顶部进度 + 思考过程 + 文书内容）
    body.innerHTML = `
        <div class="streaming-output-area">
            <div class="streaming-progress-bar">
                <div class="streaming-progress-info">
                    <span><i class="fas fa-circle-notch fa-spin"></i> 正在生成：${escapeHtmlForStreaming(title || '法律文书')}</span>
                    <span class="streaming-stats" id="streamingStats">思考中...</span>
                </div>
                <div class="streaming-progress-track"><div class="streaming-progress-fill" id="streamingProgressFill" style="width:0%"></div></div>
            </div>
            <div class="streaming-thinking" id="streamingThinking">
                <div class="streaming-thinking-title"><i class="fas fa-brain"></i> 思考过程</div>
                <div id="streamingThinkingList"></div>
            </div>
            <div class="streaming-content" id="streamingContent"></div>
        </div>
    `;

    // v2.31: 阶段一——逐条展示思考过程
    const thinkingSteps = buildThinkingSteps(title);
    const thinkingListEl = document.getElementById('streamingThinkingList');
    const contentEl = document.getElementById('streamingContent');
    const statsEl = document.getElementById('streamingStats');
    const fillEl = document.getElementById('streamingProgressFill');

    streamingStartTime = Date.now();
    let thinkIndex = 0;

    const renderNextThinking = () => {
        if (thinkIndex >= thinkingSteps.length) {
            // 思考过程完成，移除光标，进入阶段二
            const lastCursor = thinkingListEl.querySelector('.think-cursor');
            if (lastCursor) lastCursor.remove();
            statsEl.textContent = '正在生成文书正文...';
            startStreamingContent(fullContent, title, contentEl, statsEl, fillEl);
            return;
        }
        // 移除上一条光标
        const prevCursor = thinkingListEl.querySelector('.think-cursor');
        if (prevCursor) prevCursor.remove();

        const item = document.createElement('div');
        item.className = 'streaming-thinking-item';
        item.innerHTML = `${escapeHtmlForStreaming(thinkingSteps[thinkIndex])}<span class="think-cursor"></span>`;
        thinkingListEl.appendChild(item);
        thinkingListEl.scrollTop = thinkingListEl.scrollHeight;

        const progress = Math.round((thinkIndex + 1) / (thinkingSteps.length + 4) * 100);
        fillEl.style.width = progress + '%';
        statsEl.textContent = `思考中 · ${thinkIndex + 1}/${thinkingSteps.length}`;

        thinkIndex++;
        streamingTimer = setTimeout(renderNextThinking, 420 + Math.random() * 380);
    };
    renderNextThinking();
}

// V1.2.4: 脚本匹配渲染——思考过程精简为 3 条（原 6 条），降低等待感
function buildThinkingSteps(title) {
    const t = title || '法律文书';
    return [
        `正在阅读案件材料，梳理案情脉络与当事人信息...`,
        `结合已确认的适用法条，组织${t}的结构与说理...`,
        `生成${t}正文内容...`
    ];
}

// 阶段二：逐步渲染文书正文段落
function startStreamingContent(fullContent, title, contentEl, statsEl, fillEl) {
    const segments = splitContentToSegments(fullContent);
    let segIndex = 0;
    let outputChars = 0;
    const totalSteps = segments.length + 6; // 思考6步基准

    const renderNext = () => {
        if (segIndex >= segments.length) {
            // 输出完成，自动渲染为文档编辑器
            finishStreaming(fullContent, title);
            return;
        }
        const seg = segments[segIndex];
        contentEl.innerHTML += seg;
        outputChars += seg.replace(/<[^>]+>/g, '').length;
        contentEl.scrollTop = contentEl.scrollHeight;

        // 更新进度（思考过程占基准6步，正文段落实时叠加）
        const progress = Math.min(100, Math.round((segIndex + 1 + 6) / totalSteps * 100));
        fillEl.style.width = progress + '%';
        const elapsed = (Date.now() - streamingStartTime) / 1000;
        const speed = outputChars / (elapsed || 1);
        const remainSegs = segments.length - segIndex - 1;
        const remainChars = remainSegs * (outputChars / (segIndex + 1));
        const remainSec = speed > 0 ? Math.ceil(remainChars / speed) : 0;
        statsEl.textContent = `已输出 ${outputChars} 字 · 预计剩余 ${remainSec}s · 第 ${segIndex + 1}/${segments.length} 段`;

        segIndex++;
        // v2.31: 文书正文输出速度适中（每段 500-900ms），整体约3秒
        streamingTimer = setTimeout(renderNext, 500 + Math.random() * 400);
    };
    renderNext();
}

// 设置右栏顶部操作按钮禁用/启用状态
function setResultActionButtonsDisabled(disabled) {
    // v1.107: 生成期间【AI 助手】与文书工具栏同步禁用，完成后恢复
    const aiBtn = document.getElementById('aiqTopEntryBtn');
    if (aiBtn) {
        aiBtn.disabled = disabled;
        aiBtn.title = disabled ? '文书生成中，请稍候' : '基于本案材料提问；生成文书后可打磨文书';
    }
    const refineBtn = document.getElementById('resultRefineBtn');
    const reconfigBtn = document.getElementById('resultReconfigBtn');
    const saveBtn = document.getElementById('resultEditorSaveBtn');
    if (refineBtn) {
        refineBtn.disabled = disabled;
        refineBtn.style.opacity = disabled ? '0.5' : '';
        refineBtn.style.cursor = disabled ? 'not-allowed' : '';
        refineBtn.title = disabled ? '生成中，请稍候' : '基于当前文书上下文进行多轮精修';
    }
    if (reconfigBtn) {
        reconfigBtn.disabled = disabled;
        reconfigBtn.style.opacity = disabled ? '0.5' : '';
        reconfigBtn.style.cursor = disabled ? 'not-allowed' : '';
        reconfigBtn.title = disabled ? '生成中，请稍候' : '修改文书类型、模板、指令与已选材料，默认沿用最近一次生成时的设置';
    }
    // 对齐实际系统：同步顶部【保存】按钮状态
    const saveTopBtn = document.getElementById('resultSaveBtnTop');
    if (saveTopBtn) {
        saveTopBtn.disabled = disabled;
        saveTopBtn.style.opacity = disabled ? '0.5' : '';
        saveTopBtn.style.cursor = disabled ? 'not-allowed' : '';
    }
    // 清单第5项：生成期间同步禁用「自动排版」按钮（v1.91 文案对齐）
    const formatBtn = document.getElementById('caseDocFormatBtn');
    if (formatBtn) {
        formatBtn.disabled = disabled;
        formatBtn.style.opacity = disabled ? '0.5' : '';
        formatBtn.style.cursor = disabled ? 'not-allowed' : '';
        if (!disabled) updateDocFormatBtnState();
    }
    // v1.91: 顶部【下载】按钮一并禁用，避免流式输出中下载到半成品
    const downloadBtn = document.getElementById('headerDownloadBtn');
    if (downloadBtn) {
        downloadBtn.disabled = disabled;
        downloadBtn.style.opacity = disabled ? '0.5' : '';
        downloadBtn.style.cursor = disabled ? 'not-allowed' : '';
    }
    // v2.31: 同步编辑器内保存按钮状态
    if (saveBtn) {
        saveBtn.disabled = disabled;
        saveBtn.style.opacity = disabled ? '0.5' : '';
        saveBtn.style.cursor = disabled ? 'not-allowed' : '';
        saveBtn.title = disabled ? '生成中，请稍候' : '保存到历史文书';
    }
}

// 将文书内容按段落切分为多个片段
function splitContentToSegments(html) {
    // 按 </p> 或 </h2> 或 </h3> 或 <br> 切分
    const parts = html.split(/(?<=<\/(?:p|h2|h3)>)/);
    // 合并过短片段
    const segments = [];
    let buffer = '';
    parts.forEach(p => {
        buffer += p;
        if (buffer.replace(/<[^>]+>/g, '').length > 40) {
            segments.push(buffer);
            buffer = '';
        }
    });
    if (buffer) segments.push(buffer);
    return segments.length > 0 ? segments : [html];
}

function finishStreaming(fullContent, title) {
    if (streamingTimer) { clearTimeout(streamingTimer); streamingTimer = null; }
    showResult(fullContent, title);
    // v2.30: 流式输出完成后启用操作按钮
    setResultActionButtonsDisabled(false);
    // V1.2: 流式输出完成后恢复「本案要件」入口
    setCaseElementsEntryDisabled(false);
    // V1.2.4: 恢复「本案法条」入口
    setCaseLawsEntryDisabled(false);
    // v2.24 (任务 8.8): 流式输出完成后统一提示
    showNotification('文书已生成完成', 'success');
}

// V1.2: 材料树「本案要件」入口按钮的禁用/启用（流式输出期间禁止修改要件答案）
function setCaseElementsEntryDisabled(disabled) {
    const btn = document.getElementById('caseElementsEntryBtn');
    if (!btn) return;
    btn.disabled = disabled;
    btn.title = disabled ? '文书生成中，暂不可修改要件' : '查看本案要件';
    btn.style.opacity = disabled ? '0.5' : '';
    btn.style.cursor = disabled ? 'not-allowed' : '';
}

function escapeHtmlForStreaming(text) {
    if (!text) return '';
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showResult(html, title, opts) {
    // v1.108: opts.silent 仅抑制「文书生成完成」toast，供存笔记进精修复用编辑器载入逻辑
    opts = opts || {};
    resultContent = html;
    resultEditContent = html.replace(/<[^>]+>/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    // 清单第5项：新生成的文书回到「未排版」态，全量格式（案号/签章/落款）需用户手动触发
    docFormatted = false;
    docFormatState = 'idle';
    // 对齐实际系统：更新文书信息条（案件名_文书名 · 第 N 版 · 时间）
    resultDocTitle = title || '法律文书';
    resultDocVersionNo = (caseItem ? getAllDocumentVersions(caseItem.id).length : 0) + 1;
    updateResultDocInfo();

    const body = document.getElementById('resultBody');
    body.innerHTML = '';

    // v2.30: 渲染可复用文档编辑器
    if (typeof DocEditor !== 'undefined') {
        resultDocEditor = new DocEditor(body, {
            content: resultContent,
            placeholder: '暂无生成结果',
            showToolbar: true,
            onChange: (content) => {
                resultContent = content;
            }
        });
        // v2.31: 在编辑器工具栏追加【保存】按钮，点击保存到历史文书
        // v2.32: 追加【下载】按钮，与保存按钮同位置，点击下载文书
        if (resultDocEditor.toolbar) {
            const sep = document.createElement('div');
            sep.className = 'doc-editor-toolbar-sep';
            const saveBtn = document.createElement('button');
            saveBtn.type = 'button';
            saveBtn.className = 'doc-editor-toolbar-btn result-editor-save-btn';
            saveBtn.id = 'resultEditorSaveBtn';
            saveBtn.title = '保存到历史文书';
            saveBtn.innerHTML = '<i class="fas fa-save"></i><span class="btn-label">保存</span>';
            saveBtn.addEventListener('click', (e) => {
                e.preventDefault();
                saveResult();
            });
            const downloadBtn = document.createElement('button');
            downloadBtn.type = 'button';
            downloadBtn.className = 'doc-editor-toolbar-btn result-editor-download-btn';
            downloadBtn.title = '下载文书';
            downloadBtn.innerHTML = '<i class="fas fa-download"></i><span class="btn-label">下载</span>';
            downloadBtn.addEventListener('click', (e) => {
                e.preventDefault();
                downloadResult();
            });
            resultDocEditor.toolbar.appendChild(sep);
            resultDocEditor.toolbar.appendChild(saveBtn);
            resultDocEditor.toolbar.appendChild(downloadBtn);
        }
    } else {
        body.innerHTML = `<div class="fade-in">${resultContent}</div>`;
    }

    setLayoutState('generated');
    updateDocFormatBtnState();
    if (!opts.silent) showNotification('文书生成完成', 'success');
}

// ===== 清单第5项：文书排版（手动触发全量格式：案号 / 签章 / 落款） =====
// 本期默认「标题+统一正文、靠左」流式渲染，全量格式由用户按需手动触发，生成时不自动排版
function formatDocumentLayout() {
    if (guardReadOnly('文书排版')) return;
    if (docFormatState === 'formatting') return;
    // 同步编辑器最新内容
    if (resultDocEditor) resultContent = resultDocEditor.getContent();
    if (!resultContent || !resultContent.trim()) {
        showNotification('暂无可排版的文书，请先生成文书', 'warning');
        return;
    }
    if (docFormatted && !confirm('文书已套用全量格式，是否重新排版？')) return;

    docFormatState = 'formatting';
    updateDocFormatBtnState();
    // 脚本匹配排版（不使用大模型），模拟处理耗时
    setTimeout(() => {
        try {
            const formatted = applyFullDocFormat(resultContent);
            resultContent = formatted;
            if (resultDocEditor) resultDocEditor.setContent(formatted);
            docFormatted = true;
            docFormatState = 'done';
            showNotification('文书排版完成：已补齐案号、落款与签章', 'success');
        } catch (e) {
            docFormatState = docFormatted ? 'done' : 'idle';
            showNotification('排版失败，请重试', 'error');
        }
        updateDocFormatBtnState();
    }, 1200);
}

// 脚本排版：补案号行 + 落款签章区，并标记 doc-formatted（案号/签章的显隐由 CSS 控制）
function applyFullDocFormat(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const first = doc.body.firstElementChild;
    let container;
    if (first && first.classList && first.classList.contains('result-doc')) {
        container = first;
    } else {
        // 无 result-doc 包裹时补一层容器，保证排版类与案号/签章样式生效
        container = doc.createElement('div');
        container.className = 'result-doc';
        while (doc.body.firstChild) container.appendChild(doc.body.firstChild);
        doc.body.appendChild(container);
    }

    // 1) 案号行：插到标题之后（无标题则置顶）
    if (!container.querySelector('.doc-format-caseno')) {
        const caseNoEl = document.getElementById('caseNumber');
        const caseNo = (caseItem && caseItem.caseNumber) || (caseNoEl ? caseNoEl.textContent.trim() : '') || '';
        if (caseNo && caseNo !== '-') {
            const noEl = doc.createElement('div');
            noEl.className = 'doc-format-caseno';
            noEl.textContent = caseNo;
            const heading = container.querySelector('h1, h2');
            if (heading && heading.nextSibling) container.insertBefore(noEl, heading.nextSibling);
            else if (heading) container.appendChild(noEl);
            else container.insertBefore(noEl, container.firstChild);
        }
    }

    // 2) 落款签章区：追加到末尾（法院口径用 getSignerLabel，其余沿用）
    if (!container.querySelector('.doc-format-sign')) {
        const sign = doc.createElement('div');
        sign.className = 'doc-format-sign';
        sign.innerHTML = '<div>' + getSignerLabel(org) + '　张XX</div>' +
            '<div>书记员　王XX</div>' +
            '<div>' + toChineseDate(new Date()) + '</div>' +
            '<div class="doc-format-sign-seal">院印</div>';
        container.appendChild(sign);
    }

    container.classList.add('doc-formatted');
    return container.outerHTML;
}

// 日期转中文（二〇二六年九月十日），用于落款日期
// 年份逐位读（二〇二六），月/日按数值读（九月 / 二十五日），符合司法文书落款习惯
function toChineseDate(date) {
    const cn = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const digitCn = (n) => String(n).split('').map(d => cn[Number(d)]).join('');
    const unitCn = (n) => {
        if (n <= 10) return n === 10 ? '十' : cn[n];
        if (n < 20) return '十' + cn[n - 10];
        const tens = Math.floor(n / 10), ones = n % 10;
        return cn[tens] + '十' + (ones ? cn[ones] : '');
    };
    return digitCn(date.getFullYear()) + '年' + unitCn(date.getMonth() + 1) + '月' + unitCn(date.getDate()) + '日';
}

// 按钮状态：无内容置灰 / 排版中 loading / 已排版「重新排版」
function updateDocFormatBtnState() {
    const btn = document.getElementById('caseDocFormatBtn');
    if (!btn) return;
    const label = document.getElementById('caseDocFormatBtnLabel');
    const icon = document.getElementById('caseDocFormatBtnIcon');
    const hasContent = !!(resultContent && resultContent.trim());

    if (docFormatState === 'formatting') {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.style.cursor = 'not-allowed';
        btn.title = '正在排版，请稍候';
        if (label) label.textContent = '排版中';
        if (icon) icon.className = 'fas fa-circle-notch fa-spin';
        return;
    }
    if (icon) icon.className = 'fas fa-align-left';

    if (!hasContent) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.style.cursor = 'not-allowed';
        btn.title = '暂无可排版的文书，请先生成文书';
        if (label) label.textContent = '自动排版';
        return;
    }

    btn.disabled = false;
    btn.style.opacity = '';
    btn.style.cursor = '';
    if (docFormatted) {
        btn.title = '文书已套用全量格式（案号/签章/落款），点击重新排版';
        if (label) label.textContent = '重新排版';
    } else {
        btn.title = '手动触发全量格式排版（案号/签章/落款），本期默认不自动排版';
        if (label) label.textContent = '自动排版';
    }
}

// 对齐实际系统（2026-09-10）：更新生成结果信息条——文书名称 + 第 N 版 · 系统管理员 · 时间
function updateResultDocInfo() {
    const titleEl = document.getElementById('resultDocInfoTitle');
    if (!titleEl) return;
    const caseName = (caseItem && caseItem.caseName) ? caseItem.caseName + '_' : '';
    titleEl.textContent = caseName + (resultDocTitle || '法律文书');
    const noEl = document.getElementById('resultDocVersionNo');
    if (noEl) noEl.textContent = resultDocVersionNo;
    const subEl = document.getElementById('resultDocInfoSub');
    if (subEl) {
        const n = new Date();
        const p = (x) => (x < 10 ? '0' + x : '' + x);
        subEl.textContent = '第 ' + resultDocVersionNo + ' 版 · 系统管理员 · ' +
            n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()) + ' ' +
            p(n.getHours()) + ':' + p(n.getMinutes());
    }
}

function switchResultTab(tab) {
    // v2.30: 编辑器模式替代预览/源码 tab 切换，保留函数避免旧调用报错
    console.log('[case-files] switchResultTab 已废弃，当前使用文档编辑器');
}

// V1.2.16: 移除 toggleResultCol——结果栏「折叠/展开」按钮为历史遗留，折叠后无展开入口，已随按钮一并删除

function saveResult() {
    if (guardReadOnly('saveResult')) return;
    // v2.30: 从文档编辑器获取最新内容
    if (resultDocEditor) {
        resultContent = resultDocEditor.getContent();
    }

    // 记录当前生成配置
    const isStep = currentGenMethod === 'steps';
    const templateEl = document.getElementById(isStep ? 'stepTemplate' : 'matTemplate');
    const requirementEl = document.getElementById(isStep ? 'stepRequirement' : 'matRequirement');
    const template = templateEl ? templateEl.value : '';
    const requirement = requirementEl ? requirementEl.value : '';
    // V1.3 A7: 生成配置以所选流程为准（workflowId/workflowName 入版本快照；docType=流程文书域，仅作归档键）
    const _wf = (typeof getSelectedWorkflow === 'function') ? getSelectedWorkflow(isStep) : null;
    const workflowId = _wf ? _wf.id : '';
    const workflowName = _wf ? _wf.name : '';
    const docType = _wf ? (getWorkflowDomain(_wf) || '') : '';

    // v2.31: 保存策略
    // - 首次保存（无 lastSavedVersionId）：调用 addDocumentVersion 追加新版本
    // - 后续保存（有 lastSavedVersionId）：调用 updateDocumentVersionContent 覆盖当前版本内容，不新增版本
    if (lastSavedVersionId && typeof updateDocumentVersionContent === 'function') {
        // 覆盖当前版本内容
        const ok = updateDocumentVersionContent(caseItem.id, lastSavedVersionId, resultContent);
        if (ok) {
            showNotification(isNotePolishMode ? '笔记内容已更新' : '文书内容已更新', 'success');
            updateHistoryDocsBtnState();
            updateResultDocInfo();
            // v1.108: 笔记覆盖后同步材料树里的笔记预览（source 仍为 ai_chat，位置不变）
            if (isNotePolishMode && typeof refreshHistoryDocMaterials === 'function') {
                refreshHistoryDocMaterials();
                renderMaterialTree();
            }
        } else {
            showNotification('保存失败，请重试', 'error');
        }
        return;
    }

    // v1.37: 构建分步生成的步骤快照（任务 4.2）
    let stepsSnapshot = null;
    if (isStep && typeof stepsConfig !== 'undefined' && typeof stepData !== 'undefined') {
        stepsSnapshot = stepsConfig.map(s => {
            const data = stepData[s.id] || { items: [], materials: new Set() };
            return {
                stepId: s.id,
                stepName: s.name,
                items: (data.items || []).slice(),
                materialIds: [...(data.materials || [])]
            };
        });
    }

    // v1.37: 首次保存——调用统一版本管理工具，按 docType 合并追加新版本（任务 4.2）
    const savedVersion = addDocumentVersion(caseItem.id, {
        type: 'original',
        genMethod: currentGenMethod,
        source: 'ai',
        content: resultContent,
        createdBy: getCurrentUserName(),
        config: {
            workflowId,
            workflowName,
            docType,
            template,
            prompt: requirement,
            modelId: getCurrentModelId(),
            materialIds: [...selectedMaterialIds],
            materialTokens: (typeof getSelectedMaterialTokens === 'function') ? getSelectedMaterialTokens() : 0,
            stepsSnapshot,
            // v1.45 链 C: 案件阶段作为字段记录，用于传递给 workflow 走分支
            caseStage: getCurrentCaseStage()
        }
    });

    if (savedVersion) {
        lastSavedVersionId = savedVersion.versionId || '';
        showNotification('文书已保存到历史文书', 'success');
        // v1.37: 刷新历史文书按钮状态（任务 4.3）；V1.3.38: 同步材料树历史文书文件夹
        updateHistoryDocsBtnState();
        renderMaterialTree();
        updateResultDocInfo();
    } else {
        showNotification('保存失败，请重试', 'error');
    }
}

// v1.37/v1.38: 历史文书按钮置灰状态（任务 4.3）
function updateHistoryDocsBtnState() {
    const btn = document.getElementById('caseHistoryDocsBtn');
    if (!btn) return;
    const versions = getAllDocumentVersions(caseItem.id);
    if (versions.length === 0) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.style.cursor = 'not-allowed';
        btn.title = '该案件暂无历史文书';
    } else {
        btn.disabled = false;
        btn.style.opacity = '';
        btn.style.cursor = '';
        btn.title = `查看历史文书（${versions.length} 份）`;
    }
}

function downloadResult() {
    // v2.30: 优先从文档编辑器获取纯文本内容
    const content = resultDocEditor ? resultDocEditor.getText() : resultContent.replace(/<[^>]+>/g, '');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${caseItem.caseName || '文书'}_${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('文书已下载', 'success');
}

// ===== 文书精修：跳转多轮对话页面 =====
function refineResult() {
    if (guardReadOnly('refineResult')) return;
    // v2.30: 跳转前同步编辑器最新内容
    if (resultDocEditor) {
        resultContent = resultDocEditor.getContent();
    }
    if (!resultContent) {
        showNotification('请先生成文书', 'warning');
        return;
    }
    // v1.38: 精修跳转 document-polish.html（任务 5.2）
    // 已保存的文书优先用 versionId 跳转；未保存的通过 localStorage 传递内容
    if (lastSavedVersionId) {
        const url = `document-polish.html?caseId=${encodeURIComponent(caseItem.id)}&versionId=${encodeURIComponent(lastSavedVersionId)}`;
        const win = window.open(url, '_blank');
        if (!win) showNotification('浏览器弹窗被拦截，请允许弹窗后重试', 'error');
        return;
    }
    // 未保存：通过 localStorage 传递临时内容
    const matTemplate = document.getElementById('matTemplate');
    const matRequirement = document.getElementById('matRequirement');
    // V1.3 A7: 标题取所选流程名
    const _refineWf = (typeof getSelectedWorkflow === 'function') ? getSelectedWorkflow(currentGenMethod === 'steps') : null;
    const docTypeName = (_refineWf && _refineWf.name) || '';
    const templateName = matTemplate ? getTemplateName(getCurrentTemplates()[matTemplate.value]) : '';
    const title = docTypeName ? (templateName ? `${docTypeName} · ${templateName}` : docTypeName) : (templateName || '法律文书');
    const ctx = {
        caseId: caseItem.id,
        caseName: caseItem.caseName || caseItem.caseNumber || '',
        caseNumber: caseItem.caseNumber || '',
        docTitle: title,
        docContent: resultContent,
        source: 'case-files',
        materialIds: [...selectedMaterialIds],
        prompt: matRequirement ? matRequirement.value.trim() : ''
    };
    localStorage.setItem('refineContext', JSON.stringify(ctx));
    const win = window.open('document-polish.html', '_blank');
    if (!win) showNotification('浏览器弹窗被拦截，请允许弹窗后重试', 'error');
}

// ===== 历史文书面板 =====
function toggleHistoryTasks() {
    document.getElementById('historyTasksOverlay').classList.toggle('show');
    document.getElementById('historyTasksPanel').classList.toggle('show');
    if (document.getElementById('historyTasksPanel').classList.contains('show')) {
        renderHistoryTasks();
    }
}

function renderHistoryTasks() {
    const list = document.getElementById('historyTasksList');
    if (!list || !caseItem) return;
    // v1.38: 按版本展示历史文书（与案件列表页一致）
    const versions = getAllDocumentVersions(caseItem.id);
    if (versions.length === 0) {
        list.innerHTML = '<div class="history-task-empty"><i class="fas fa-folder-open"></i><div>暂无历史文书</div></div>';
        return;
    }
    const docTypes = getCurrentDocTypes();
    const genMethodLabel = (m) => m === 'step' ? '分步生成' : '材料生成';
    const typeLabel = (t) => t === 'polish' ? '精修' : (t === 'regenerate' ? '重新生成' : '首次生成');
    const formatTime = (iso) => {
        if (!iso) return '-';
        const d = new Date(iso);
        return isNaN(d.getTime()) ? iso : d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    };
    list.innerHTML = versions.map(v => {
        // V1.3 A7: 版本标题优先取生成时的流程名（旧版本回退按 docType 查文书类型名）
        const docTypeName = (v.config && v.config.workflowName) || docTypes[v.docType]?.name || '法律文书';
        const versionNo = `v${v.versionTotal - v.versionIndex + 1}`;
        return `
            <div class="history-task-item">
                <div class="history-task-item-title">
                    ${v.title || docTypeName}
                    <span class="version-badge">${versionNo}</span>
                    <span class="doc-gen-method-tag">${genMethodLabel(v.genMethod)}</span>
                    ${v.type !== 'original' ? `<span class="doc-type-tag">${typeLabel(v.type)}</span>` : ''}
                </div>
                <div class="history-task-item-meta">
                    <span>${docTypeName}</span>
                    <span>·</span>
                    <span>${formatTime(v.createdAt)}</span>
                    <span>·</span>
                    <span>${v.createdBy || '-'}</span>
                </div>
                <div class="history-task-item-actions">
                    <button class="history-task-item-btn" onclick="event.stopPropagation();viewHistoryDocVersion('${v.versionId}')"><i class="fas fa-eye"></i> 查看</button>
                    <button class="history-task-item-btn" onclick="event.stopPropagation();refineHistoryDocVersion('${v.versionId}')"><i class="fas fa-pen-nib"></i> 精修</button>
                    <button class="history-task-item-btn" onclick="event.stopPropagation();downloadHistoryDocVersion('${v.versionId}')"><i class="fas fa-download"></i> 下载</button>
                    <button class="history-task-item-btn danger" onclick="event.stopPropagation();deleteHistoryDocVersion('${v.versionId}')"><i class="fas fa-trash-alt"></i> 删除</button>
                </div>
            </div>
        `;
    }).join('');
}

// v1.38: 按 versionId 查找版本
function findHistoryDocVersion(versionId) {
    if (!caseItem || !Array.isArray(caseItem.documents)) return null;
    for (const doc of caseItem.documents) {
        if (!doc || !Array.isArray(doc.versions)) continue;
        const v = doc.versions.find(x => x.versionId === versionId);
        if (v) return { doc, version: v };
    }
    return null;
}

function getHistoryDoc(docId) {
    if (!caseItem || !caseItem.documents) return null;
    return caseItem.documents.find(x => x.id === docId) || null;
}

function applyRegenerateConfig() {
    const regenerateDocId = getUrlParam('regenerateDocId');
    if (!regenerateDocId) return;
    const d = getHistoryDoc(regenerateDocId);
    if (!d) {
        showNotification('要重新生成的文书不存在', 'warning');
        return;
    }

    // v2.20: 模型由 workflow 决定，不再从历史文书恢复（恢复 docType 后由 onMatDocTypeChange/refreshModelFromWorkflow 自动刷新）

    // 恢复材料生成视图配置（V1.3 A7: 按 workflowId / docType 映射回填流程）
    if (d.docType || d.workflowId) {
        selectMaterialWorkflow(d.workflowId || defaultMaterialWorkflowIdForDocType(d.docType), false);
        const matTemplateEl = document.getElementById('matTemplate');
        if (matTemplateEl && d.template) matTemplateEl.value = d.template;
        renderMatTplPreview();   // V1.2.29: 恢复历史版本配置后同步预览
    }
    if (d.requirement !== undefined) {
        const matRequirementEl = document.getElementById('matRequirement');
        if (matRequirementEl) matRequirementEl.value = d.requirement;
    }

    // 同步到分步生成视图配置
    syncStepConfigFromMaterial();

    // 恢复已选材料
    selectedMaterialIds.clear();
    if (d.selectedMaterialIds && d.selectedMaterialIds.length) {
        d.selectedMaterialIds.forEach(id => selectedMaterialIds.add(id));
    }
    renderMaterialTree();
    updateAllSelectedCounts();

    // 若原生成方式为分步生成，切换到分步生成视图
    if (d.genMethod === 'steps') {
        switchToStepView({ auto: false });
    }

    showNotification('已加载历史文书的生成配置，可调整后再生成', 'success');
}

function viewHistoryDoc(docId) {
    const d = getHistoryDoc(docId);
    if (!d) return;
    window.location.href = `document-detail.html?caseId=${caseId}&docId=${docId}`;
}

function refineHistoryDoc(docId) {
    const d = getHistoryDoc(docId);
    if (!d) return;
    const content = (d.versions && d.versions[0] && d.versions[0].content) || '';
    localStorage.setItem('refineContext', JSON.stringify({
        caseName: caseItem.caseName || caseItem.caseNumber || '',
        docTitle: d.title || '法律文书',
        docContent: content
    }));
    const win = window.open('chat.html?refine=1', '_blank');
    if (!win) {
        showNotification('弹出窗口被阻止，请允许弹出窗口后重试', 'warning');
    }
}

function regenerateHistoryDoc(docId) {
    const d = getHistoryDoc(docId);
    if (!d) return;
    window.location.href = `case-files.html?caseId=${caseId}&regenerateDocId=${docId}`;
}

function downloadHistoryDoc(docId) {
    const d = getHistoryDoc(docId);
    if (!d) return;
    const content = (d.versions && d.versions[0] && d.versions[0].content) || '';
    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>${d.title || '法律文书'}</title>
    <style>body{font-family:'Noto Serif SC','SimSun',serif;line-height:2;padding:40px;max-width:800px;margin:0 auto;}h2{text-align:center;font-size:22pt;}p{text-indent:2em;font-size:14pt;}</style>
</head>
<body>${content}</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${caseItem.caseName || d.title || '法律文书'}.html`;
    a.click();
    URL.revokeObjectURL(url);
}

function deleteHistoryDoc(docId) {
    const d = getHistoryDoc(docId);
    if (!d) return;
    if (!confirm(`确定要删除文书「${d.title || '未命名文书'}」吗？删除后不可恢复。`)) return;
    caseItem.documents = caseItem.documents.filter(x => x.id !== docId);
    caseItem.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    renderHistoryTasks();
    showNotification('文书已删除', 'success');
}

// v1.38: 按 versionId 操作历史文书版本
function viewHistoryDocVersion(versionId) {
    const res = findHistoryDocVersion(versionId);
    if (!res) { showNotification('版本不存在', 'error'); return; }
    const { doc, version } = res;
    const title = version.title || doc.title || caseItem.caseName || '法律文书';
    const content = version.content || '';
    const caseNo = caseItem.caseNumber || '';
    const causeName = caseItem.cause || '';
    const previewWin = window.open('', '_blank', 'width=900,height=800,menubar=no,toolbar=no');
    if (!previewWin) {
        showNotification('浏览器弹窗被拦截，请允许弹窗后重试', 'error');
        return;
    }
    previewWin.document.write('<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>' + title + ' - 文书预览</title>\n    <style>\n        body { font-family: "Noto Serif SC", "SimSun", serif; margin: 0; padding: 40px; background: #f5f5f5; }\n        .preview-container { max-width: 800px; margin: 0 auto; background: white; padding: 50px 60px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }\n        .preview-header { text-align: center; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #333; }\n        .preview-title { font-size: 22px; font-weight: 700; margin: 0 0 10px; color: #1a1a1a; }\n        .preview-meta { font-size: 14px; color: #666; }\n        .preview-content { font-size: 16px; line-height: 1.8; color: #333; }\n        .preview-content p { margin: 1em 0; text-indent: 2em; }\n        .preview-content h2 { font-size: 18px; font-weight: 600; margin: 2em 0 1em; color: #1a1a1a; }\n        .preview-content h3 { font-size: 16px; font-weight: 600; margin: 1.5em 0 0.8em; color: #1a1a1a; }\n        .preview-footer { margin-top: 60px; text-align: right; font-size: 14px; color: #666; }\n        @media print {\n            body { background: white; padding: 0; }\n            .preview-container { box-shadow: none; padding: 20px; }\n        }\n    </style>\n</head>\n<body>\n    <div class="preview-container">\n        <div class="preview-header">\n            <div class="preview-title">' + title + '</div>\n            <div class="preview-meta">' + caseNo + ' · ' + causeName + '</div>\n        </div>\n        <div class="preview-content">' + content + '</div>\n        <div class="preview-footer">文书生成时间：' + new Date().toLocaleString() + '</div>\n    </div>\n</body>\n</html>');
    previewWin.document.close();
}

function refineHistoryDocVersion(versionId) {
    const res = findHistoryDocVersion(versionId);
    if (!res) { showNotification('版本不存在', 'error'); return; }
    // v1.38: 跳转精修页面（任务 5.2）
    const url = `document-polish.html?caseId=${encodeURIComponent(caseItem.id)}&versionId=${encodeURIComponent(versionId)}`;
    const win = window.open(url, '_blank');
    if (!win) {
        showNotification('浏览器弹窗被拦截，请允许弹窗后重试', 'warning');
    }
}

function downloadHistoryDocVersion(versionId) {
    const res = findHistoryDocVersion(versionId);
    if (!res) { showNotification('版本不存在', 'error'); return; }
    const { doc, version } = res;
    const content = version.content || '';
    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>${doc.title || '法律文书'}</title>
    <style>body{font-family:'Noto Serif SC','SimSun',serif;line-height:2;padding:40px;max-width:800px;margin:0 auto;}h2{text-align:center;font-size:22pt;}p{text-indent:2em;font-size:14pt;}</style>
</head>
<body>${content}</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${caseItem.caseName || doc.title || '法律文书'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('文书已下载', 'success');
}

function deleteHistoryDocVersion(versionId) {
    const res = findHistoryDocVersion(versionId);
    if (!res) { showNotification('版本不存在', 'error'); return; }
    const { doc, version } = res;
    if (!confirm(`确定要删除版本「${doc.title || '未命名文书'}」吗？删除后不可恢复。`)) return;
    const ok = deleteDocumentVersion(caseItem.id, versionId);
    if (ok) {
        selectedMaterialIds.delete(`histdoc_${versionId}`); // V1.3.38: 同步取消材料树勾选
        renderHistoryTasks();
        updateHistoryDocsBtnState();
        renderMaterialTree();
        showNotification('版本已删除', 'success');
    } else {
        showNotification('删除失败', 'error');
    }
}

// ===== 文件上传 =====
function openUploadModal(preselectedCategory) {
    if (guardReadOnly('openUploadModal')) return;
    document.getElementById('uploadOverlay').classList.add('show');
    document.getElementById('uploadModal').classList.add('show');
    pendingUploadFiles = [];
    document.getElementById('uploadList').innerHTML = '';

    const select = document.getElementById('uploadCategorySelect');
    select.innerHTML = '<option value="">自动分类</option>' +
        getMaterialCategoryNames().map(cat => `<option value="${cat}">${cat}</option>`).join('');
    select.value = preselectedCategory || '';
}

function closeUploadModal() {
    document.getElementById('uploadOverlay').classList.remove('show');
    document.getElementById('uploadModal').classList.remove('show');
}

function handleFileSelect(event) {
    const files = event.target.files;
    pendingUploadFiles = [...files];
    renderUploadList();
}

function renderUploadList() {
    const list = document.getElementById('uploadList');
    list.innerHTML = pendingUploadFiles.map((f, i) => `
        <div class="upload-list-item">
            <span><i class="fas ${getFileIcon(f.name)}"></i> ${f.name}</span>
            <span style="color:var(--text-muted)">${(f.size / 1024).toFixed(1)} KB</span>
        </div>
    `).join('');
}

function confirmUpload() {
    if (!pendingUploadFiles.length) {
        showNotification('请先选择文件', 'warning');
        return;
    }
    if (!caseItem.files) caseItem.files = [];
    const targetCategory = document.getElementById('uploadCategorySelect').value;
    pendingUploadFiles.forEach(f => {
        const fileObj = {
            id: `file_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            name: f.name,
            size: `${(f.size / 1024).toFixed(1)} KB`,
            estimatedTokens: estimateFileTokens(f),
            uploadDate: new Date().toISOString().split('T')[0],
            ocrStatus: 'done'
        };
        if (targetCategory) fileObj.category = targetCategory;
        caseItem.files.push(fileObj);
    });
    caseItem.fileCount = caseItem.files.length;
    caseItem.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    renderMaterialTree();
    closeUploadModal();
    // v1.115: 问答视图打开时同步刷新空态/检索范围（无材料 → 有材料）
    if (aiChatDrawerOpen) renderAiChat();
    showNotification(`已上传 ${pendingUploadFiles.length} 个文件`, 'success');
}

// ===== 文件重命名 =====
function startRename(fileId) {
    if (guardReadOnly('startRename')) return;
    const file = (caseItem.files || []).find(f => f.id === fileId);
    if (!file) return;
    const item = document.querySelector(`.material-item[data-id="${fileId}"]`);
    const targetEl = item ? item.querySelector('.material-item-name') : null;
    if (!targetEl) return;

    const oldName = file.name;
    targetEl.outerHTML = `<input class="rename-input material-item-name" value="${oldName}" id="renameInput" onblur="submitRename('${fileId}')" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='Escape')renderMaterialTree()">`;
    const input = document.getElementById('renameInput');
    if (input) {
        input.focus();
        const dotIndex = oldName.lastIndexOf('.');
        if (dotIndex > 0) {
            input.setSelectionRange(0, dotIndex);
        } else {
            input.select();
        }
    }
}

function submitRename(fileId) {
    const input = document.getElementById('renameInput');
    if (!input) return;
    const newName = input.value.trim();
    const file = (caseItem.files || []).find(f => f.id === fileId);
    if (file && newName && newName !== file.name) {
        file.name = newName;
        file.updatedAt = new Date().toISOString().split('T')[0];
        caseItem.updatedAt = new Date().toISOString().split('T')[0];
        saveBusinessSystems();
        showNotification('文件名已更新', 'success');
    }
    renderMaterialTree();
}

function startChangeCategory(fileId) {
    if (guardReadOnly('startChangeCategory')) return;
    const file = (caseItem.files || []).find(f => f.id === fileId);
    if (!file) return;
    const item = document.querySelector(`.material-item[data-id="${fileId}"]`);
    if (!item) return;
    const actionBtn = item.querySelector('.material-item-action[title="设置分类"]');
    if (!actionBtn) return;

    const categories = getMaterialCategoryNames();
    const options = categories.map(cat =>
        `<option value="${cat}" ${cat === file.category ? 'selected' : ''}>${cat}</option>`
    ).join('');

    actionBtn.outerHTML = `
        <select class="category-select" onchange="changeFileCategory('${fileId}', this.value);event.stopPropagation();" onclick="event.stopPropagation();" onblur="renderMaterialTree()">
            <option value="">自动分类</option>
            ${options}
        </select>
    `;
    const select = item.querySelector('.category-select');
    if (select) select.focus();
}

function changeFileCategory(fileId, newCategory) {
    const file = (caseItem.files || []).find(f => f.id === fileId);
    if (!file) return;
    if (newCategory === file.category) {
        renderMaterialTree();
        return;
    }
    if (newCategory) {
        file.category = newCategory;
    } else {
        delete file.category;
    }
    file.updatedAt = new Date().toISOString().split('T')[0];
    caseItem.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    showNotification('材料分类已更新', 'success');
    renderMaterialTree();
}

// ===== 删除功能 =====
function confirmDeleteFile(fileId) {
    if (guardReadOnly('confirmDeleteFile')) return;
    const file = (caseItem.files || []).find(f => f.id === fileId);
    if (!file) return;
    if (!confirm(`确定删除材料「${file.name}」？`)) return;
    deleteFile(fileId);
}

function deleteFile(fileId) {
    caseItem.files = (caseItem.files || []).filter(f => f.id !== fileId);
    caseItem.fileCount = caseItem.files.length;
    caseItem.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    selectedMaterialIds.delete(fileId);
    renderMaterialTree();
    showNotification('材料已删除', 'success');
}

function deleteSelectedMaterials() {
    if (guardReadOnly('deleteSelectedMaterials')) return;
    if (selectedMaterialIds.size === 0) return;
    if (!confirm(`确定删除已选的 ${selectedMaterialIds.size} 个材料？历史文书与AI问答笔记仅取消勾选，文书本身请到历史文书面板删除`)) return;

    // V1.3.38: 历史文书虚拟材料不参与文件删除，仅取消勾选
    const idsToDelete = Array.from(selectedMaterialIds).filter(id => !id.startsWith('histdoc_'));
    const histIds = Array.from(selectedMaterialIds).filter(id => id.startsWith('histdoc_'));
    caseItem.files = (caseItem.files || []).filter(f => !idsToDelete.includes(f.id));
    caseItem.fileCount = caseItem.files.length;
    caseItem.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    selectedMaterialIds.clear();
    renderMaterialTree();
    showNotification(`已删除 ${idsToDelete.length} 个材料${histIds.length ? `，已取消勾选 ${histIds.length} 份虚拟文书` : ''}`, 'success');
}

// ===== v2.24 (任务 8.6 / 9.4): 本案要件抽屉 =====
// 抽屉状态与缓存
let caseElementsDrawerOpen = false;
let caseElementsCache = { standard: [], mine: [], case: [] }; // 当前案件三类要件缓存
let caseElementsAnswers = {};      // { [要件名]: 答案 }，与 localStorage.caseElements_${caseId} 同步
let caseElementsSelection = new Set(); // 选中的要件名集合
let caseElementsFollowUps = {};    // { [要件名]: [{q,a}] }，与 localStorage.caseElementsFollowUps_${caseId} 同步
let currentQaElement = null;       // 当前正在问答的要件对象

// ---- 个案要件存取（案件维度）----
function getCaseCustomElements(cid) {
    if (!cid) return [];
    try {
        const arr = JSON.parse(localStorage.getItem(`caseCustomElements_${cid}`) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
}
function setCaseCustomElements(cid, arr) {
    if (!cid) return;
    localStorage.setItem(`caseCustomElements_${cid}`, JSON.stringify(arr || []));
}

// v2.27 (V1.1.8): 将个案要件合并进 allPresets，供引入要件弹框统一消费
// 与 loadCaseElementsAll 保持一致的过滤（enabled !== false）与 source 标记
// v2.31 (V1.2.1): 标准/我的要件按本案移除记录过滤（mergeCaseElements 同时服务一步/分步生成的引入弹框计数）
function mergeCaseElements(allPresets, cid) {
    const base = allPresets && typeof allPresets === 'object' ? allPresets : { standard: [], mine: [] };
    const removedSet = new Set(getRemovedElementNames(cid));
    const filterRemoved = (arr) => (arr || []).filter(p => p && p.name && !removedSet.has(p.name));
    const caseCustom = getCaseCustomElements(cid)
        .filter(p => p && p.enabled !== false)
        .map(p => ({ ...p, source: 'case' }));
    return {
        standard: filterRemoved(base.standard),
        mine: filterRemoved(base.mine),
        case: caseCustom
    };
}

// ---- V1.2.1: 标准/我的要件个案移除记录存取（案件维度）----
// 移除 = 个案内"不引用"，非物理删除：后台案由模板与个人要件预设不受影响，恢复默认要件可一键还原
function getRemovedElementNames(cid) {
    if (!cid) return [];
    try {
        const arr = JSON.parse(localStorage.getItem(`caseElementsRemoved_${cid}`) || '[]');
        return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
}
function setRemovedElementNames(cid, arr) {
    if (!cid) return;
    localStorage.setItem(`caseElementsRemoved_${cid}`, JSON.stringify(arr || []));
}

// ---- 要件答案存取（案件维度）----
function loadElementAnswers(cid) {
    if (!cid) return {};
    try {
        const obj = JSON.parse(localStorage.getItem(`caseElements_${cid}`) || '{}');
        return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) { return {}; }
}
function saveElementAnswers(cid, obj) {
    if (!cid) return;
    localStorage.setItem(`caseElements_${cid}`, JSON.stringify(obj || {}));
}

// ---- 要件勾选状态存取（案件维度）----
function loadElementSelection(cid) {
    if (!cid) return new Set();
    try {
        const arr = JSON.parse(localStorage.getItem(`caseElementsSelection_${cid}`) || '[]');
        return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) { return new Set(); }
}
function saveElementSelection(cid, set) {
    if (!cid) return;
    localStorage.setItem(`caseElementsSelection_${cid}`, JSON.stringify(Array.from(set || [])));
}

// ---- 要件追问历史存取（案件维度）----
function loadElementFollowUps(cid) {
    if (!cid) return {};
    try {
        const obj = JSON.parse(localStorage.getItem(`caseElementsFollowUps_${cid}`) || '{}');
        return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) { return {}; }
}
function saveElementFollowUps(cid, obj) {
    if (!cid) return;
    localStorage.setItem(`caseElementsFollowUps_${cid}`, JSON.stringify(obj || {}));
}

// v2.28: 判断案件是否已做过 AI 总结（caseElementsAnswers 中存在任意要件答案）
function hasExistingElementAnswers() {
    if (!caseItem) return false;
    const all = [
        ...(caseElementsCache.standard || []),
        ...(caseElementsCache.mine || []),
        ...(caseElementsCache.case || [])
    ];
    return all.some(p => p && p.name && (caseElementsAnswers[p.name] || '').trim().length > 0);
}

// v2.28: 收集已生成的要件答案，供 generateByMaterial/compileSteps 直接引入
function collectExistingElementAnswers() {
    const result = [];
    const all = [
        ...(caseElementsCache.standard || []).map(p => ({ ...p, source: 'standard' })),
        ...(caseElementsCache.mine || []).map(p => ({ ...p, source: 'mine' })),
        ...(caseElementsCache.case || []).map(p => ({ ...p, source: 'case' }))
    ];
    all.forEach(p => {
        const ans = (caseElementsAnswers[p.name] || '').trim();
        if (ans) {
            result.push({ name: p.name, question: p.question, answer: ans });
        }
    });
    return result;
}

// 加载当前案件的全部要件（标准 + 我的 + 个案），同步刷新缓存与答案
function loadCaseElementsAll() {
    if (!caseItem) {
        caseElementsCache = { standard: [], mine: [], case: [] };
        caseElementsAnswers = {};
        caseElementsSelection = new Set();
        caseElementsFollowUps = {};
        return caseElementsCache;
    }
    const _org = localStorage.getItem('currentBusiness') || org || 'court';
    const _cw = parseCaseWord(caseItem.caseNumber, _org);
    const presets = getAllElementPresets(caseItem.cause, _org, _cw);
    // v2.31 (V1.2.1): 标准/我的要件按本案移除记录过滤（仅本案生效，不动后台模板与个人预设）
    const _removedSet = new Set(getRemovedElementNames(caseItem.id));
    const standard = (presets.standard || [])
        .filter(p => p && p.name && !_removedSet.has(p.name))
        .map(p => ({ ...p, source: 'standard' }));
    const mine = (presets.mine || [])
        .filter(p => p && p.name && !_removedSet.has(p.name))
        .map(p => ({ ...p, source: 'mine' }));
    const caseCustom = getCaseCustomElements(caseItem.id)
        .filter(p => p && p.enabled !== false)
        .map(p => ({ ...p, source: 'case' }));
    caseElementsCache = { standard, mine, case: caseCustom };
    caseElementsAnswers = loadElementAnswers(caseItem.id);
    caseElementsSelection = loadElementSelection(caseItem.id);
    caseElementsFollowUps = loadElementFollowUps(caseItem.id);
    return caseElementsCache;
}

// 更新材料树底部入口按钮的数字
function refreshCaseElementsEntryCount() {
    const data = caseElementsCache && (caseElementsCache.standard || caseElementsCache.mine || caseElementsCache.case)
        ? caseElementsCache
        : loadCaseElementsAll();
    const n = (data.standard?.length || 0) + (data.mine?.length || 0) + (data.case?.length || 0);
    const el = document.getElementById('caseElementsEntryCount');
    if (el) el.textContent = String(n);
}

// ---- 抽屉开关 ----
function toggleElementsDrawer() {
    if (caseElementsDrawerOpen) {
        closeElementsDrawer();
    } else {
        openElementsDrawer();
    }
}
let caseElementsFilter = 'all'; // V1.3.31: 本案要件分类标签过滤（all/standard/mine/case）

function openElementsDrawer() {
    // V1.3.18 A24: 与 AI问答抽屉互斥
    if (aiChatDrawerOpen) closeAiChatDrawer();
    caseElementsFilter = 'all';
    loadCaseElementsAll();
    renderElementsList();
    syncElementCategoryTabs();
    document.getElementById('caseElementsOverlay').classList.add('show');
    document.getElementById('caseElementsDrawer').classList.add('show');
    caseElementsDrawerOpen = true;
}
function closeElementsDrawer() {
    // v1.51: 清理一键生成加载态
    resetAiSummarizeLoading();
    document.getElementById('caseElementsOverlay').classList.remove('show');
    document.getElementById('caseElementsDrawer').classList.remove('show');
    caseElementsDrawerOpen = false;
    toggleCaseElementAddForm(false);
    // V1.2: 生成模式下关闭抽屉（X/遮罩/ESC）= 放弃本次生成，回到配置区，不触发生成
    // （抽屉内已编辑/生成的答案已持久化，关闭不丢失）
    exitDrawerGenerateMode();
}

// ---- 渲染要件列表 ----
function renderElementsList() {
    const body = document.getElementById('caseElementsBody');
    if (!body) return;
    const data = caseElementsCache || { standard: [], mine: [], case: [] };
    let standard = data.standard || [];
    let mine = data.mine || [];
    let caseC = data.case || [];
    // V1.3.31: 分类标签过滤（'all' 保留三组堆叠）
    if (caseElementsFilter === 'standard') { mine = []; caseC = []; }
    else if (caseElementsFilter === 'mine') { standard = []; caseC = []; }
    else if (caseElementsFilter === 'case') { standard = []; mine = []; }

    // 统计条
    const statsEl = document.getElementById('caseElementsStats');
    if (statsEl) {
        statsEl.innerHTML = `
            <span class="stat-item"><span class="stat-dot standard"></span> 标准 <span class="stat-num">${standard.length}</span></span>
            <span class="stat-item"><span class="stat-dot mine"></span> 我的 <span class="stat-num">${mine.length}</span></span>
            <span class="stat-item"><span class="stat-dot case"></span> 个案 <span class="stat-num">${caseC.length}</span></span>
        `;
    }

    // v2.31 (V1.2.1): 恢复默认要件入口——仅当本案存在已移除的标准/我的要件时显示
    const restoreLink = document.getElementById('restoreElementsLink');
    if (restoreLink) {
        const removedCount = caseItem ? getRemovedElementNames(caseItem.id).length : 0;
        if (removedCount > 0) {
            restoreLink.classList.remove('hidden');
            restoreLink.disabled = aiBatchGenerating;
            restoreLink.title = aiBatchGenerating ? '生成中，请稍候' : '恢复本案已移除的标准/我的要件';
        } else {
            restoreLink.classList.add('hidden');
            restoreLink.disabled = false;
            restoreLink.title = '';
        }
    }

    if (standard.length === 0 && mine.length === 0 && caseC.length === 0) {
        const emptyTitle = caseElementsFilter === 'all' ? '本案暂无可用要件'
            : `「${caseElementsFilter === 'standard' ? '标准' : caseElementsFilter === 'mine' ? '我的' : '个案'}」分类下暂无要件`;
        body.innerHTML = `
            <div class="case-elements-empty">
                <i class="fas fa-inbox"></i>
                <div>${emptyTitle}</div>
                <div style="font-size:11px;margin-top:6px;">可在下方新增个案要件，或前往"管理我的要件"维护</div>
            </div>
        `;
        updateAiSummarizeBtnState(0);
        return;
    }

    let html = '';
    if (standard.length > 0) html += renderElementsGroup('标准要件', standard, 'standard');
    if (mine.length > 0) html += renderElementsGroup('我的要件', mine, 'mine');
    if (caseC.length > 0) html += renderElementsGroup('个案要件', caseC, 'case');
    body.innerHTML = html;
    updateAiSummarizeBtnState(standard.length + mine.length + caseC.length);
    // V1.2: 生成模式下，列表渲染后同步刷新确认生成按钮计数（覆盖编辑/重新生成/优化/新增删除等变更）
    if (drawerGenerateMode) updateDrawerGenerateBtn();
}

// V1.3.31: 本案要件分类标签切换
function switchElementCategory(cat) {
    caseElementsFilter = cat;
    syncElementCategoryTabs();
    renderElementsList();
    if (drawerGenerateMode) updateDrawerGenerateBtn();
}

// V1.3.31: 同步分类标签高亮态
function syncElementCategoryTabs() {
    document.querySelectorAll('.case-elements-tab').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-cat') === caseElementsFilter);
    });
}

// v2.29: 一键生成按钮可用性控制——无可用要件时置灰并提示
// v2.31 (V1.2.1): 批量生成运行期间保持禁用
function updateAiSummarizeBtnState(totalCount) {
    const btn = document.getElementById('aiSummarizeBtn');
    if (!btn) return;
    if (totalCount > 0) {
        btn.disabled = aiBatchGenerating;
        btn.classList.remove('disabled');
        btn.title = aiBatchGenerating ? '答案生成中，请稍候' : '';
    } else {
        btn.disabled = true;
        btn.classList.add('disabled');
        btn.title = '暂无要件可生成，请先新增或维护要件';
    }
}

function renderElementsGroup(title, items, source) {
    const listHtml = items.map((p, idx) => {
        const checked = caseElementsSelection.has(p.name) ? 'checked' : '';
        return `
            <div class="case-elements-item">
                <input type="checkbox" ${checked} onchange="toggleDrawerElementSelection('${escapeJsString(p.name)}', this.checked)">
                <div class="case-elements-item-body">${buildElementItemBodyHtml(p, source)}</div>
            </div>
        `;
    }).join('');
    return `
        <div class="case-elements-group">
            <div class="case-elements-group-title">${title} <span class="group-count">${items.length} 项</span></div>
            ${listHtml}
        </div>
    `;
}

// v2.31 (V1.2.1): 单条要件卡片正文 HTML（标题+问题+答案区），供整体渲染与就地刷新（refreshElementItemDom）共用
function buildElementItemBodyHtml(p, source) {
    const answer = (caseElementsAnswers[p.name] || '').trim();
    const answered = answer.length > 0;
    const answeredDot = answered ? '<span class="answered-dot" title="已生成答案"></span>' : '';
    // v2.31 (V1.2.1): 标准/我的要件支持从本案移除（复用个案要件删除按钮样式，仅本案生效）；个案要件维持物理删除
    const delBtn = source === 'case'
        ? `<button type="button" class="case-elements-item-del-btn" onclick="deleteCaseElement('${escapeJsString(p.name)}')" title="删除该个案要件"><i class="fas fa-trash-alt"></i></button>`
        : `<button type="button" class="case-elements-item-del-btn" onclick="removeElementFromCase('${escapeJsString(p.name)}')" title="从本案移除，不影响案由模板"><i class="fas fa-trash-alt"></i></button>`;
    // 已答状态直接在要件项下方展示答案内容；操作按钮参考分步生成（编辑/重新生成/内容优化）
    let answerHtml = '';
    if (answered) {
        const followUps = (caseElementsFollowUps[p.name] || []);
        const optimizeCount = followUps.length;
        const optimizeDisabled = optimizeCount >= 3 ? 'disabled title="已达到最大优化轮次（3 轮）"' : '';
        const optimizeLabel = optimizeCount > 0 ? `内容优化（${optimizeCount}/3）` : '内容优化';
        // v1.63: 优化记录（与分步生成 v1.61/v1.62 逻辑一致）——置顶「优化前原始内容」可回填；
        // 每轮下行展示该轮优化前内容（beforeAnswer → 上一轮 appliedAnswer → 兜底 f.a）
        const pv = s => { const t = (s || '').replace(/\s+/g, ' ').trim(); return t.length > 60 ? t.substring(0, 60) + '…' : t; };
        const origAnswer = (followUps.length > 0 && followUps[0].beforeAnswer != null) ? followUps[0].beforeAnswer : null;
        const followUpsHtml = origAnswer != null
            ? `<details class="case-elements-optimization-history">
                    <summary>优化记录（已优化 ${followUps.length} 轮，可回填历史状态）</summary>
                    <div class="case-elements-followup-item">
                        <div class="case-elements-followup-q"><i class="fas fa-file-alt"></i> 优化前原始内容</div>
                        <div class="case-elements-followup-a"><i class="fas fa-comment-dots"></i> ${escapeHtmlForElements(pv(origAnswer))}</div>
                        <div class="case-elements-followup-actions">
                            <button type="button" class="case-elements-item-edit-btn" onclick="restoreElementOriginal('${escapeJsString(p.name)}')"><i class="fas fa-undo"></i> 回填</button>
                        </div>
                    </div>
                    ${followUps.slice(0, -1).map((f, idx) => {
                        let before = f.beforeAnswer;
                        if (before == null && idx > 0 && followUps[idx - 1].appliedAnswer != null) before = followUps[idx - 1].appliedAnswer;
                        const aHtml = before != null
                            ? `<div class="case-elements-followup-a"><i class="fas fa-comment-dots"></i> ${escapeHtmlForElements(pv(before))}</div>`
                            : `<div class="case-elements-followup-a"><i class="fas fa-comment-dots"></i> ${escapeHtmlForElements(f.a)}</div>`;
                        return `
                        <div class="case-elements-followup-item">
                            <div class="case-elements-followup-q"><i class="fas fa-question-circle"></i> 第 ${idx + 1} 轮：${escapeHtmlForElements(f.q)}</div>
                            ${aHtml}
                            <div class="case-elements-followup-actions">
                                <button type="button" class="case-elements-item-edit-btn" onclick="backfillElementOptimization('${escapeJsString(p.name)}', ${idx})"><i class="fas fa-undo"></i> 回填</button>
                                <button type="button" class="case-elements-item-edit-btn" onclick="deleteElementOptimization('${escapeJsString(p.name)}', ${idx})"><i class="fas fa-trash-alt"></i> 删除</button>
                            </div>
                        </div>
                    `;}).join('')}
                </details>`
            : '';
        answerHtml = `<div class="case-elements-item-answer">
               <div class="answer-text">${escapeHtmlForElements(answer)}</div>
               <div class="case-elements-item-actions">
                   <button type="button" class="case-elements-item-edit-btn" onclick="editElementAnswerInline('${escapeJsString(p.name)}')"><i class="fas fa-edit"></i> 编辑</button>
                   <button type="button" class="case-elements-item-edit-btn" onclick="regenerateElementAnswer('${escapeJsString(p.name)}')"><i class="fas fa-redo"></i> 重新生成</button>
                   <button type="button" class="case-elements-item-edit-btn" onclick="contentOptimizeElement('${escapeJsString(p.name)}')" ${optimizeDisabled}><i class="fas fa-magic-wand-sparkles"></i> ${optimizeLabel}</button>
               </div>
               <div class="case-elements-followup-list">${followUpsHtml}</div>
           </div>`;
    } else if (elementGeneratingNames.has(p.name)) {
        // v2.31 (V1.2.1): 该要件正在生成中（批量或单条）——轻量单条生成指示
        answerHtml = `<div class="case-elements-item-generating"><span class="ec-spinner ec-spinner-sm"></span><span>正在生成参考答案…</span></div>`;
    } else {
        // v2.31 (V1.2.1): 未答要件提供单条【生成答案】入口（对齐实际系统）
        answerHtml = `<div class="case-elements-item-pending">
               <button type="button" class="case-elements-item-edit-btn" onclick="generateSingleElementAnswer('${escapeJsString(p.name)}')"><i class="fas fa-magic-wand-sparkles"></i> 生成答案</button>
           </div>`;
    }
    return `
        <div class="case-elements-item-title">
            ${escapeHtmlForElements(p.name)} ${answeredDot}
            <span class="source-tag ${source}">${sourceLabel(source)}</span>
            ${delBtn}
        </div>
        <div class="case-elements-item-question">${escapeHtmlForElements(p.question || '')}</div>
        ${answerHtml}
    `;
}

// v2.27: 内联编辑要件答案（替代原 openElementQaModal 弹窗）
function editElementAnswerInline(name) {
    if (!caseItem) return;
    const current = caseElementsAnswers[name] || '';
    const itemEls = document.querySelectorAll('.case-elements-item');
    let targetEl = null;
    itemEls.forEach(el => {
        const titleEl = el.querySelector('.case-elements-item-title');
        if (titleEl && titleEl.textContent.includes(name)) {
            targetEl = el;
        }
    });
    if (!targetEl) return;
    const body = targetEl.querySelector('.case-elements-item-body');
    if (!body || body.querySelector('.inline-edit-area')) return;
    const existingAnswer = body.querySelector('.case-elements-item-answer');
    if (existingAnswer) existingAnswer.remove();
    const editHtml = `
        <div class="case-elements-item-answer inline-edit-area">
            <textarea class="inline-edit-textarea" placeholder="">${escapeHtmlForElements(current)}</textarea>
            <div class="inline-edit-actions">
                <button type="button" class="case-elements-item-edit-btn" onclick="saveElementAnswerInline('${escapeJsString(name)}')"><i class="fas fa-save"></i> 保存</button>
                <button type="button" class="case-elements-item-edit-btn" onclick="renderElementsList();"><i class="fas fa-times"></i> 取消</button>
            </div>
        </div>
    `;
    body.insertAdjacentHTML('beforeend', editHtml);
    const ta = body.querySelector('.inline-edit-textarea');
    if (ta) { ta.focus(); ta.style.height = ta.scrollHeight + 'px'; }
}

function saveElementAnswerInline(name) {
    if (!caseItem) return;
    const ta = document.querySelector('.inline-edit-area .inline-edit-textarea');
    if (!ta) return;
    const val = ta.value.trim();
    caseElementsAnswers[name] = val;
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    if (val) {
        caseElementsSelection.add(name);
        saveElementSelection(caseItem.id, caseElementsSelection);
    }
    renderElementsList();
    showNotification('答案已保存', 'success');
}

// 重新生成要件答案：基于当前要件重新调用 AI 生成，覆盖原答案（追问历史保留）
function regenerateElementAnswer(name) {
    if (!caseItem) return;
    const all = [
        ...(caseElementsCache.standard || []).map(p => ({ ...p, source: 'standard' })),
        ...(caseElementsCache.mine || []).map(p => ({ ...p, source: 'mine' })),
        ...(caseElementsCache.case || []).map(p => ({ ...p, source: 'case' }))
    ];
    const preset = all.find(p => p.name === name);
    if (!preset) {
        showNotification('未找到该要件', 'warning');
        return;
    }
    const answer = generateMockElementAnswer(preset, caseItem);
    caseElementsAnswers[name] = answer;
    caseElementsSelection.add(name);
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    saveElementSelection(caseItem.id, caseElementsSelection);
    renderElementsList();
    showNotification('答案已重新生成', 'success');
}

// v1.48 链 G: 内容优化（原追问改名+轮次限制+展示方式调整）
function contentOptimizeElement(name) {
    if (!caseItem) return;

    // 轮次限制：最多 3 轮
    const optimizeCount = (caseElementsFollowUps[name] || []).length;
    if (optimizeCount >= 3) {
        showNotification('已达到最大优化轮次（3 轮）', 'warning');
        return;
    }

    const areaId = `elementFollowUpArea_${name.replace(/\s/g, '_')}`;
    const existing = document.getElementById(areaId);
    if (existing) {
        existing.remove();
        return;
    }
    // 定位当前要件答案区
    const items = document.querySelectorAll('.case-elements-item');
    let targetAnswer = null;
    items.forEach(el => {
        const titleEl = el.querySelector('.case-elements-item-title');
        if (titleEl && titleEl.textContent.includes(name)) {
            targetAnswer = el.querySelector('.case-elements-item-answer');
        }
    });
    if (!targetAnswer) return;
    const followupList = targetAnswer.querySelector('.case-elements-followup-list');
    const wrap = document.createElement('div');
    wrap.className = 'case-elements-followup-area';
    wrap.id = areaId;
    wrap.innerHTML = `
        <div class="case-elements-followup-input-row">
            <input type="text" placeholder="输入优化要求，按回车发送" class="case-elements-followup-text">
            <button type="button" class="case-elements-item-edit-btn primary" onclick="submitElementOptimize('${escapeJsString(name)}')"><i class="fas fa-paper-plane"></i> 发送</button>
        </div>
    `;
    followupList.insertAdjacentElement('afterend', wrap);
    const input = wrap.querySelector('.case-elements-followup-text');
    if (input) {
        input.focus();
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); submitElementOptimize(name); }
        });
    }
}

// v1.48 链 G: 提交内容优化，模拟 AI 回答并持久化到 caseElementsFollowUps
function submitElementOptimize(name) {
    if (!caseItem) return;
    const areaId = `elementFollowUpArea_${name.replace(/\s/g, '_')}`;
    const area = document.getElementById(areaId);
    const input = area ? area.querySelector('.case-elements-followup-text') : null;
    if (!input || !input.value.trim()) return;

    // 轮次限制校验
    const optimizeCount = (caseElementsFollowUps[name] || []).length;
    if (optimizeCount >= 3) {
        showNotification('已达到最大优化轮次（3 轮）', 'warning');
        return;
    }

    const q = input.value.trim();
    if (!caseElementsFollowUps[name]) caseElementsFollowUps[name] = [];
    // 原型 mock：基于要件名返回模拟回答
    const mockAnswers = [
        `根据案件材料进一步分析，「${name}」的答案已得到补充印证。`,
        `补充说明：该要件涉及的法律依据可在文书中引用具体条款增强说服力。`,
        `经进一步检索，建议结合相关证据链对「${name}」的结论予以强化。`
    ];
    const a = mockAnswers[caseElementsFollowUps[name].length % mockAnswers.length];
    // v1.63: push 时快照该轮优化前的答案（beforeAnswer），供优化记录展示与「优化前原始内容」回填
    const before = caseElementsAnswers[name] || '';
    caseElementsFollowUps[name].push({ q, a, beforeAnswer: before });

    // v1.65: 原型 mock 不改写正式答案（优化痕迹不写入内容，与分步生成一致）
    // 真实系统接入后：此处将答案替换为流程返回的改写后全文；mock 回答 a 仅留存于优化记录
    // v1.63: 该轮优化应用后快照完整答案（appliedAnswer），供历史回填恢复该轮结束时状态
    caseElementsFollowUps[name][caseElementsFollowUps[name].length - 1].appliedAnswer = caseElementsAnswers[name];
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    saveElementFollowUps(caseItem.id, caseElementsFollowUps);
    renderElementsList();

    // 若未达 3 轮上限，重新展开优化输入框
    if (caseElementsFollowUps[name].length < 3) {
        setTimeout(() => contentOptimizeElement(name), 0);
    }
}

// v1.48 链 G: 回填要件优化历史答案到正式答案文本框
function backfillElementOptimization(name, followUpIdx) {
    if (!caseItem) return;
    const followUps = caseElementsFollowUps[name] || [];
    if (followUpIdx >= followUps.length) return;
    // v1.63: 回填=恢复该轮结束时的完整答案快照（与分步生成 v1.61 逻辑一致）；无快照旧数据兜底用 f.a
    const fu = followUps[followUpIdx];
    caseElementsAnswers[name] = (fu.appliedAnswer != null) ? fu.appliedAnswer : fu.a;
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    renderElementsList();
    showNotification('已回填第 ' + (followUpIdx + 1) + ' 轮优化答案', 'success');
}

// v1.63: 回填要件优化前的原始答案（首轮优化前快照，取自 followUps[0].beforeAnswer）
function restoreElementOriginal(name) {
    if (!caseItem) return;
    const followUps = caseElementsFollowUps[name] || [];
    if (!followUps.length || followUps[0].beforeAnswer == null) return;
    caseElementsAnswers[name] = followUps[0].beforeAnswer;
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    renderElementsList();
    showNotification('已恢复优化前的原始内容', 'success');
}

// v1.48 链 G: 删除要件优化历史记录
function deleteElementOptimization(name, followUpIdx) {
    if (!caseItem) return;
    const followUps = caseElementsFollowUps[name] || [];
    if (followUpIdx >= followUps.length) return;
    followUps.splice(followUpIdx, 1);
    saveElementFollowUps(caseItem.id, caseElementsFollowUps);
    renderElementsList();
    showNotification('已删除第 ' + (followUpIdx + 1) + ' 轮优化记录', 'info');
}

function sourceLabel(source) {
    if (source === 'standard') return '标准';
    if (source === 'mine') return '我的';
    return '个案';
}

function toggleDrawerElementSelection(name, checked) {
    if (checked) caseElementsSelection.add(name);
    else caseElementsSelection.delete(name);
    if (caseItem) saveElementSelection(caseItem.id, caseElementsSelection);
    // V1.2: 勾选变化实时刷新确认生成按钮的 N 计数
    if (drawerGenerateMode) updateDrawerGenerateBtn();
}

// ---- 要件问答弹窗 ----
function openElementQaModal(source, idx) {
    const list = caseElementsCache[source] || [];
    const p = list[idx];
    if (!p) return;
    currentQaElement = { ...p, source, idx };
    document.getElementById('elementQaTitle').textContent = p.name;
    document.getElementById('elementQaSourceRow').innerHTML = `<span class="source-tag ${source}">${sourceLabel(source)}要件</span>`;
    document.getElementById('elementQaQuestion').textContent = p.question || '（无问题描述）';
    document.getElementById('elementQaAnswer').value = caseElementsAnswers[p.name] || '';
    document.getElementById('elementQaOverlay').classList.add('show');
    document.getElementById('elementQaModal').classList.add('show');
    setTimeout(() => {
        const ta = document.getElementById('elementQaAnswer');
        if (ta) ta.focus();
    }, 100);
}

function closeElementQaModal() {
    document.getElementById('elementQaOverlay').classList.remove('show');
    document.getElementById('elementQaModal').classList.remove('show');
    currentQaElement = null;
}

function saveElementAnswerFromModal() {
    if (!currentQaElement || !caseItem) {
        closeElementQaModal();
        return;
    }
    const answer = document.getElementById('elementQaAnswer').value || '';
    caseElementsAnswers[currentQaElement.name] = answer;
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    // 已填写答案的要件自动勾选
    if (answer.trim()) {
        caseElementsSelection.add(currentQaElement.name);
        saveElementSelection(caseItem.id, caseElementsSelection);
    }
    showNotification('要件答案已保存', 'success');
    closeElementQaModal();
    renderElementsList();
}

// ---- 新增个案要件 ----
function toggleCaseElementAddForm(show) {
    const form = document.getElementById('caseElementsAddForm');
    if (!form) return;
    if (show) {
        form.classList.add('show');
        document.getElementById('newCaseElementName').value = '';
        document.getElementById('newCaseElementQuestion').value = '';
        setTimeout(() => {
            const i = document.getElementById('newCaseElementName');
            if (i) i.focus();
        }, 100);
    } else {
        form.classList.remove('show');
    }
}

function addCaseElementConfirm() {
    if (!caseItem) return;
    const name = (document.getElementById('newCaseElementName').value || '').trim();
    const question = (document.getElementById('newCaseElementQuestion').value || '').trim();
    if (!name) { showNotification('请填写要件名称', 'warning'); return; }
    if (!question) { showNotification('请填写要件问题', 'warning'); return; }

    const arr = getCaseCustomElements(caseItem.id);
    // 重名检查
    if (arr.some(p => p.name === name)) {
        showNotification('已存在同名个案要件，请使用其他名称', 'warning');
        return;
    }
    arr.push({ name, question, enabled: true, createdAt: Date.now() });
    setCaseCustomElements(caseItem.id, arr);
    toggleCaseElementAddForm(false);
    loadCaseElementsAll();
    renderElementsList();
    refreshCaseElementsEntryCount();
    showNotification('个案要件已添加', 'success');
}

function deleteCaseElement(name) {
    if (!caseItem) return;
    if (!confirm(`确定删除个案要件"${name}"吗？相关答案也会一并清除。`)) return;
    let arr = getCaseCustomElements(caseItem.id);
    arr = arr.filter(p => p.name !== name);
    setCaseCustomElements(caseItem.id, arr);
    // 同步清除答案与勾选
    delete caseElementsAnswers[name];
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    caseElementsSelection.delete(name);
    saveElementSelection(caseItem.id, caseElementsSelection);
    delete caseElementsFollowUps[name];
    saveElementFollowUps(caseItem.id, caseElementsFollowUps);
    loadCaseElementsAll();
    renderElementsList();
    refreshCaseElementsEntryCount();
    showNotification('个案要件已删除', 'success');
}

// v2.27: 一键生成（原名"AI总结"，V1.1.9 改名去技术术语）—— 对全部要件批量生成答案，无需勾选，用户可直接在列表中修改
// 复用 generateMockElementAnswer（与"生成文书弹框中引入要件"保持一致逻辑）
// v2.31 (V1.2.1): 取消整体加载遮罩，改为逐条错峰完成——每完成一条就地刷新该卡片并立即放开该条操作，
// 批量运行期间已答要件的【编辑/重新生成/内容优化】全程可操作，单条操作与批量任务并行不互斥
let aiBatchGenerating = false;          // 批量任务运行中
let aiBatchTimers = [];                 // 批量任务计时器集合（抽屉关闭时统一清理）
let aiBatchDone = 0;                    // 已完成条数（含运行中被移除而跳过的）
let aiBatchWritten = 0;                 // 实际写入答案的条数（排除运行中被移除的）
let elementGeneratingNames = new Set(); // 正在生成中的要件名（批量或单条），用于渲染单条"生成中"指示
let elementSingleTimers = new Map();    // 单条生成计时器 { name: timerId }
function aiSummarizeElements() {
    if (!caseItem) {
        showNotification('请先选择案件', 'warning');
        return;
    }
    if (aiBatchGenerating) return; // 防重入
    const all = [
        ...(caseElementsCache.standard || []).map(p => ({ ...p, source: 'standard' })),
        ...(caseElementsCache.mine || []).map(p => ({ ...p, source: 'mine' })),
        ...(caseElementsCache.case || []).map(p => ({ ...p, source: 'case' }))
    ];
    if (all.length === 0) {
        // v2.29: 无可用要件时按钮应已被置灰；此处为防御性兜底，避免绕过 UI 调用
        showNotification('暂无要件可生成，请先新增或维护要件', 'warning');
        return;
    }
    // v2.31: 禁用底部按钮与确认生成按钮（防半成品确认），恢复默认要件入口由 renderElementsList 联动禁用
    aiBatchGenerating = true;
    aiBatchDone = 0;
    aiBatchWritten = 0;
    const aiBtn = document.getElementById('aiSummarizeBtn');
    const addBtn = document.getElementById('addCaseElementBtn');
    if (aiBtn) aiBtn.disabled = true;
    if (addBtn) addBtn.disabled = true;
    all.forEach(p => elementGeneratingNames.add(p.name));
    renderElementsList(); // 渲染各要件"生成中"指示
    if (drawerGenerateMode) updateDrawerGenerateBtn();
    // 原型演示加速：逐条错峰完成（500ms 后首条，之后每 450ms 完成一条；实际约 1 分钟并行）
    all.forEach((p, i) => {
        const t = setTimeout(() => {
            aiBatchDone++;
            // 批量运行中被移除的要件跳过生成（不写入答案）
            const stillExists = [
                ...(caseElementsCache.standard || []),
                ...(caseElementsCache.mine || []),
                ...(caseElementsCache.case || [])
            ].some(q => q.name === p.name);
            if (stillExists) {
                caseElementsAnswers[p.name] = generateMockElementAnswer(p, caseItem);
                caseElementsSelection.add(p.name);  // 自动勾选已生成答案的要件
                aiBatchWritten++;
                saveElementAnswers(caseItem.id, caseElementsAnswers);
                saveElementSelection(caseItem.id, caseElementsSelection);
            }
            elementGeneratingNames.delete(p.name);
            // 就地刷新该条卡片（不整体重渲染，避免打断其他条目正在进行的内联编辑）
            refreshElementItemDom(p.name);
            if (drawerGenerateMode) updateDrawerGenerateBtn();
            if (aiBatchDone >= all.length) finishAiBatchSummarize();
        }, 500 + i * 450);
        aiBatchTimers.push(t);
    });
}

// v2.31 (V1.2.1): 批量任务全部完成——恢复底部按钮并汇总提示
function finishAiBatchSummarize() {
    aiBatchGenerating = false;
    aiBatchTimers = [];
    const aiBtn = document.getElementById('aiSummarizeBtn');
    const addBtn = document.getElementById('addCaseElementBtn');
    if (aiBtn) aiBtn.disabled = false;
    if (addBtn) addBtn.disabled = false;
    // 运行中可能有要件被移除，按当前缓存数量刷新按钮可用性
    const total = (caseElementsCache.standard?.length || 0) + (caseElementsCache.mine?.length || 0) + (caseElementsCache.case?.length || 0);
    updateAiSummarizeBtnState(total);
    if (drawerGenerateMode) updateDrawerGenerateBtn();
    showNotification(`已为 ${aiBatchWritten} 项要件生成答案，可直接在列表中修改`, 'success');
}

// v2.31 (V1.2.1): 就地刷新单条要件卡片（标题+答案区），不整体重渲染、不打断其他条目的内联编辑
function refreshElementItemDom(name) {
    const sources = [
        { list: caseElementsCache.standard || [], source: 'standard' },
        { list: caseElementsCache.mine || [], source: 'mine' },
        { list: caseElementsCache.case || [], source: 'case' }
    ];
    let target = null;
    sources.forEach(s => {
        if (target) return;
        const p = s.list.find(q => q && q.name === name);
        if (p) target = { p: { ...p, source: s.source }, source: s.source };
    });
    if (!target) return; // 该要件已被移除，无需刷新
    // 标题 DOM 文本 = 要件名 + 已答圆点(无文本) + 来源标签文案；模板缩进/换行会混入空白，统一归一化后精确匹配
    const normalize = s => (s || '').replace(/\s+/g, '');
    const expectedTitle = normalize(`${name}${sourceLabel(target.source)}`);
    let el = null;
    document.querySelectorAll('.case-elements-item').forEach(node => {
        const titleEl = node.querySelector('.case-elements-item-title');
        if (titleEl && normalize(titleEl.textContent) === expectedTitle) el = node;
    });
    if (!el) return;
    const cb = el.querySelector('input[type="checkbox"]');
    if (cb) cb.checked = caseElementsSelection.has(name);
    const bodyEl = el.querySelector('.case-elements-item-body');
    if (bodyEl) bodyEl.innerHTML = buildElementItemBodyHtml(target.p, target.source);
}

// v2.31 (V1.2.1): 未答要件单条生成答案（对齐实际系统「生成答案」入口）
function generateSingleElementAnswer(name) {
    if (!caseItem) return;
    if (elementGeneratingNames.has(name)) return; // 该条已在生成中
    const all = [
        ...(caseElementsCache.standard || []).map(p => ({ ...p, source: 'standard' })),
        ...(caseElementsCache.mine || []).map(p => ({ ...p, source: 'mine' })),
        ...(caseElementsCache.case || []).map(p => ({ ...p, source: 'case' }))
    ];
    const preset = all.find(p => p.name === name);
    if (!preset) {
        showNotification('未找到该要件', 'warning');
        return;
    }
    elementGeneratingNames.add(name);
    refreshElementItemDom(name); // 就地切换为"生成中"指示（不整体重渲染）
    const t = setTimeout(() => {
        elementSingleTimers.delete(name);
        // 生成期间被移除的要件跳过写入
        const stillExists = all.some(p => p.name === name) && [
            ...(caseElementsCache.standard || []),
            ...(caseElementsCache.mine || []),
            ...(caseElementsCache.case || [])
        ].some(q => q.name === name);
        if (stillExists) {
            caseElementsAnswers[name] = generateMockElementAnswer(preset, caseItem);
            caseElementsSelection.add(name);
            saveElementAnswers(caseItem.id, caseElementsAnswers);
            saveElementSelection(caseItem.id, caseElementsSelection);
        }
        elementGeneratingNames.delete(name);
        refreshElementItemDom(name);
        if (drawerGenerateMode) updateDrawerGenerateBtn();
        if (stillExists) showNotification('答案已生成，可直接修改', 'success');
    }, 900);
    elementSingleTimers.set(name, t);
}

// v2.31 (V1.2.1): 标准/我的要件从本案移除——仅当前案件生效，不影响后台案由模板与个人要件预设
// 移除 = 个案内"不引用"（非物理删除），可通过「恢复默认要件」一键还原；答案/优化记录/勾选联动清理
function removeElementFromCase(name) {
    if (!caseItem) return;
    const removed = getRemovedElementNames(caseItem.id);
    if (!removed.includes(name)) removed.push(name);
    setRemovedElementNames(caseItem.id, removed);
    // 联动清理答案、优化记录、勾选状态
    delete caseElementsAnswers[name];
    saveElementAnswers(caseItem.id, caseElementsAnswers);
    delete caseElementsFollowUps[name];
    saveElementFollowUps(caseItem.id, caseElementsFollowUps);
    caseElementsSelection.delete(name);
    saveElementSelection(caseItem.id, caseElementsSelection);
    // 若该条正在生成（批量或单条），计时器回调会检测到已移除并跳过写入
    loadCaseElementsAll();
    renderElementsList();
    refreshCaseElementsEntryCount();
    if (drawerGenerateMode) updateDrawerGenerateBtn();
    showNotification(`已从本案移除"${name}"要件，不影响案由模板`, 'success');
}

// v2.31 (V1.2.1): 恢复默认要件——一次性恢复本案全部已移除的标准/我的要件（清空移除记录并重载模板）
function restoreDefaultElements() {
    if (!caseItem) return;
    if (aiBatchGenerating) {
        showNotification('生成中，请稍候', 'warning');
        return;
    }
    const removed = getRemovedElementNames(caseItem.id);
    if (removed.length === 0) return;
    setRemovedElementNames(caseItem.id, []);
    loadCaseElementsAll();
    renderElementsList();
    refreshCaseElementsEntryCount();
    if (drawerGenerateMode) updateDrawerGenerateBtn();
    showNotification(`已恢复 ${removed.length} 项默认要件`, 'success');
}

// v1.51 → v2.31 (V1.2.1): 抽屉关闭时清理批量/单条生成运行状态（含全部未完成计时器），已完成答案保留
function resetAiSummarizeLoading() {
    if (aiBatchGenerating) {
        aiBatchTimers.forEach(t => { if (t) clearTimeout(t); });
        aiBatchTimers = [];
        aiBatchGenerating = false;
    }
    elementSingleTimers.forEach(t => clearTimeout(t));
    elementSingleTimers.clear();
    elementGeneratingNames.clear();
    const aiBtn = document.getElementById('aiSummarizeBtn');
    const addBtn = document.getElementById('addCaseElementBtn');
    if (aiBtn) aiBtn.disabled = false;
    if (addBtn) addBtn.disabled = false;
}

// ---- 字符串转义辅助 ----
function escapeHtmlForElements(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
function escapeJsString(str) {
    if (str == null) return '';
    return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// 收集当前抽屉中已勾选且已填写答案的要件，供 generateByMaterial 作为 elementAnswers 入参
function collectDrawerElementAnswers() {
    if (!caseItem) return [];
    loadCaseElementsAll();
    const result = [];
    const all = [
        ...(caseElementsCache.standard || []).map(p => ({ ...p, source: 'standard' })),
        ...(caseElementsCache.mine || []).map(p => ({ ...p, source: 'mine' })),
        ...(caseElementsCache.case || []).map(p => ({ ...p, source: 'case' }))
    ];
    all.forEach(p => {
        if (caseElementsSelection.has(p.name)) {
            const answer = (caseElementsAnswers[p.name] || '').trim();
            if (answer) {
                result.push({
                    name: p.name,
                    question: p.question || '',
                    answer: answer,
                    source: p.source
                });
            }
        }
    });
    return result;
}

// =====================================================================================
// V1.3.18 A24: AI问答（右侧抽屉视图，由 V1.2.23「中间栏第三个视图」迁出）
// 定位：案件详情页内、基于本案材料的知识检索问答。入口位于材料树顶部、搜索框上方，
//       点击滑出右侧抽屉（与本案要件/本案法条抽屉同体系，三抽屉同一时刻只开一个）。
//       不要求先生成文书；与「文书精修」链路完全独立（并存，互不影响）。
// 数据：对话仅存内存（aiChatMessages），刷新页面重置；切换案件自动清空。
// =====================================================================================

let aiChatMessages = [];                     // [{ role:'user'|'ai', content, toolNodes?, sources?, savedToElements? }]
let aiChatGenerating = false;                // 回答生成中（防并发提问）
let aiChatTimer = null;                      // mock 生成计时器
let aiChatCaseId = null;                     // 用于检测案件切换后重置对话
let aiChatDrawerOpen = false;                // AI问答视图激活状态（V1.3.18 A24 抽屉 → v1.93 中栏问答视图，变量名沿用）
// v1.87: 多会话与常用问题（新增两个 localStorage 键，存量数据零迁移）
const AIQ_SESSIONS_KEY = 'caseAssistant_aiChatSessions'; // { [caseId]: [{id,title,createdAt,updatedAt,messages}] }
const AIQ_FAQS_KEY = 'caseAssistant_aiChatFaqs';         // 全局常用问题字符串数组
let aiChatSessions = [];                     // 当前案件的全部会话
let aiChatCurrentId = '';                    // 当前会话 id
// V1.2.25: 检索范围固定为「仅本案材料」，原 aiChatScope 的知识库维度已移除
// v1.100: 输入框第二个图标纠正为【选择知识库】；选项仅原型内置，选择只存内存、刷新重置、零迁移
const AIQ_KB_OPTIONS = [
    { id: 'kb_civil', name: '民法典知识库', group: '法律法规库' },
    { id: 'kb_criminal', name: '刑法知识库', group: '法律法规库' },
    { id: 'kb_admin', name: '行政法知识库', group: '法律法规库' },
    { id: 'kb_case', name: '类案裁判文书库', group: '类案与本院库' },
    { id: 'kb_rule', name: '本院裁判规则库', group: '类案与本院库' },
    { id: 'kb_guide', name: '办案指引库', group: '类案与本院库' }
];
let aiChatSelectedKbIds = [];
let aiChatPendingSaveIdx = null;             // v1.101: 存笔记确认框待落库的回答索引（取消则不落库）
// v1.3 / V1.2.37: 空态预设引导提示语（前端常量，不落盘；与 caseAssistant_aiChatFaqs 完全分离）
const AIQ_PROMPT_GUIDES = [
    {
        key: 'review', name: '阅卷', desc: '速览·提取', icon: 'fa-book-open',
        prompts: [
            '梳理本案当事人及法律关系，生成案件概览',
            '提取起诉状与答辩状中的核心事实主张和时间线',
            '汇总证据清单，标明每份证据的证明目的与争议点'
        ]
    },
    {
        key: 'analysis', name: '研判', desc: '分析·推演', icon: 'fa-balance-scale',
        prompts: [
            '归纳本案争议焦点，逐一列出双方主要论点',
            '结合本案事实与法条，分析可能的裁判思路与风险点',
            '检索与本案案情相近的参考案例，提炼裁判规则'
        ]
    },
    {
        key: 'hearing', name: '庭审', desc: '提纲·询问', icon: 'fa-gavel',
        prompts: [
            '根据争议焦点生成庭审发问提纲，标注发问目的',
            '针对双方证据的薄弱点，列出需当庭核实的问题',
            '整理需重点查明的案件事实与举证责任分配'
        ]
    },
    {
        key: 'document', name: '文书', desc: '仿写·精修', icon: 'fa-pen-fancy',
        prompts: [
            '基于本案材料起草裁判文书的事实认定部分',
            '检查法条引用是否准确、与本案事实是否对应',
            '将这段论证改写得更严谨简洁，并说明理由'
        ]
    }
];
let aiChatPromptGuideKey = 'review';         // 仅内存态，刷新/重进问答视图回「阅卷」

function getAiChatCaseId() {
    return (typeof caseItem !== 'undefined' && caseItem && caseItem.id) ? caseItem.id : '__none__';
}
function loadAiChatSessionsAll() {
    try { return JSON.parse(localStorage.getItem(AIQ_SESSIONS_KEY) || '{}') || {}; }
    catch (e) { return {}; }
}
function saveAiChatSessionsAll(all) {
    try { localStorage.setItem(AIQ_SESSIONS_KEY, JSON.stringify(all)); } catch (e) { /* 存储不可用则仅内存生效 */ }
}
// 载入当前案件会话；无会话时自动建一条空会话（不额外写盘，等首次交互再持久化）
function loadCaseAiChatSessions() {
    const cid = getAiChatCaseId();
    const all = loadAiChatSessionsAll();
    const list = Array.isArray(all[cid]) ? all[cid] : [];
    all[cid] = list;
    aiChatSessions = list;
    if (aiChatSessions.length) {
        // v1.87: 刷新后优先恢复最近有内容的会话，不选最新建的空会话
        const withMsgs = aiChatSessions.filter(s => (s.messages || []).length > 0);
        const cur = aiChatSessions.find(s => s.id === aiChatCurrentId)
            || (withMsgs.length
                ? withMsgs.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0]
                : aiChatSessions[0]);
        aiChatCurrentId = cur.id;
        aiChatMessages = Array.isArray(cur.messages) ? cur.messages : (cur.messages = []);
    } else {
        aiChatCurrentId = '';
        aiChatMessages = [];
    }
    return list;
}
// 会话变化后持久化（aiChatMessages 是当前会话 messages 的引用）
function persistAiChatSessions() {
    const all = loadAiChatSessionsAll();
    const cur = aiChatSessions.find(s => s.id === aiChatCurrentId);
    if (cur) { cur.messages = aiChatMessages; cur.updatedAt = Date.now(); }
    all[getAiChatCaseId()] = aiChatSessions;
    saveAiChatSessionsAll(all);
}
function loadAiChatFaqs() {
    try {
        const v = JSON.parse(localStorage.getItem(AIQ_FAQS_KEY) || 'null');
        return Array.isArray(v) ? v : AIQ_SUGGESTIONS.slice();
    } catch (e) { return AIQ_SUGGESTIONS.slice(); }
}
function saveAiChatFaqs(arr) {
    try { localStorage.setItem(AIQ_FAQS_KEY, JSON.stringify(arr)); } catch (e) { /* 存储不可用则仅内存生效 */ }
}

// 推荐问题（演示用）
const AIQ_SUGGESTIONS = [
    '本案的争议焦点是什么',
    '原被告双方的主要证据有哪些',
    '本案适用的法律条文是什么'
];

// mock 回答模板：按问题关键词匹配
const AIQ_ANSWER_TEMPLATES = [
    {
        keys: ['争议焦点', '焦点'],
        toolName: '事实检索',
        toolDetail: '按当事人诉辩主张与已查明事实比对，定位分歧点',
        text: '根据本案材料，争议焦点主要集中为以下几点：\n\n1. 双方之间法律关系的性质及效力认定；\n2. 责任承担方式与责任比例的划分；\n3. 损失范围与具体金额的确定依据。\n\n建议结合庭审调查中双方对上述焦点的举证情况，进一步固定无争议事实。'
    },
    {
        keys: ['证据', '举证', '材料'],
        toolName: '材料检索',
        toolDetail: '检索本案已解析材料，提取与证据相关的段落',
        text: '已检索本案材料，双方提交的主要证据如下：\n\n【原告方】起诉状、证据清单、书证与支付凭证等；\n【被告方】答辩状、质证意见及相关反驳证据。\n\n从材料看，双方对基础事实的陈述基本一致，分歧主要在于责任划分与损失计算口径。'
    },
    {
        keys: ['法条', '法律', '依据', '适用'],
        toolName: '事实检索',
        toolDetail: '按案由匹配可能适用的实体法与程序法条款',
        text: '结合本案案由，可能适用的法律依据包括：\n\n1. 《中华人民共和国民法典》相关合同 / 侵权条款；\n2. 《中华人民共和国民事诉讼法》关于举证责任的规定。\n\n具体条款的最终适用，建议再结合当事人诉请与查明事实校对确认。'
    }
];

// 兜底回答
const AIQ_ANSWER_FALLBACK = {
    toolName: '材料检索',
    toolDetail: '检索本案材料并生成回答',
    text: '已检索本案材料并生成回答。\n\n当前为原型演示内容，接入真实检索能力后，此处将展示基于本案材料的具体分析与结论。'
};

// ---- 问答视图开关（V1.3.18 A24 抽屉 → v1.93 中栏问答视图；状态变量名沿用 aiChatDrawerOpen） ----
function toggleAiChatDrawer() {
    if (aiChatDrawerOpen) closeAiChatDrawer();
    else openAiChatDrawer();
}

function openAiChatDrawer() {
    closePolishPanel(); // v1.107: 问答与精修面板互斥
    refreshAiAssistantButton();
    // v1.87: 按案件加载历史会话（不再清空；切案件只切到该案件的会话列表）
    const cid = getAiChatCaseId();
    if (aiChatCaseId !== cid) {
        aiChatCaseId = cid;
        aiChatCurrentId = '';
        aiChatGenerating = false;
        if (aiChatTimer) { clearTimeout(aiChatTimer); aiChatTimer = null; }
        loadCaseAiChatSessions();
    } else if (!aiChatCurrentId) {
        loadCaseAiChatSessions();
    }
    // v1.98: 每次进入问答视图默认新建一条空对话（历史会话保留在【历史对话】浮框中可切换）
    aiChatPromptGuideKey = 'review'; // v1.3: 空态引导语回到默认「阅卷」
    ensureFreshAiChatSession();
    // 三抽屉互斥：同一时刻只打开一个（要件抽屉生成模式下不被打断，口径与法条抽屉一致）
    if (caseElementsDrawerOpen && !drawerGenerateMode) closeElementsDrawer();
    if (caseLawsDrawerOpen) closeLawsDrawer();
    // 隐藏自动切换提示条（与分步视图保持一致）
    const autoAlert = document.getElementById('autoSwitchAlert');
    if (autoAlert) autoAlert.classList.remove('show');
    renderAiChat();
    // v1.93: 中栏原地切换——给 detailBody 加 aiq-mode，隐藏生成区、显示问答视图
    const body = document.getElementById('detailBody');
    if (body) body.classList.add('aiq-mode');
    // v1.96: 每次进入问答视图历史会话浮框回到默认关闭态（视图仅隐藏显示、不重建 DOM，需显式重置）
    resetAiChatSessionBar();
    // 兼容旧抽屉 DOM（若还在，避免重复显示）
    const overlay = document.getElementById('aiChatOverlay');
    const drawer = document.getElementById('aiChatDrawer');
    if (overlay) overlay.classList.remove('show');
    if (drawer) drawer.classList.remove('show');
    aiChatDrawerOpen = true;
    setTimeout(function () {
        const input = document.getElementById('aiqInput');
        if (input && aiChatDrawerOpen) input.focus();
    }, 120);
}

function closeAiChatDrawer() {
    // v1.93: 移除中栏问答视图激活态，回到生成视图
    const body = document.getElementById('detailBody');
    if (body) body.classList.remove('aiq-mode');
    // v1.96: 离开问答视图时同步关闭历史会话浮框
    resetAiChatSessionBar();
    const overlay = document.getElementById('aiChatOverlay');
    const drawer = document.getElementById('aiChatDrawer');
    if (overlay) overlay.classList.remove('show');
    if (drawer) drawer.classList.remove('show');
    aiChatDrawerOpen = false;
    refreshAiAssistantButton();
}

// ---- v1.87: 会话栏（新建 / 切换 / 渲染） ----
// v1.98: 进入问答视图默认新建空对话；若当前已是空会话则直接复用，避免反复进入留下多条空会话
function ensureFreshAiChatSession() {
    const cur = aiChatSessions.find(s => s.id === aiChatCurrentId);
    if (cur && (!cur.messages || cur.messages.length === 0)) return;
    createAiChatSession({ silent: true });
}

function createAiChatSession(options = {}) {
    if (aiChatGenerating && !options.force) {
        showNotification('AI 正在回答，请稍后再新建对话', 'warning');
        return;
    }
    if (aiChatTimer) { clearTimeout(aiChatTimer); aiChatTimer = null; }
    persistAiChatSessions();
    // 当前会话为空时不留下多余空会话（v1.98: 仅剩一条空会话也清理，避免默认新对话堆积）
    const cur = aiChatSessions.find(s => s.id === aiChatCurrentId);
    if (cur && (!cur.messages || cur.messages.length === 0) && aiChatSessions.length > 0) {
        aiChatSessions = aiChatSessions.filter(s => s.id !== aiChatCurrentId);
    }
    const sess = {
        id: 'aiq_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        title: '新对话', createdAt: Date.now(), updatedAt: Date.now(), messages: []
    };
    aiChatSessions.unshift(sess);
    aiChatCurrentId = sess.id;
    aiChatMessages = sess.messages;
    aiChatPromptGuideKey = 'review'; // v1.3: 新建对话回到默认「阅卷」场景
    persistAiChatSessions();
    renderAiChatSessions();
    renderAiChat();
    // v1.97: 新建成功后自动收起历史会话浮框（无需再点【收起对话】）
    resetAiChatSessionBar();
    if (!options.silent) showNotification('已新建对话', 'success');
}

function switchAiChatSession(id) {
    // v1.97: 点浮框里已选中的当前会话也视为一次选择，直接收起浮框
    if (id === aiChatCurrentId) { resetAiChatSessionBar(); return; }
    if (aiChatGenerating) {
        showNotification('AI 正在回答，请稍后再切换对话', 'warning');
        return;
    }
    const sess = aiChatSessions.find(s => s.id === id);
    if (!sess) return;
    persistAiChatSessions();
    aiChatCurrentId = id;
    aiChatMessages = Array.isArray(sess.messages) ? sess.messages : (sess.messages = []);
    renderAiChatSessions();
    renderAiChat();
    // v1.97: 切换成功后自动收起历史会话浮框
    resetAiChatSessionBar();
}

function formatAiChatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts), now = new Date();
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return d.toDateString() === now.toDateString() ? '今天 ' + hm : (d.getMonth() + 1) + '/' + d.getDate();
}

function renderAiChatSessions() {
    const list = document.getElementById('aiqSessionList');
    if (!list) return;
    if (!aiChatSessions.length) {
        list.innerHTML = '<div class="aiq-session-empty">暂无历史对话</div>';
        return;
    }
    list.innerHTML = aiChatSessions.map(s => `
        <div class="aiq-session-item${s.id === aiChatCurrentId ? ' active' : ''}" data-id="${s.id}" onclick="switchAiChatSession('${s.id}')" title="${escapeHtmlForElements(s.title || '新对话')}">
            <div class="aiq-session-item-title">${escapeHtmlForElements(s.title || '新对话')}</div>
            <div class="aiq-session-item-time">${formatAiChatTime(s.updatedAt || s.createdAt)}</div>
        </div>`).join('');
}

// ---- v1.87: 常用问题（chips + 管理弹窗） ----
function renderAiChatFaqBar() {
    const bar = document.getElementById('aiqFaqBar');
    if (!bar) return;
    // v1.99: 左侧固定「常用问题」标签，chips 与右侧管理入口同处一行
    bar.innerHTML = '<span class="aiq-faq-label">常用问题</span>' + loadAiChatFaqs().map(q => `
        <button type="button" class="aiq-faq-chip" onclick="askAiChat('${escapeJsString(q)}')" title="${escapeHtmlForElements(q)}">${escapeHtmlForElements(q)}</button>`).join('');
}

function openAiChatFaqModal() {
    renderAiChatFaqManageList();
    document.getElementById('aiqFaqOverlay').classList.add('show');
    document.getElementById('aiqFaqModal').classList.add('show');
    setTimeout(function () { const i = document.getElementById('aiqFaqInput'); if (i) i.focus(); }, 100);
}
function closeAiChatFaqModal() {
    document.getElementById('aiqFaqOverlay').classList.remove('show');
    document.getElementById('aiqFaqModal').classList.remove('show');
}
function renderAiChatFaqManageList() {
    const el = document.getElementById('aiqFaqManageList');
    if (!el) return;
    const faqs = loadAiChatFaqs();
    el.innerHTML = faqs.length
        ? faqs.map((q, i) => `
            <div class="aiq-faq-manage-item">
                <span>${escapeHtmlForElements(q)}</span>
                <button type="button" onclick="removeAiChatFaq(${i})" title="删除"><i class="fas fa-trash-alt"></i></button>
            </div>`).join('')
        : '<div class="aiq-session-empty">暂无常用问题，请在上方添加</div>';
}
function addAiChatFaq() {
    const input = document.getElementById('aiqFaqInput');
    if (!input) return;
    const q = input.value.trim();
    if (!q) { showNotification('请输入常用问题', 'warning'); return; }
    const faqs = loadAiChatFaqs();
    if (faqs.indexOf(q) >= 0) { showNotification('该问题已存在', 'warning'); return; }
    faqs.push(q);
    saveAiChatFaqs(faqs);
    input.value = '';
    renderAiChatFaqManageList();
    renderAiChatFaqBar();
    if (aiChatDrawerOpen) renderAiChat();
}
function onAiChatFaqKeydown(e) {
    if (e.key === 'Enter') { e.preventDefault(); addAiChatFaq(); }
}
function removeAiChatFaq(idx) {
    const faqs = loadAiChatFaqs();
    if (idx < 0 || idx >= faqs.length) return;
    faqs.splice(idx, 1);
    saveAiChatFaqs(faqs);
    renderAiChatFaqManageList();
    renderAiChatFaqBar();
    if (aiChatDrawerOpen) renderAiChat();
}

// v1.4: 提问气泡一键收藏/取消收藏为常用问题（复用同一数组，不新增字段）
function toggleAiChatFaqFromMessage(idx) {
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'user' || !msg.content) return;
    const q = msg.content.trim();
    if (!q) return;
    const faqs = loadAiChatFaqs();
    const i = faqs.indexOf(q);
    if (i >= 0) faqs.splice(i, 1);
    else faqs.push(q);
    saveAiChatFaqs(faqs);
    renderAiChatFaqManageList();
    renderAiChatFaqBar();
    const body = document.getElementById('aiqBody');
    const scrollTop = body ? body.scrollTop : 0;
    renderAiChat();
    if (body) body.scrollTop = scrollTop;
    showNotification(i >= 0 ? '已从常用问题移除' : '已收藏为常用问题', 'success');
}

// ---- v1.100: 选择知识库（浮层多选，仅内存态；不新增 localStorage 键） ----
function renderAiChatKbList() {
    const box = document.getElementById('aiqKbList');
    if (!box) return;
    let html = '', lastGroup = '';
    AIQ_KB_OPTIONS.forEach(function (kb) {
        if (kb.group !== lastGroup) {
            html += '<div class="aiq-kb-group">' + escapeHtmlForElements(kb.group) + '</div>';
            lastGroup = kb.group;
        }
        const checked = aiChatSelectedKbIds.indexOf(kb.id) >= 0;
        html += '<label class="aiq-kb-item"><input type="checkbox"' + (checked ? ' checked' : '')
            + ' onchange="toggleAiChatKbChoice(\'' + kb.id + '\', this.checked)"><span>'
            + escapeHtmlForElements(kb.name) + '</span></label>';
    });
    box.innerHTML = html;
    renderAiChatKbBadge();
}
function renderAiChatKbBadge() {
    const badge = document.getElementById('aiqKbCount');
    if (!badge) return;
    badge.textContent = aiChatSelectedKbIds.length;
    badge.hidden = aiChatSelectedKbIds.length === 0;
}
function toggleAiChatKbPanel(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    const panel = document.getElementById('aiqKbPanel');
    if (!panel) return;
    if (panel.classList.contains('open')) { closeAiChatKbPanel(); return; }
    renderAiChatKbList();
    panel.classList.add('open');
}
function closeAiChatKbPanel(done) {
    const panel = document.getElementById('aiqKbPanel');
    if (!panel) return;
    panel.classList.remove('open');
    if (done === true) {
        const n = aiChatSelectedKbIds.length;
        showNotification(n ? '已选择 ' + n + ' 个知识库，本案材料仍默认参与检索' : '已清空知识库选择，本案材料默认参与检索', 'success');
    }
}
function toggleAiChatKbChoice(id, checked) {
    const i = aiChatSelectedKbIds.indexOf(id);
    if (checked && i < 0) aiChatSelectedKbIds.push(id);
    if (!checked && i >= 0) aiChatSelectedKbIds.splice(i, 1);
    renderAiChatKbBadge();
    if (aiChatDrawerOpen) renderAiChat(); // 同步空态范围提示 / 已有回答的来源展示
}
function getAiChatSelectedKbNames() {
    return AIQ_KB_OPTIONS.filter(function (kb) { return aiChatSelectedKbIds.indexOf(kb.id) >= 0; })
        .map(function (kb) { return kb.name; });
}
document.addEventListener('click', function (e) {
    const panel = document.getElementById('aiqKbPanel');
    if (!panel || !panel.classList.contains('open')) return;
    if (!e.target.closest) return;
    if (e.target.closest('#aiqKbPanel') || e.target.closest('#aiqKbBtn')) return;
    closeAiChatKbPanel();
});

// ---- 检索范围（本案材料恒定；v1.100 起叠加已选知识库展示） ----
function getAiChatScopeText() {
    const n = getAiChatSelectedKbNames().length;
    return '本案材料已参与检索' + (n ? ' · 已选 ' + n + ' 个知识库' : '');
}

// ---- 本案材料 ----
function getAiChatMaterialFiles() {
    if (typeof caseItem === 'undefined' || !caseItem || !Array.isArray(caseItem.files)) return [];
    return caseItem.files;
}
function getAiChatParsedMaterialNames() {
    return getAiChatMaterialFiles()
        .filter(f => f && f.parseStatus === 'success')
        .map(f => f.name)
        .filter(Boolean);
}
function canAiChatAsk() {
    return getAiChatMaterialFiles().length > 0;
}
function isAiChatParsing() {
    return getAiChatMaterialFiles().some(f => f && f.parseStatus === 'parsing');
}

// ---- 渲染 ----
function renderAiChat() {
    const body = document.getElementById('aiqBody');
    if (!body) return;
    // v1.98: 顶部范围条 DOM 已移除，直接从渲染逻辑中剔除（检索范围仍在空态提示中展示）
    const hasChat = aiChatMessages.length > 0;
    renderAiChatSessions();
    renderAiChatFaqBar();
    renderAiChatKbBadge(); // v1.100: 知识库选择计数随视图刷新保持准确

    if (!hasChat) {
        body.innerHTML = buildAiChatEmptyHtml();
    } else {
        body.innerHTML = aiChatMessages.map((m, i) => buildAiChatMessageHtml(m, i)).join('');
        body.scrollTop = body.scrollHeight;
    }
    updateAiChatSendBtn();
}

function buildAiChatEmptyHtml() {
    if (!canAiChatAsk()) {
        // 边界 1：案件无材料 → 提示 + 输入区置灰
        return `
            <div class="aiq-empty">
                <div class="aiq-empty-icon"><i class="fas fa-comments"></i></div>
                <div class="aiq-empty-title">和 AI 一起阅卷</div>
                <div class="aiq-empty-desc">本案暂无可检索材料，请返回案件详情页上传材料</div>
            </div>`;
    }
    // 边界 2：材料解析中 → 允许先提问（不置灰）
    const parsingTip = isAiChatParsing()
        ? '<div class="aiq-empty-desc" style="color:#b45309;">材料解析中，稍后可检索；也可以先提问</div>'
        : '';
    // v1.3: 空态改为系统预设 4 类 × 3 条引导提示语，不再读用户自定义常用问题
    const guide = AIQ_PROMPT_GUIDES.find(g => g.key === aiChatPromptGuideKey) || AIQ_PROMPT_GUIDES[0];
    return `
        <div class="aiq-empty">
            <div class="aiq-empty-icon"><i class="fas fa-comments"></i></div>
            <div class="aiq-empty-title">和 AI 一起阅卷</div>
            <div class="aiq-empty-desc">提出疑问，AI 检索本案材料，回答您。</div>
            ${parsingTip}
            <div class="aiq-scope-hint"><i class="fas fa-paperclip"></i> ${escapeHtmlForElements(getAiChatScopeText())}</div>
            <div class="aiq-guide-label"><i class="fas fa-th-large"></i> 办案场景 · 选一个开始</div>
            <div class="aiq-guide-cards">
                ${AIQ_PROMPT_GUIDES.map(g => `
                    <button type="button" class="aiq-guide-card${g.key === guide.key ? ' active' : ''}" onclick="switchAiChatPromptGuide('${g.key}')" title="${escapeHtmlForElements(g.desc)}">
                        <i class="fas ${g.icon}"></i>
                        <span class="aiq-guide-card-name">${escapeHtmlForElements(g.name)}</span>
                        <span class="aiq-guide-card-desc">${escapeHtmlForElements(g.desc)}</span>
                    </button>`).join('')}
            </div>
            <div class="aiq-suggest-title"><i class="fas fa-lightbulb"></i> ${escapeHtmlForElements(guide.name)} · 试试这样问</div>
            <div class="aiq-suggest-list">
                ${guide.prompts.map(q => `
                    <button type="button" class="aiq-suggest-item" onclick="askAiChat('${escapeJsString(q)}')">
                        <span>${escapeHtmlForElements(q)}</span>
                        <i class="fas fa-arrow-up-right-from-square"></i>
                    </button>`).join('')}
            </div>
        </div>`;
}

// v1.3: 空态场景卡片切换（仅重渲染空态，不触碰会话与常用问题）
function switchAiChatPromptGuide(key) {
    if (!AIQ_PROMPT_GUIDES.some(g => g.key === key)) return;
    aiChatPromptGuideKey = key;
    const body = document.getElementById('aiqBody');
    if (body && aiChatMessages.length === 0) body.innerHTML = buildAiChatEmptyHtml();
}

function buildAiChatMessageHtml(msg, idx) {
    if (msg.role === 'user') {
        const isFav = loadAiChatFaqs().indexOf(msg.content) >= 0;
        return `<div class="aiq-msg user">
            <div class="aiq-msg-user-wrap">
                <button type="button" class="aiq-msg-fav${isFav ? ' active' : ''}" onclick="toggleAiChatFaqFromMessage(${idx})" title="${isFav ? '移出常用问题' : '收藏为常用问题'}"><i class="fas fa-star"></i></button>
                <div class="aiq-msg-bubble">${escapeHtmlForElements(msg.content)}</div>
            </div>
        </div>`;
    }
    const toolsHtml = (msg.toolNodes || []).map(t => {
        const done = t.state === 'done';
        return `
        <div class="aiq-tool-node${done ? ' done collapsed' : ''}">
            <div class="aiq-tool-head" onclick="this.parentNode.classList.toggle('collapsed')">
                <i class="fas ${done ? 'fa-circle-check' : 'fa-spinner aiq-spin'}"></i>
                <span>${escapeHtmlForElements(t.name)}</span>
                <span class="aiq-tool-state">${done ? escapeHtmlForElements(t.summary || '完成') : '检索中…'}</span>
            </div>
            <div class="aiq-tool-body">${escapeHtmlForElements(t.detail || '')}</div>
        </div>`;
    }).join('');
    // v1.100: 已选知识库以独立图标的来源 chip 展示，与本案材料来源区分
    const sourcesHtml = (msg.sources && msg.sources.length)
        ? `<div class="aiq-sources">${msg.sources.map(s => {
            const isKb = String(s).indexOf('知识库·') === 0;
            const label = isKb ? String(s).slice(4) : s;
            return `<span class="aiq-source-chip"><i class="fas fa-${isKb ? 'book' : 'file-alt'}"></i> ${escapeHtmlForElements(label)}</span>`;
        }).join('')}</div>`
        : '';
    const textHtml = msg.content
        ? `<div class="aiq-msg-bubble">${escapeHtmlForElements(msg.content)}</div>`
        : '<div class="aiq-msg-bubble" style="color:var(--text-muted);">正在整理回答…</div>';
    // V1.2.25: 回答完成后提供【存入本案要件】；V1.3.38 旁增【存入本案笔记】（原「存入本案文书」）——存为 source='ai_chat' 的历史文书版本
    // v1.100: 五个操作统一为图标按钮、连续排列；后两个为原存入要件/笔记，hover 出说明，已存入则置灰绿勾
    const actionsHtml = msg.content
        ? `<div class="aiq-msg-actions">
               <span class="aiq-msg-quick-actions">
                   <button type="button" class="aiq-icon-btn" data-tip="复制 Markdown" onclick="copyAiChatMarkdown(${idx})" title="复制 Markdown"><i class="fas fa-copy"></i></button>
                   <button type="button" class="aiq-icon-btn" data-tip="仅复制文本" onclick="copyAiChatPlainText(${idx})" title="仅复制文本"><i class="fas fa-align-left"></i></button>
                   <button type="button" class="aiq-icon-btn" data-tip="重新回答" onclick="regenerateAiChatAnswer(${idx})" title="重新回答"><i class="fas fa-redo"></i></button>
                   <button type="button" class="aiq-icon-btn" data-tip="${msg.savedToElements ? '已存入本案要件' : '存入本案要件'}"${msg.savedToElements ? ' disabled' : ''} onclick="saveAiChatToElements(${idx})" title="${msg.savedToElements ? '已存入本案要件' : '以本次提问为要件名称、本回答为要件答案，新建一个个案要件'}"><i class="fas ${msg.savedToElements ? 'fa-check' : 'fa-puzzle-piece'}"></i></button>
                   <button type="button" class="aiq-icon-btn" data-tip="${msg.savedToDocument ? '已存入本案笔记' : '存入本案笔记'}"${msg.savedToDocument ? ' disabled' : ''} onclick="saveAiChatToDocument(${idx})" title="${msg.savedToDocument ? '已存入本案笔记' : '以本次提问为标题、本回答正文为内容存为本案笔记，并打开精修页继续编辑'}"><i class="fas ${msg.savedToDocument ? 'fa-check' : 'fa-sticky-note'}"></i></button>
               </span>
           </div>`
        : '';
    return `
        <div class="aiq-msg ai">
            ${toolsHtml}
            ${textHtml}
            ${sourcesHtml}
            ${actionsHtml}
        </div>`;
}

// ---- v1.99: 回答操作（复制 Markdown / 仅复制文本 / 重新回答） ----
function copyAiChatToClipboard(text, okMessage) {
    const fallback = function () {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            showNotification(ok ? okMessage : '复制失败，请手动选择文本', ok ? 'success' : 'error');
        } catch (e) {
            showNotification('复制失败，请手动选择文本', 'error');
        }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
            showNotification(okMessage, 'success');
        }).catch(fallback);
    } else {
        fallback();
    }
}

function stripAiChatMarkdown(text) {
    let s = String(text || '');
    s = s.replace(/```[^\n]*\n?/g, '').replace(/```\s*$/g, '');
    s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
    s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    s = s.replace(/^\s{0,3}#{1,6}\s+/gm, '');
    s = s.replace(/^\s{0,3}>\s?/gm, '');
    s = s.replace(/(\*\*|__)([\s\S]*?)\1/g, '$2');
    s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1$2');
    s = s.replace(/`([^`]+)`/g, '$1');
    s = s.replace(/\n{3,}/g, '\n\n');
    return s.trim();
}

function copyAiChatMarkdown(idx) {
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'ai' || !msg.content) return;
    copyAiChatToClipboard(msg.content, '已复制 Markdown');
}

function copyAiChatPlainText(idx) {
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'ai' || !msg.content) return;
    copyAiChatToClipboard(stripAiChatMarkdown(msg.content), '已复制纯文本');
}

function regenerateAiChatAnswer(idx) {
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'ai') return;
    if (aiChatGenerating) {
        showNotification('AI 正在回答，请稍候', 'warning');
        return;
    }
    let question = '';
    for (let i = idx - 1; i >= 0; i--) {
        if (aiChatMessages[i].role === 'user') { question = aiChatMessages[i].content; break; }
    }
    if (!question) {
        showNotification('未找到原问题，无法重新回答', 'warning');
        return;
    }
    const tpl = matchAiChatTemplate(question);
    msg.content = '';
    msg.toolNodes = [{ name: tpl.toolName, detail: tpl.toolDetail, state: 'running' }];
    msg.sources = [];
    // 回答已变，清除防重以便重新沉淀；此前已存入的要件/笔记不自动同步更新
    msg.savedToElements = false;
    msg.savedToDocument = false;
    aiChatGenerating = true;
    persistAiChatSessions();
    renderAiChat();
    showNotification('已重新提交原问题，正在生成回答', 'info');
    runAiChatAnswerFlow(msg, tpl);
}

// ---- 输入区 ----
function onAiChatInputKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendAiChatMessage();
    }
}
function onAiChatInputInput() {
    const ta = document.getElementById('aiqInput');
    if (ta) {
        ta.style.height = 'auto';
        ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
    }
    updateAiChatSendBtn();
}
function updateAiChatSendBtn() {
    const ta = document.getElementById('aiqInput');
    const btn = document.getElementById('aiqSendBtn');
    if (!btn) return;
    const hasText = !!(ta && ta.value.trim());
    btn.disabled = !hasText || aiChatGenerating || !canAiChatAsk();
}
// V1.2.25: 将某条 AI 回答存入「本案要件」——自动新建个案要件（名=本次提问、答案=本条回答），不打开抽屉
function saveAiChatToElements(idx) {
    if (typeof caseItem === 'undefined' || !caseItem) return;
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'ai' || !msg.content) return;
    if (msg.savedToElements) {
        showNotification('该回答已存入本案要件', 'warning');
        return;
    }
    // 回溯本条回答对应的提问（作为要件名称）
    let question = '';
    for (let i = idx - 1; i >= 0; i--) {
        if (aiChatMessages[i].role === 'user') { question = aiChatMessages[i].content; break; }
    }
    if (!question) question = 'AI问答结论';

    loadCaseElementsAll();                       // 先确保缓存与 localStorage 一致
    const name = buildUniqueCaseElementName(question);
    const arr = getCaseCustomElements(caseItem.id);
    arr.push({ name, question, enabled: true, createdAt: Date.now() });
    setCaseCustomElements(caseItem.id, arr);     // 写个案要件

    caseElementsAnswers[name] = msg.content;     // 写答案（以要件名为索引）
    saveElementAnswers(caseItem.id, caseElementsAnswers);

    loadCaseElementsAll();                       // 重载，使缓存与 localStorage 同步
    renderElementsList();
    refreshCaseElementsEntryCount();

    msg.savedToElements = true;
    persistAiChatSessions(); // v1.87: 防重标记随会话持久化
    renderAiChat();
    showNotification('已存入本案要件，可在顶部【案件资料 → 要件清单】查看', 'success');
}

// V1.3.38: 将某条 AI 回答存为本案历史文书版本（标题=提问、正文=回答），跳过「文书生成数」埋点
// v1.101: 点击存笔记先弹去向确认；确认后才落库，取消不落库、不跳页
function saveAiChatToDocument(idx) {
    if (typeof caseItem === 'undefined' || !caseItem) return;
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'ai' || !msg.content) return;
    if (msg.savedToDocument) {
        showNotification('该回答已存入本案笔记', 'warning');
        return;
    }
    aiChatPendingSaveIdx = idx;
    document.getElementById('aiqSaveNoteOverlay').classList.add('show');
    document.getElementById('aiqSaveNoteModal').classList.add('show');
}
function closeAiChatSaveNoteModal() {
    const overlay = document.getElementById('aiqSaveNoteOverlay');
    const modal = document.getElementById('aiqSaveNoteModal');
    if (overlay) overlay.classList.remove('show');
    if (modal) modal.classList.remove('show');
    aiChatPendingSaveIdx = null;
}
function confirmAiChatSaveNote(shouldPolish) {
    const idx = aiChatPendingSaveIdx;
    if (idx === null) return;
    closeAiChatSaveNoteModal();
    const msg = aiChatMessages[idx];
    if (!msg || msg.role !== 'ai' || !msg.content || msg.savedToDocument) return;
    // 回溯本条回答对应的提问（作为文书标题）
    let question = '';
    for (let i = idx - 1; i >= 0; i--) {
        if (aiChatMessages[i].role === 'user') { question = aiChatMessages[i].content; break; }
    }
    if (!question) question = 'AI问答结论';
    const title = question.replace(/\s+/g, ' ').trim().slice(0, 30) || 'AI问答结论';
    const version = addDocumentVersion(caseItem.id, {
        type: 'original',
        genMethod: 'material',
        source: 'ai_chat',
        content: msg.content,
        statSkipUsage: true, // 内部参数不落库：AI 回答存档不计入文书生成数
        config: { docType: 'judgment', workflowName: title }
    });
    if (!version) {
        showNotification('存入失败，请重试', 'error');
        return;
    }
    // addDocumentVersion 的落库 config 未保留 workflowName，此处定向补写，供材料树/历史文书按提问标题展示
    version.config.workflowName = title;
    saveBusinessSystems();
    msg.savedToDocument = true;
    refreshHistoryDocMaterials();                 // v1.89: 重建材料树虚拟文书材料（历史文书 / AI问答笔记）
    renderMaterialTree();
    updateHistoryDocsBtnState();
    persistAiChatSessions(); // v1.87: 防重标记随会话持久化
    renderAiChat();
    if (!shouldPolish) {
        showNotification('已存入本案笔记，可在材料树「AI问答笔记」查看', 'success');
        return;
    }
    showNotification('已存入本案笔记，正在同页精修该笔记', 'success');
    // v1.108（甲方案）: 不再跳独立精修页，改为同页右侧面板精修该笔记（覆盖写入，不新增版本）
    openNotePolishWorkspace(msg.content, title, version);
}

// V1.2.25: 要件答案以「要件名」为索引（caseElementsAnswers[name]），重名会覆盖已有答案，
// 故存入前对全部三类（标准/我的/个案）要件名做去重，重名自动追加序号后缀
function buildUniqueCaseElementName(base) {
    const all = [
        ...((caseElementsCache.standard) || []),
        ...((caseElementsCache.mine) || []),
        ...((caseElementsCache.case) || [])
    ].map(p => p && p.name).filter(Boolean);
    if (all.indexOf(base) === -1) return base;
    let n = 2;
    while (all.indexOf(base + '（' + n + '）') !== -1) n++;
    return base + '（' + n + '）';
}

// ---- 提问与 mock 回答 ----
function sendAiChatMessage() {
    const ta = document.getElementById('aiqInput');
    if (!ta) return;
    const text = ta.value.trim();
    if (!text) return;
    if (aiChatGenerating) {
        showNotification('AI 正在回答，请稍候', 'warning');
        return;
    }
    if (!canAiChatAsk()) {
        showNotification('本案暂无可检索材料，请先上传材料', 'warning');
        return;
    }
    askAiChat(text);
}

function askAiChat(question) {
    if (aiChatGenerating) return;
    if (!canAiChatAsk()) {
        showNotification('本案暂无可检索材料，请先上传材料', 'warning');
        return;
    }
    const ta = document.getElementById('aiqInput');
    if (ta) { ta.value = ''; ta.style.height = 'auto'; }

    aiChatMessages.push({ role: 'user', content: question });
    // v1.87: 会话标题取首问，更新后持久化
    const curSession = aiChatSessions.find(s => s.id === aiChatCurrentId);
    if (curSession) curSession.title = String(question).replace(/\s+/g, ' ').trim().slice(0, 18) || '新对话';
    persistAiChatSessions();
    renderAiChatSessions();

    // AI 占位消息：先挂"检索中"节点
    const tpl = matchAiChatTemplate(question);
    const aiMsg = {
        role: 'ai',
        content: '',
        toolNodes: [{ name: tpl.toolName, detail: tpl.toolDetail, state: 'running' }],
        sources: []
    };
    aiChatMessages.push(aiMsg);
    aiChatGenerating = true;
    renderAiChat();
    runAiChatAnswerFlow(aiMsg, tpl);
}

// v1.99: 首答与「重新回答」共用的 mock 生成流程（700ms 检索 → 700ms 输出）
function runAiChatAnswerFlow(aiMsg, tpl) {
    aiChatTimer = setTimeout(() => {
        aiMsg.toolNodes[0].state = 'done';
        const kbCount = getAiChatSelectedKbNames().length;
        aiMsg.toolNodes[0].summary = '已检索 ' + Math.max(1, getAiChatParsedMaterialNames().length) + ' 份材料' + (kbCount ? ' · ' + kbCount + ' 个知识库' : '');
        aiMsg.sources = pickAiChatSources();
        renderAiChat();
        aiChatTimer = setTimeout(() => {
            aiMsg.content = tpl.text;
            aiChatGenerating = false;
            aiChatTimer = null;
            persistAiChatSessions(); // v1.87: 回答完成后持久化，刷新后历史仍在
            renderAiChat();
        }, 700);
    }, 700);
}

function matchAiChatTemplate(question) {
    const q = String(question || '');
    for (let i = 0; i < AIQ_ANSWER_TEMPLATES.length; i++) {
        const t = AIQ_ANSWER_TEMPLATES[i];
        if (t.keys.some(k => q.indexOf(k) !== -1)) return t;
    }
    return AIQ_ANSWER_FALLBACK;
}

function pickAiChatSources() {
    const names = getAiChatParsedMaterialNames().slice(0, 3);
    // v1.100: 已选知识库并入来源展示（前缀用于图标区分，不落库、不改数据结构）
    return names.concat(getAiChatSelectedKbNames().map(function (n) { return '知识库·' + n; }));
}

function clearAiChat() {
    if (aiChatMessages.length === 0) return;
    if (!confirm('确定清空当前对话吗？')) return;
    aiChatMessages.splice(0, aiChatMessages.length); // v1.87: 原地清空，保持会话 messages 引用
    aiChatGenerating = false;
    if (aiChatTimer) { clearTimeout(aiChatTimer); aiChatTimer = null; }
    const curSession = aiChatSessions.find(s => s.id === aiChatCurrentId);
    if (curSession) curSession.title = '新对话';
    persistAiChatSessions();
    renderAiChat();
}
