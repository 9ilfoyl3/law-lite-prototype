// ============ Cases Page JavaScript ============
// v1.83: 案件列表「承办人」筛选项改为可搜索下拉（输入框+候选菜单）——输入实时过滤候选并筛选列表，点选候选精确匹配，直接输入关键词模糊匹配（兼容多承办人）；详见 docs/交互说明.md v1.83
// v1.27 UI 优化：生成文书弹框移除"当前模型"表单项（模型由 workflow 决定，用户侧不再展示）；批量生成配置移除"模型"只读输入框，batch-mode-info 文案同步去掉模型描述；resolveWorkflowModelForCase/quickState.model/onGenModelChange 保留（批量生成内部仍需 modelId 写入版本快照）
// v1.26 批量生成过程页与结果页渲染：点击"开始批量生成"后进入全屏进度页实时展示每个案件状态，完成后自动渲染结果总览页（含统计卡片、操作按钮、生成结果明细）；从顶部"任务通知"查看结果时复用 renderBatchDone，确保明细有数据；提交前不再排除无可用材料案件，交由 runBatchAsync 生成失败项，保证结果明细始终可展示
// v1.25 案件列表真实分页：renderCaseList 按 PAGE_SIZE=10 切片只渲染当前页；新增 goToPage/renderPagination；筛选/业务系统切换重置 currentPage=1；全选仅影响当前页，跨页勾选保留 selectedCaseIds；updateSelectionUI 全选态改为「当前页全部勾选」
// v1.24 模型改为只读：quick gen 弹框与批量生成均按 workflow 的 modelId 推导模型（agentflow 平台镜像），新增 resolveWorkflowModelForCase 工具方法；onGenModelChange 置为 no-op；startQuickGen 不再向 URL 传 model 参数
// v1.23 色系统一：批量栏/批量生成全屏面板/队列当前项改为蓝色系，仅保留行内「生成文书」按钮橙色单点强调（cases.html 内联样式与 CSS 改动，本文件无逻辑变更）
// v1.22 列配置面板改为锚定按钮下方的下拉面板（去 fixed）；案件名称追加常驻外链图标 + hover 下划线，增强可点击性
// v1.21 新增「我的模板」「我的指令」入口（openMyTemplates/openMyPrompts），从 case-files.html 迁移至案件列表页头部
// v1.20 指令标签优先读管理后台 adminPromptTemplates；文书模板渲染兼容对象结构；修复 applyReqTemplate 同步状态 bug
// v1.19 批量生成超限案件改为自动跳过并记录失败原因，不再弹窗选择；完成页失败项增加「去处理」跳转入口
// v1.18 补充上传支持一次选择多个文件；列表页生成文书弹框按模型上下文分支；批量生成自动判断
// 数据与配置统一来自 ../js/case-data.js

// ===== 状态 =====
let selectedCaseIds = new Set();
let quickState = { caseId: '', model: '', docType: '', workflowId: '', template: '', requirement: '', document: null, materialsCount: 3 };
let batchState = { docType: '', template: '', results: [], totalElapsed: 0, timerInterval: null, completedCount: 0, failedCount: 0, ocrStrategy: 'skip' };
let refineState = { caseId: '', docId: '', messages: [], originalContent: '', revisedContent: '', activeTab: 'original' };
let documentsCaseId = '';

// v1.25: 案件列表真实分页
const PAGE_SIZE = 10;
let currentPage = 1;
let lastRenderedCases = []; // 当前过滤后的全量案件（供 goToPage 重新切片）
let handlerOptions = []; // v1.83: 承办人候选（全部案件承办人去重排序）

// 文书类型与模板辅助函数（getCurrentDocTypes / getDocTypeTemplates 已迁移至 case-data.js）
function getFirstDocType() {
    const types = getCurrentDocTypes();
    return Object.keys(types)[0] || '';
}

// V1.3.29 A36: 默认示例改按「该类型 + 通用」口径取第一个（原 getDocTypeTemplates 只做精确匹配，
// 会把通用示例漏掉，导致下拉默认值为空）
function getFirstTemplate(docTypeKey) {
    const org = localStorage.getItem('currentBusiness') || 'court';
    if (typeof getTemplatesByDocType === 'function') {
        const list = getTemplatesByDocType(org, docTypeKey);
        if (list.length) return list[0].key;
    }
    return Object.keys(getDocTypeTemplates(docTypeKey))[0] || '';
}

// 渲染指令内置模板标签（快速生成 / 批量生成共用）
function renderReqTemplates(containerId, docTypeKey, textareaId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const org = localStorage.getItem('currentBusiness') || 'court';
    // V1.3.29 A36: 指令改按文书类型读取（类型项 + 通用项），我的指令平铺在后。
    //   原 getReqTemplates 只认旧版分组存储，管理端 __items__ 里的自定义指令读不到。
    const templates = (typeof getReqTemplatesByDocType === 'function')
        ? [...getReqTemplatesByDocType(org, docTypeKey), ...(typeof filterMineByDocType === 'function' ? filterMineByDocType(getMyPromptTemplatesFlat(org), docTypeKey) : getMyPromptTemplatesFlat(org))]
        : getReqTemplates(org, docTypeKey);
    if (templates.length === 0) {
        container.innerHTML = '';
        container.style.display = 'none';
        return;
    }
    container.style.display = 'flex';
    // v1.24: 先标准后我的，两类同时存在时中间插分隔线
    const std = templates.filter(t => t.source !== 'mine');
    const mine = templates.filter(t => t.source === 'mine');
    const renderTag = t => {
        const cls = t.source === 'mine' ? 'req-template-tag mine' : 'req-template-tag';
        return `<button type="button" class="${cls}" onclick="applyReqTemplate('${textareaId}', this)" data-text="${(t.text || '').replace(/"/g, '&quot;')}">${t.name}</button>`;
    };
    let html = '';
    if (std.length) html += std.map(renderTag).join('');
    if (mine.length) {
        if (std.length) html += '<span class="req-template-divider"></span>';
        html += mine.map(renderTag).join('');
    }
    container.innerHTML = html;
}

function applyReqTemplate(textareaId, btn) {
    const textarea = document.getElementById(textareaId);
    if (!textarea) return;
    const text = btn.getAttribute('data-text').replace(/\\n/g, '\n');
    textarea.value = text;
    // 同步状态（v1.18: 修复快速生成 textarea ID 误判为 'quickRequirement' 的 bug，实际 ID 为 'genRequirement'）
    if (textareaId === 'genRequirement') {
        quickState.requirement = text;
    } else if (textareaId === 'batchRequirement') {
        batchState.requirement = text;
    }
    // 高亮选中标签
    const container = btn.parentElement;
    container.querySelectorAll('.req-template-tag').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

// 列配置
let visibleColumns = new Set();
function loadColumnConfig() {
    const saved = localStorage.getItem('caseListColumns');
    if (saved) {
        visibleColumns = new Set(JSON.parse(saved));
    }
}
function saveColumnConfig() {
    localStorage.setItem('caseListColumns', JSON.stringify([...visibleColumns]));
}

// ===== 业务系统切换 =====
function switchBusinessSystem(type) {
    if (type === currentBusiness) return;
    currentBusiness = type;
    localStorage.setItem('currentBusiness', type);
    selectedCaseIds.clear();
    // v1.25: 切换业务系统后回到第 1 页
    currentPage = 1;
    
    document.querySelectorAll('.business-switch-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.type === type);
    });
    
    const current = getCurrentBusiness();
    const pageTitleEl = document.getElementById('pageTitle');
    // v1.72: 页面标题已随业务切换入口一起移除，判空保护（深链 ?openDocs= 仍可能触发本函数）
    if (pageTitleEl) pageTitleEl.textContent = `${current.name}${current.label}`;
    
    // 更新案由类型、案字、承办人筛选选项
    updateCauseFilter();
    updateCaseWordFilter();
    updateHandlerFilter();

    renderCaseHeader();
    renderCaseList();
    
    if (document.getElementById('genModal').classList.contains('show')) {
        closeGenModal();
    }
    if (document.getElementById('batchFullscreen').classList.contains('show')) {
        closeBatchFullscreen();
    }
}

// 按业务系统更新案由类型筛选下拉选项
const causeFilterOptionsByOrg = {
    court: [
        { value: 'contract', label: '合同纠纷' },
        { value: 'tort', label: '侵权责任' },
        { value: 'family', label: '婚姻家庭' },
        { value: 'labor', label: '劳动争议' },
        { value: 'criminal', label: '刑事犯罪' },
        { value: 'civil', label: '民事纠纷' }
    ],
    procuratorate: [
        { value: 'criminal', label: '刑事犯罪' },
        { value: 'dereliction', label: '渎职犯罪' },
        { value: 'arrest', label: '审查逮捕' },
        { value: 'nonProsecution', label: '不起诉' },
        { value: 'appeal', label: '刑事抗诉' },
        { value: 'compensation', label: '刑事赔偿' }
    ],
    justice: [
        { value: 'adminPenalty', label: '行政处罚复议' },
        { value: 'adminPermit', label: '行政许可复议' },
        { value: 'adminCoercion', label: '行政强制复议' },
        { value: 'infoDisclosure', label: '信息公开复议' }
    ]
};

function updateCauseFilter() {
    const select = document.getElementById('causeFilter');
    if (!select) return;
    const options = causeFilterOptionsByOrg[currentBusiness] || causeFilterOptionsByOrg.court;
    select.value = '';
    select.innerHTML = '<option value="">全部</option>' + options.map(o =>
        `<option value="${o.value}">${o.label}</option>`
    ).join('');
}

function updateCaseWordFilter() {
    const select = document.getElementById('caseWordFilter');
    if (!select) return;
    const words = caseWordListByOrg[currentBusiness] || [];
    select.value = '';
    select.innerHTML = '<option value="">全部</option>' + words.map(w =>
        `<option value="${w}">${w}</option>`
    ).join('');
}

// v1.83: 承办人候选数据（含多承办人），保留当前输入（零迁移）
function updateHandlerFilter() {
    const input = document.getElementById('handlerFilter');
    if (!input) return;
    const currentValue = input.value.trim();
    handlerOptions = [...new Set(
        getCurrentCases().flatMap(c => getCaseHandlers(c))
    )].sort();
    // 切换业务系统后旧值完全无匹配时清空，避免留下筛不出结果的孤儿条件
    if (currentValue && !handlerOptions.some(h => h.toLowerCase().includes(currentValue.toLowerCase()))) {
        input.value = '';
    }
    updateHandlerClearBtn();
    renderHandlerOptions(input.value.trim());
}

// v1.83: 候选菜单渲染（关键词实时过滤，无匹配给出空态）
function renderHandlerOptions(keyword = '') {
    const menu = document.getElementById('handlerMenu');
    if (!menu) return;
    const q = (keyword || '').toLowerCase();
    const matched = handlerOptions.filter(h => h.toLowerCase().includes(q));
    let html = '<div class="handler-option" data-value="" data-handler-option>全部</div>';
    if (!matched.length) {
        html += '<div class="handler-empty">无匹配承办人</div>';
    } else {
        html += matched.map(h =>
            `<div class="handler-option" data-value="${escapeHtml(h)}" data-handler-option>${escapeHtml(h)}</div>`
        ).join('');
    }
    menu.innerHTML = html;
}

function openHandlerOptions() {
    const menu = document.getElementById('handlerMenu');
    const input = document.getElementById('handlerFilter');
    if (!menu || !input) return;
    renderHandlerOptions(input.value.trim());
    menu.classList.add('show');
}

function closeHandlerOptions() {
    const menu = document.getElementById('handlerMenu');
    if (menu) menu.classList.remove('show');
}

function updateHandlerClearBtn() {
    const btn = document.getElementById('handlerClearBtn');
    const input = document.getElementById('handlerFilter');
    if (!btn || !input) return;
    btn.style.display = input.value ? 'inline-flex' : 'none';
}

function onHandlerInput() {
    const input = document.getElementById('handlerFilter');
    if (!input) return;
    updateHandlerClearBtn();
    openHandlerOptions();
    filterCases();
}

function selectHandlerOption(name) {
    const input = document.getElementById('handlerFilter');
    if (!input) return;
    input.value = name || '';
    updateHandlerClearBtn();
    closeHandlerOptions();
    filterCases();
}

function clearHandlerFilter() {
    const input = document.getElementById('handlerFilter');
    if (input) input.value = '';
    updateHandlerClearBtn();
    closeHandlerOptions();
    filterCases();
}

function onHandlerKeydown(e) {
    if (e.key === 'Escape') { closeHandlerOptions(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const menu = document.getElementById('handlerMenu');
    const first = menu && menu.querySelector('.handler-option[data-value]:not([data-value=""])');
    if (first) selectHandlerOption(first.dataset.value);
    else closeHandlerOptions();
}

function updatePartiesHeader() {
    const headerEl = document.getElementById('partiesHeader');
    if (headerEl) {
        const labels = getCurrentBusiness().partiesLabels;
        headerEl.textContent = `${labels[0]}/${labels[1]}`;
    }
}

// ===== 统计卡片渲染 =====
function renderStatsCards() {
    const current = getCurrentBusiness();
    const config = current.statsConfig;
    const cases = getCurrentCases();
    
    const counts = {
        total: cases.length,
        pending: cases.filter(c => c.status === 'pending').length,
        ongoing: cases.filter(c => c.status === 'ongoing').length,
        closed: cases.filter(c => c.status === 'closed').length
    };
    
    const statsGrid = document.getElementById('statsGrid');
    if (statsGrid) {
        statsGrid.innerHTML = Object.entries(config).map(([key, cfg]) => `
            <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-icon ${cfg.color}">
                        <i class="fas ${cfg.icon}"></i>
                    </div>
                    <div>
                        <div class="stat-title">${cfg.label}</div>
                        <div class="stat-value">${counts[key]}</div>
                    </div>
                </div>
            </div>
        `).join('');
    }
}

// ===== 案件列表渲染 =====

// V1.2.21: 本地日期格式化 YYYY-MM-DD（用本地时区，避免 UTC 偏移导致「新」标在当天上午提前过期）
function formatLocalDate(d) {
    const dt = d || new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

// V1.2.21: 判断案件是否为「当天建案」（「新」标识依据）——无 createdAt 的存量案件视为非当天，不显示
function isCaseCreatedToday(c) {
    if (!c || !c.createdAt) return false;
    return String(c.createdAt).slice(0, 10) === formatLocalDate(new Date());
}

function renderCaseList(cases = getCurrentCases()) {
    const listBody = document.getElementById('caseListBody');
    const current = getCurrentBusiness();

    // 用户侧过滤掉软删除案件（管理后台可见，用户侧不可见）
    cases = cases.filter(c => !c.isDeleted);
    // 按更新时间倒序排列
    cases = [...cases].sort((a, b) => new Date(b.updatedAt || b.date) - new Date(a.updatedAt || a.date));
    // v1.25: 记录当前过滤后的全量案件，供 goToPage 重新切片
    lastRenderedCases = cases;

    if (cases.length === 0) {
        listBody.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon"><i class="fas fa-folder-open"></i></div>
                <div class="empty-title">暂无案件</div>
                <div class="empty-desc">点击上方"新建案件"按钮创建您的第一个案件</div>
            </div>
        `;
        // v1.25: 无案件时隐藏分页器
        renderPagination(0, 1);
        return;
    }

    // v1.25: 真实分页——按 PAGE_SIZE 切片，只渲染当前页
    const totalPages = Math.ceil(cases.length / PAGE_SIZE);
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pageCases = cases.slice(startIdx, startIdx + PAGE_SIZE);

    const labels = current.partiesLabels;
    
    const buildColumn = (key, c) => {
        switch(key) {
            case 'caseNumber':
                return `<div class="case-col">${c.caseNumber || '-'}</div>`;
            case 'cause':
                return `<div class="case-col">${c.cause || '-'}</div>`;
            case 'parties':
                return `<div class="case-col">${c.partyA || '-'} ${currentBusiness === 'court' ? '诉' : '与'} ${c.partyB || '-'}</div>`;
            case 'handler':
                return `<div class="case-col">${getCaseHandlers(c).join('、') || '-'}</div>`;
            case 'uploadDate':
                return `<div class="case-col">${c.date || '-'}</div>`;
            case 'caseWord':
                return `<div class="case-col"><span class="case-word-tag">${c.caseWord || '-'}</span></div>`;
            default:
                return '';
        }
    };
    
    // v1.36: 用 parseStatus 重构解析状态判断（兼容老数据）
    const getParseStats = (c) => getCaseParseStats(c);
    const hasParsing = (c) => getParseStats(c).parsing > 0;
    const hasError = (c) => getParseStats(c).error > 0;

    listBody.innerHTML = pageCases.map(c => {
        const extraCols = [...visibleColumns].map(col => buildColumn(col, c)).join('');
        const stats = getParseStats(c);
        const parsing = stats.parsing > 0;
        const error = stats.error > 0;
        // v2.24: 文书数量直接调用 getAllDocumentVersions，与详情页历史文书面板完全一致
        const docCount = getAllDocumentVersions(c.id).length;
        // V1.2.21/V1.2.22: 列表页仅保留「新」标识（建案当天有效，时间性，跨自然日自动隐藏）
        // 「待确认」状态不落列表页（V1.2.22 精简：避免与详情页提示条重复展示、减轻列表页视觉负担），
        // 其唯一承载为详情页黄色确认提示条（js/case-files.js renderCaseInfoParseAlert）
        const newBadge = isCaseCreatedToday(c)
            ? `<span class="case-new-badge" title="当天新建的案件">新</span>`
            : '';
        // v2.23: 材料数量列只表达材料状态（任务 1.1，修订：不再混入文书数）
        // 状态优先级：无材料 → 解析中 → 有异常 → 正常
        let fileCellTitle, fileCellText, fileCellIcon, fileCellClass = '';
        if (stats.total === 0) {
            fileCellTitle = '该案件暂无材料，点击上传';
            fileCellText = '-';
            fileCellIcon = '<i class="fas fa-inbox"></i>';
            fileCellClass = 'empty';
        } else if (parsing) {
            fileCellTitle = `正在解析 ${stats.parsing} 个材料，已完成 ${stats.success}/${stats.total}`;
            fileCellText = `${stats.success}/${stats.total}`;
            fileCellIcon = '<i class="fas fa-spinner fa-spin"></i>';
            fileCellClass = 'parsing';
        } else if (error) {
            fileCellTitle = `存在 ${stats.error} 个解析异常材料，点击查看`;
            fileCellText = `${stats.success}/${stats.total}`;
            fileCellIcon = '<i class="fas fa-file"></i>';
            fileCellClass = 'ocr-error';
        } else {
            fileCellTitle = '点击查看材料解析状态';
            fileCellText = `${stats.total}`;
            fileCellIcon = '<i class="fas fa-file"></i>';
        }
        const showErrBadge = error && !parsing;
        // v2.23: 已生成文书徽章挂在案件名称后（不污染材料数量列），点击打开历史文书弹窗
        const docBadge = docCount > 0
            ? `<span class="case-doc-badge" onclick="event.stopPropagation();openCaseDocuments('${c.id}')" title="已生成 ${docCount} 份文书，点击查看"><i class="fas fa-file-alt"></i> ${docCount}</span>`
            : '';
        // V1.3 A10: 「批量生成」入口已取消（生成统一收拢至案件工作台）；openGenModal / 批量生成代码保留不删。
        // V1.3 A27: 行内「快速生成」按钮已恢复（用户 2026-09-20 要求），仅批量生成入口仍不恢复。
        return `
        <div class="case-item" data-case-id="${c.id}">
            <div class="case-checkbox-col">
                <input type="checkbox" class="case-checkbox" value="${c.id}" onchange="toggleCaseSelect('${c.id}', this)">
            </div>
            <div class="case-name" onclick="openCaseFiles('${c.id}')" title="点击新标签页打开案件文件">
                <span class="case-name-text">${c.caseName || c.caseNumber}</span>
                ${newBadge}
                ${docBadge}
                <i class="fas fa-external-link-alt case-name-icon"></i>
            </div>
            <div class="case-col" style="text-align:center;">${c.updatedAt || c.date || '-'}</div>
            <div class="case-col case-files-col ${fileCellClass}" onclick="openOcrPanel('${c.id}')" title="${fileCellTitle}">
                <span class="case-file-count">
                    ${fileCellIcon} ${fileCellText}
                    ${showErrBadge ? `<span class="ocr-error-badge">异常 ${stats.error}</span>` : ''}
                </span>
            </div>
            ${extraCols}
            <div class="case-actions">
                <button class="case-action-btn" title="文件上传" onclick="openSupplementUpload('${c.id}')">
                    <i class="fas fa-upload"></i> 文件上传
                </button>
                <!-- V1.3 A27: 行内「快速生成」按钮恢复（A10 曾下线，用户 2026-09-20 要求恢复） -->
                <button class="case-action-btn quick-gen-btn" title="快速生成文书" onclick="openGenModal('${c.id}')">
                    <i class="fas fa-bolt"></i> 快速生成
                </button>
                <div class="case-action-more-wrap">
                    <button class="case-action-btn more-btn" title="更多操作" onclick="toggleActionMenu(this)">
                        <i class="fas fa-ellipsis-v"></i>
                    </button>
                    <div class="case-action-menu">
                        <div class="case-action-menu-item" onclick="editCase('${c.id}')">
                            <i class="fas fa-edit"></i> 编辑
                        </div>
                        <div class="case-action-menu-item danger" onclick="confirmDeleteCase('${c.id}')">
                            <i class="fas fa-trash-alt"></i> 删除
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `}).join('');

    updateGridColumns();
    // v1.25: 分页后同步当前页勾选状态（跨页勾选保留在 selectedCaseIds）并渲染分页器
    syncCheckboxState();
    renderPagination(totalPages, currentPage);
}

// v1.25: 跳转到指定页码
function goToPage(n) {
    const totalPages = Math.ceil(lastRenderedCases.length / PAGE_SIZE);
    if (n < 1 || (totalPages > 0 && n > totalPages)) return;
    currentPage = n;
    renderCaseList(lastRenderedCases);
}

// v1.25: 渲染分页器；totalPages<=1 或无案件时隐藏
function renderPagination(totalPages, page) {
    const container = document.getElementById('casePagination');
    if (!container) return;
    if (totalPages <= 1) {
        container.innerHTML = '';
        container.style.display = 'none';
        return;
    }
    container.style.display = 'flex';
    let html = '';
    // 上一页
    html += `<button class="page-btn"${page === 1 ? ' disabled' : ''} onclick="goToPage(${page - 1})" title="上一页"><i class="fas fa-chevron-left"></i></button>`;
    // 页码：≤7 全显示；否则 1 ... (page-1) page (page+1) ... N
    const pages = [];
    if (totalPages <= 7) {
        for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
        pages.push(1);
        if (page > 3) pages.push('...');
        const start = Math.max(2, page - 1);
        const end = Math.min(totalPages - 1, page + 1);
        for (let i = start; i <= end; i++) pages.push(i);
        if (page < totalPages - 2) pages.push('...');
        pages.push(totalPages);
    }
    pages.forEach(p => {
        if (p === '...') {
            html += `<span class="page-ellipsis">...</span>`;
        } else {
            html += `<button class="page-btn${p === page ? ' active' : ''}" onclick="goToPage(${p})">${p}</button>`;
        }
    });
    // 下一页
    html += `<button class="page-btn"${page === totalPages ? ' disabled' : ''} onclick="goToPage(${page + 1})" title="下一页"><i class="fas fa-chevron-right"></i></button>`;
    container.innerHTML = html;
}

function updateGridColumns() {
    const header = document.getElementById('caseListHeader');
    const items = document.querySelectorAll('.case-item');
    const baseCols = ['40px', 'minmax(0, 3fr)', 'minmax(0, 1fr)', '100px'];
    const extraCols = [...visibleColumns].map(() => 'minmax(0, 1fr)');
    const actionsCol = ['180px'];
    const cols = [...baseCols, ...extraCols, ...actionsCol].join(' ');
    
    if (header) header.style.gridTemplateColumns = cols;
    items.forEach(item => item.style.gridTemplateColumns = cols);
}

function renderCaseHeader() {
    const header = document.getElementById('caseListHeader');
    if (!header) return;
    
    const colLabels = {
        caseNumber: '案号',
        cause: '案由',
        parties: '当事人',
        handler: '承办人',
        uploadDate: '上传日期',
        caseWord: '案字'
    };

    // v2.32: 当事人列头固定显示「当事人」，不再随业务动态切换（单元格内容仍为"A 诉 B"）
    const extraHeaderCols = [...visibleColumns].map(col => `<div class="case-col">${colLabels[col]}</div>`).join('');
    
    header.innerHTML = `
        <div class="case-checkbox-col"><input type="checkbox" class="case-checkbox" id="selectAllCheckbox" onchange="toggleSelectAll(this)" title="全选"></div>
        <div class="col-name">案件名称</div>
        <div class="col-updated" style="text-align:center;">更新时间</div>
        <div class="col-files" style="text-align:center;">材料数量</div>
        ${extraHeaderCols}
        <div class="col-actions-header">操作</div>
    `;
    
    updateGridColumns();
}

function toggleColConfig() {
    const panel = document.getElementById('colConfigPanel');
    const btn = document.querySelector('.col-config-toolbar-btn');
    panel.classList.toggle('show');
    if (btn) btn.classList.toggle('active', panel.classList.contains('show'));

    document.querySelectorAll('.col-config-item input[type="checkbox"]').forEach(cb => {
        cb.checked = visibleColumns.has(cb.dataset.column);
    });
}

function toggleColumn(col) {
    if (visibleColumns.has(col)) {
        visibleColumns.delete(col);
    } else {
        visibleColumns.add(col);
    }
    saveColumnConfig();
    renderCaseHeader();
    renderCaseList();
}

// ===== 筛选 =====
// ===== 操作栏「更多」下拉菜单 =====
function toggleActionMenu(btn) {
    const menu = btn.nextElementSibling;
    const isOpen = menu.classList.contains('show');
    // 先关闭所有已打开的菜单
    document.querySelectorAll('.case-action-menu.show').forEach(m => m.classList.remove('show'));
    if (!isOpen) menu.classList.add('show');
}
// 点击其他区域关闭菜单
document.addEventListener('click', function(e) {
    if (!e.target.closest('.case-action-more-wrap')) {
        document.querySelectorAll('.case-action-menu.show').forEach(m => m.classList.remove('show'));
    }
});

function filterCases() {
    // v1.25: 筛选条件变化时回到第 1 页
    currentPage = 1;
    const searchQuery = document.getElementById('caseSearchInput').value.toLowerCase().trim();
    const causeFilter = document.getElementById('causeFilter').value;
    const caseWordFilter = document.getElementById('caseWordFilter').value;
    const handlerFilter = document.getElementById('handlerFilter').value.trim();
    const dateStart = document.getElementById('uploadDateStart').value;
    const dateEnd = document.getElementById('uploadDateEnd').value;
    // v1.39: 「仅本人案件」开关（默认关闭）
    const onlyMineEl = document.getElementById('onlyMineFilter');
    const onlyMine = onlyMineEl ? onlyMineEl.checked : false;

    let filtered = getCurrentCases();

    if (searchQuery) {
        filtered = filtered.filter(c => {
            const basicMatch =
                (c.caseName || '').toLowerCase().includes(searchQuery) ||
                (c.caseNumber || '').toLowerCase().includes(searchQuery) ||
                (c.cause || '').toLowerCase().includes(searchQuery) ||
                (c.partyA || '').toLowerCase().includes(searchQuery) ||
                (c.partyB || '').toLowerCase().includes(searchQuery);
            const fileMatch = (c.files || []).some(f => (f.name || '').toLowerCase().includes(searchQuery));
            const docMatch = (c.documents || []).some(d => (d.title || '').toLowerCase().includes(searchQuery));
            return basicMatch || fileMatch || docMatch;
        });
    }

    if (causeFilter) {
        filtered = filtered.filter(c => c.type === causeFilter);
    }

    if (caseWordFilter) {
        filtered = filtered.filter(c => c.caseWord === caseWordFilter);
    }

    // v1.83: 承办人搜索——点选候选=精确匹配，直接输入关键词=模糊匹配（命中任一承办人即保留）
    if (handlerFilter) {
        const exact = handlerOptions.indexOf(handlerFilter) >= 0;
        const keyword = handlerFilter.toLowerCase();
        filtered = filtered.filter(c => {
            const names = getCaseHandlers(c);
            return exact
                ? names.indexOf(handlerFilter) >= 0
                : names.some(n => (n || '').toLowerCase().includes(keyword));
        });
    }

    // v1.39: 仅本人案件——当前用户为承办人之一的案件
    if (onlyMine) {
        const me = getCurrentUserName();
        filtered = filtered.filter(c => isCaseHandler(c, me));
    }

    if (dateStart || dateEnd) {
        filtered = filtered.filter(c => {
            const d = c.date || c.updatedAt;
            if (!d) return false;
            return (!dateStart || d >= dateStart) && (!dateEnd || d <= dateEnd);
        });
    }

    renderCaseList(filtered);
    syncCheckboxState();
}

function onDateRangeQuickChange(value) {
    const startInput = document.getElementById('uploadDateStart');
    const endInput = document.getElementById('uploadDateEnd');
    const group = document.querySelector('.date-filter-group');
    if (value === 'custom') {
        if (group) group.classList.add('has-custom');
        return;
    }
    if (group) group.classList.remove('has-custom');
    const today = new Date();
    const endStr = today.toISOString().split('T')[0];
    if (value === '7' || value === '30') {
        const start = new Date();
        start.setDate(today.getDate() - parseInt(value, 10));
        const startStr = start.toISOString().split('T')[0];
        startInput.value = startStr;
        endInput.value = endStr;
    } else {
        startInput.value = '';
        endInput.value = '';
    }
    filterCases();
}

function toggleAdvancedFilters() {
    const panel = document.getElementById('filterAdvancedPanel');
    const btn = document.getElementById('filterAdvancedToggle');
    if (!panel || !btn) return;
    const isOpen = panel.classList.toggle('show');
    btn.classList.toggle('active', isOpen);
    btn.innerHTML = isOpen
        ? '<i class="fas fa-angle-up"></i> 收起筛选'
        : '<i class="fas fa-sliders-h"></i> 高级筛选';
}

function resetAdvancedFilters() {
    document.getElementById('caseWordFilter').value = '';
    document.getElementById('handlerFilter').value = '';
    updateHandlerClearBtn();
    closeHandlerOptions();
    document.getElementById('dateRangeQuick').value = '';
    // v1.39: 重置「仅本人案件」开关
    const onlyMineEl = document.getElementById('onlyMineFilter');
    if (onlyMineEl) onlyMineEl.checked = false;
    onDateRangeQuickChange('');
    filterCases();
}

function viewCase(caseId) {
    openCaseDocuments(caseId);
}

function editCase(caseId) {
    openEditCase(caseId);
}

// ===== 复选框 / 批量选择 =====
function toggleSelectAll(checkbox) {
    const visibleCheckboxes = document.querySelectorAll('#caseListBody .case-checkbox');
    if (checkbox.checked) {
        visibleCheckboxes.forEach(cb => {
            cb.checked = true;
            selectedCaseIds.add(cb.value);
        });
    } else {
        visibleCheckboxes.forEach(cb => {
            cb.checked = false;
            selectedCaseIds.delete(cb.value);
        });
    }
    updateSelectionUI();
}

function toggleCaseSelect(caseId, checkbox) {
    if (checkbox.checked) {
        selectedCaseIds.add(caseId);
    } else {
        selectedCaseIds.delete(caseId);
    }
    updateSelectionUI();
}

function syncCheckboxState() {
    document.querySelectorAll('#caseListBody .case-checkbox').forEach(cb => {
        cb.checked = selectedCaseIds.has(cb.value);
    });
    updateSelectionUI();
}

function updateSelectionUI() {
    const count = selectedCaseIds.size;
    const bar = document.getElementById('batchActionBar');
    const countEl = document.getElementById('selectedCount');
    const deleteBtnText = document.getElementById('batchDeleteBtnText');
    const selectAllCb = document.getElementById('selectAllCheckbox');

    if (countEl) countEl.textContent = count;

    if (count > 0) {
        bar.classList.add('show');
        if (deleteBtnText) deleteBtnText.textContent = count === 1 ? '删除' : '批量删除';
    } else {
        bar.classList.remove('show');
    }

    const visibleCheckboxes = document.querySelectorAll('#caseListBody .case-checkbox');
    if (selectAllCb) {
        // v1.25: 分页后全选态仅反映「当前页是否全部勾选」，跨页勾选不影响该状态
        const allVisibleChecked = visibleCheckboxes.length > 0 && [...visibleCheckboxes].every(cb => cb.checked);
        selectAllCb.checked = allVisibleChecked;
    }
}

function clearSelection() {
    selectedCaseIds.clear();
    document.querySelectorAll('#caseListBody .case-checkbox').forEach(cb => cb.checked = false);
    const selectAllCb = document.getElementById('selectAllCheckbox');
    if (selectAllCb) selectAllCb.checked = false;
    updateSelectionUI();
}

// ===== 删除案件弹窗 =====
let caseDeleteTargetIds = [];
let pendingDeleteScope = 'all';

function getCaseDeleteTitle() {
    return caseDeleteTargetIds.length > 1
        ? `确认删除 ${caseDeleteTargetIds.length} 个案件？`
        : '确认删除该案件？';
}

function openCaseDeleteModal(ids) {
    caseDeleteTargetIds = Array.isArray(ids) ? ids : [ids];
    document.getElementById('caseDeleteTitle').textContent = getCaseDeleteTitle();
    document.getElementById('caseDeleteScopeModal').classList.add('show');
    const radio = document.querySelector('input[name="caseDeleteScope"][value="all"]');
    if (radio) radio.checked = true;
}

function closeCaseDeleteModal() {
    document.getElementById('caseDeleteScopeModal').classList.remove('show');
    caseDeleteTargetIds = [];
}

function confirmDeleteCase(caseId) {
    openCaseDeleteModal(caseId);
}

function confirmBatchDeleteCases() {
    if (selectedCaseIds.size === 0) {
        showNotification('请先勾选要删除的案件', 'warning');
        return;
    }
    openCaseDeleteModal(Array.from(selectedCaseIds));
}

function executeCaseDelete() {
    const scopeEl = document.querySelector('input[name="caseDeleteScope"]:checked');
    const scope = scopeEl ? scopeEl.value : 'all';
    pendingDeleteScope = scope;

    if (!caseDeleteTargetIds.length) {
        closeCaseDeleteModal();
        return;
    }

    const cases = getCurrentCases();
    const idsSet = new Set(caseDeleteTargetIds);
    const targetCases = cases.filter(c => idsSet.has(c.id));
    const totalMaterials = targetCases.reduce((sum, c) => sum + (c.files ? c.files.length : 0), 0);

    const scopeTextMap = {
        'all': '删除案件及全部材料（不可恢复）',
        'materialsOnly': '仅清空原始材料，保留案件记录及已生成文书',
        'caseOnly': '仅删除案件记录，保留原始材料及已生成文书'
    };
    const scopeText = scopeTextMap[scope] || scopeTextMap['all'];

    const names = targetCases.map(c => `「${c.caseName || c.caseNumber || '未命名案件'}」`).join('、');
    const text = caseDeleteTargetIds.length > 1
        ? `即将对 <strong>${caseDeleteTargetIds.length} 个案件</strong> 执行「${scopeText}」：${names}，共涉及 <strong>${totalMaterials} 个材料</strong>。删除后不可恢复，是否确认？`
        : `即将对案件 ${names} 执行「${scopeText}」，涉及 <strong>${totalMaterials} 个材料</strong>。删除后不可恢复，是否确认？`;

    document.getElementById('caseDeleteConfirmText').innerHTML = text;
    document.getElementById('caseDeleteScopeModal').classList.remove('show');
    document.getElementById('caseDeleteConfirmModal').classList.add('show');
}

function closeCaseDeleteConfirmModal() {
    document.getElementById('caseDeleteConfirmModal').classList.remove('show');
    caseDeleteTargetIds = [];
    pendingDeleteScope = 'all';
}

function doExecuteCaseDelete() {
    const scope = pendingDeleteScope || 'all';
    if (!caseDeleteTargetIds.length) {
        closeCaseDeleteConfirmModal();
        return;
    }

    const cases = getCurrentCases();
    const now = new Date().toISOString().split('T')[0];
    const idsSet = new Set(caseDeleteTargetIds);

    if (scope === 'materialsOnly') {
        cases.forEach(c => {
            if (idsSet.has(c.id)) {
                c.files = [];
                c.fileCount = 0;
                c.updatedAt = now;
            }
        });
        showNotification('已清空选中案件的原始材料，已生成文书已保留', 'success');
    } else if (scope === 'caseOnly') {
        // 软删除：仅标记 isDeleted，不从数组移除，保留 files/documents 全部字段
        // 用户侧 renderCaseList 过滤 isDeleted=true；管理后台可见且可恢复
        cases.forEach(c => {
            if (idsSet.has(c.id)) {
                c.isDeleted = true;
                c.deletedAt = now;
            }
        });
        selectedCaseIds = new Set(Array.from(selectedCaseIds).filter(id => !idsSet.has(id)));
        showNotification(`已软删除 ${caseDeleteTargetIds.length} 个案件记录，原始材料及文书已保留，管理员可在后台恢复`, 'success');
    } else {
        const remaining = cases.filter(c => !idsSet.has(c.id));
        getCurrentBusiness().cases = remaining;
        selectedCaseIds = new Set(Array.from(selectedCaseIds).filter(id => !idsSet.has(id)));
        showNotification(`已删除 ${caseDeleteTargetIds.length} 个案件`, 'success');
    }

    closeCaseDeleteConfirmModal();
    saveBusinessSystems();
    renderCaseList();
    syncCheckboxState();
}

// ===== 生成文书弹框 =====
// v1.24: 模型由 workflow 的 modelId 决定（agentflow 平台镜像），用户侧不可修改
// 按案件 + 文书类型 + 案字 + 案由 匹配 workflow 后取其 modelId
function resolveWorkflowModelForCase(caseItem, docTypeKey) {
    if (!caseItem || !docTypeKey) return DEFAULT_MODEL_ID;
    if (typeof getWorkflowModelId !== 'function') return DEFAULT_MODEL_ID;
    const _org = localStorage.getItem('currentBusiness') || 'court';
    // V1.3.22 A29: 案字优先读案件已保存的 caseWord 字段，再回退案号解析
    const _cw = getCaseWordOfCase(caseItem);
    const _cause = caseItem.cause || '';
    // 列表页快速生成固定走一步生成型 workflow（material）
    return getWorkflowModelId(_org, docTypeKey, _cw, _cause, 'material');
}

// V1.3.22 A29: 取案件案字——优先案件已保存的 caseWord 字段（补全/案号编辑后），回退案号解析
function getCaseWordOfCase(caseItem) {
    if (caseItem && caseItem.caseWord) return caseItem.caseWord;
    const org = localStorage.getItem('currentBusiness') || 'court';
    return (caseItem && typeof parseCaseWord === 'function')
        ? parseCaseWord(caseItem.caseNumber || '', org)
        : '';
}

// ===== V1.3 A27：列表页快速生成的流程取值 =====
// 复用 case-data.js 的 getWorkflowsForCase（与详情页同一口径）：仅 quick 型 + 通用兜底，
// 并按当前案件的案字 / 案由过滤。案件案字解析不出时只剩兜底 + 通用（A14 严格口径）。
// V1.3.22 A29 修订：案由、案字任一缺失 → 仅保留通用兜底流程（isGeneral），补齐后恢复完整过滤
function getQuickWorkflows(caseItem) {
    const org = localStorage.getItem('currentBusiness') || 'court';
    // V1.3.22 A29: 案字优先读案件已保存的 caseWord 字段
    const caseWord = caseItem ? getCaseWordOfCase(caseItem) : '';
    const cause = (caseItem && (caseItem.cause || '')) || '';
    let list = (typeof getWorkflowsForCase === 'function')
        ? getWorkflowsForCase(org, 'quick', caseWord, cause)
        : [];
    if (!caseWord || !cause) list = list.filter(wf => wf.isGeneral === true);
    return list;
}

// V1.3 A27: 未过滤的 quick 模式流程数（区分「没配流程」与「都被案件条件过滤掉」两种空态）
function getQuickWorkflowRawCount() {
    const org = localStorage.getItem('currentBusiness') || 'court';
    return (typeof getWorkflowsRawCount === 'function') ? getWorkflowsRawCount(org, 'quick') : 0;
}

// V1.3.29 A36: 快速生成可用的文书类型——取当前案件可用 quick 流程的 domain 并集，
// 只列确实有流程可跑的类型（具名类型按管理端顺序，通用排末位）
function getQuickAvailableDocTypes(caseItem) {
    const list = getQuickWorkflows(caseItem);
    const org = localStorage.getItem('currentBusiness') || 'court';
    let types = {};
    if (typeof getAdminDocTypes === 'function') types = getAdminDocTypes(org) || {};
    const set = {};
    list.forEach(wf => { set[wf.domain || ''] = true; });
    const out = [];
    Object.keys(types).forEach(k => { if (set[k]) out.push({ key: k, name: types[k].name || k }); });
    Object.keys(set).forEach(k => { if (k && !types[k]) out.push({ key: k, name: k }); });
    if (set['']) out.push({ key: '', name: '通用' });
    return out;
}

// V1.3.29 A36: 按当前选中文书类型过滤后的 quick 流程（类型下拉联动的最下游）
function getQuickWorkflowsOfDocType(caseItem, docTypeKey) {
    return getQuickWorkflows(caseItem).filter(wf => (wf.domain || '') === docTypeKey);
}

function openGenModal(caseId) {
    const c = getCurrentCases().find(x => x.id === caseId);
    if (!c) return;
    // v2.22: 无可用材料时拦截（任务 3.4）
    const stats = getCaseParseStats(c);
    if (stats.total === 0) {
        showNotification('请先上传材料', 'warning');
        return;
    }
    // v2.23: 解析中拦截（任务 1.2）
    if (stats.parsing > 0) {
        showNotification(`材料解析中，请稍候（剩余 ${stats.parsing} 个）`, 'warning');
        return;
    }
    if (stats.success === 0) {
        showNotification('无可用材料，请先上传并解析文件', 'warning');
        return;
    }
    // V1.3.29 A36: 先定文书类型（取第一个可用类型），再在该类型下选第一条快速生成流程
    const availTypes = getQuickAvailableDocTypes(c);
    const docType = availTypes.length ? availTypes[0].key : '';
    const quickWfs = getQuickWorkflowsOfDocType(c, docType);
    const firstWf = quickWfs[0] || null;
    quickState.workflowId = firstWf ? firstWf.id : '';
    quickState.caseId = caseId;
    // v1.24: 模型由 workflow 决定，按案件 + 文书类型 匹配
    quickState.model = resolveWorkflowModelForCase(c, docType);
    quickState.docType = docType;
    quickState.template = getFirstTemplate(docType);
    quickState.requirement = '';
    quickState.document = null;
    quickState.materialsCount = (c.files || []).length;

    document.getElementById('genModalOverlay').classList.add('show');
    document.getElementById('genModal').classList.add('show');
    renderGenModalBody();
}

function closeGenModal() {
    document.getElementById('genModalOverlay').classList.remove('show');
    document.getElementById('genModal').classList.remove('show');
}

// V1.3.29 A36: 切换文书类型 → 该类型下重选第一条流程，示例/指令/模型随之刷新
function onGenDocTypeChange(docType) {
    quickState.docType = docType || '';
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    const list = getQuickWorkflowsOfDocType(c, quickState.docType);
    quickState.workflowId = list.length ? list[0].id : '';
    quickState.template = getFirstTemplate(quickState.docType);
    quickState.requirement = '';
    // v1.24: 文书类型变化后重新计算 workflow 模型
    if (c) quickState.model = resolveWorkflowModelForCase(c, quickState.docType);
    renderGenModalBody();
}

// V1.3.30: onGenWorkflowChange 已删除——可见「生成流程」下拉移除后，流程由文书类型内部自动解析，
//   切换文书类型时由 onGenDocTypeChange 解析写入 quickState.workflowId，无需用户选择流程。

// v1.24: onGenModelChange 已废弃，模型改为只读，保留为 no-op 防止报错
function onGenModelChange(modelId) {
    // no-op: 模型由 workflow 决定，用户不可修改
}

// v2.22: Token 估算仅计算 parseStatus==='success' 的文件（部分异常不阻塞生成）
// v2.23 (任务 8.2): 前端不再做 Token 超限前置判断，保留函数避免报错
function getAllMaterialsTokens(caseItem) {
    return 0;
}

function updateGenContextHint() {
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    const hint = document.getElementById('genContextHint');
    if (!hint || !c) return;
    const stats = getCaseParseStats(c);
    // v2.23 (任务 8.2): 不再展示 Token 估算，仅展示材料解析状态
    const excludeNote = stats.error > 0
        ? `<br><span style="color:#d97706;font-size:12px;"><i class="fas fa-exclamation-triangle"></i> 已排除 ${stats.error} 个解析失败的材料，仅使用 ${stats.success} 个已解析成功的材料</span>`
        : '';
    hint.className = 'gen-context-hint ok';
    hint.innerHTML = `当前案件可用材料 ${stats.success} 份${stats.parsing > 0 ? `，${stats.parsing} 份解析中` : ''}。${excludeNote}`;
}

function renderGenModalBody() {
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    const body = document.getElementById('genModalBody');

    // v2.23 (任务 8.2): 移除 Token 超限前置判断，始终显示配置区
    let configHtml = '';
    let elementHintHtml = '';
    try {
        configHtml = buildGenConfigHtml();
    } catch (e) { configHtml = ''; }
    try {
        elementHintHtml = (typeof buildGenElementHintHtml === 'function') ? buildGenElementHintHtml(c) : '';
    } catch (e) { elementHintHtml = ''; }

    body.innerHTML = `
        <div class="gen-context-hint ok" id="genContextHint"></div>

        ${elementHintHtml}

        ${configHtml}
    `;

    updateGenModalFooter(false);
    updateGenContextHint();
    // V1.3.22 A29: 案由/案字两列常显（替代 v1.45 案件阶段选择行），渲染后刷新「开始生成」按钮状态
    updateGenModalStartBtnState();

    try { renderReqTemplates('genReqTemplates', quickState.docType, 'genRequirement'); } catch (e) {}
}

function buildGenElementHintHtml(caseItem) {
    // v1.47: 列表页弹框不再显示要件提示条，要件确认统一在详情页弹框完成
    return '';
}

function buildGenConfigHtml() {
    // V1.3.29 A36: 示例按文书类型取「该类型 + 通用」，我的示例平铺在后
    const org = localStorage.getItem('currentBusiness') || 'court';
    const stdTpls = (typeof getTemplatesByDocType === 'function') ? getTemplatesByDocType(org, quickState.docType) : [];
    // V1.3.30: 我的示例按所选文书类型过滤（含通用项）
    const myTpls = (typeof getMyDocTemplatesFlat === 'function')
        ? (typeof filterMineByDocType === 'function' ? filterMineByDocType(getMyDocTemplatesFlat(org), quickState.docType) : getMyDocTemplatesFlat(org))
        : [];
    // V1.3.29 A36: 首项为「文书类型」下拉，其后再选「生成流程」——先定产出什么文书，再定怎么生成
    const c0 = getCurrentCases().find(x => x.id === quickState.caseId);
    const availTypes = getQuickAvailableDocTypes(c0);
    if (!availTypes.some(t => t.key === quickState.docType)) {
        quickState.docType = availTypes.length ? availTypes[0].key : '';
    }
    const dtSelectHtml = availTypes.length
        ? availTypes.map(t => `<option value="${t.key}" ${t.key === quickState.docType ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')
        : '<option value="">暂无可用文书类型</option>';
    const quickWfs = getQuickWorkflowsOfDocType(c0, quickState.docType);
    // V1.3.30: 可见「生成流程」下拉已移除——后台（文书类型 + 生成方式 + 案字/案由）唯一确定流程，
    //   选定文书类型后流程已唯一，此处仅内部确认 workflowId 仍有效（失效则回落首条），不再渲染下拉。
    let wfHintHtml = '';
    if (!quickWfs.length) {
        quickState.workflowId = '';
        wfHintHtml = getQuickWorkflowRawCount() > 0
            ? '当前案件的案号/案由没有匹配的快速生成流程。请补全案件案号，或在管理后台配置不限制案字案由的流程'
            : '当前业务系统暂无可用快速生成流程，请先在管理后台「文书流程管理」中配置';
    } else if (!quickWfs.some(wf => wf.id === quickState.workflowId)) {
        quickState.workflowId = quickWfs[0].id;
    }
    let stdOpts = [], myOpts = [];
    const optHtml = (k, name) => `<option value="${k}" ${k === quickState.template ? 'selected' : ''}>${escapeHtml(name)}</option>`;
    stdTpls.forEach(t => stdOpts.push(optHtml(t.key, t.name)));
    myTpls.forEach(t => myOpts.push(optHtml(t.key, t.name)));
    let templateSelectHtml;
    if (stdOpts.length && myOpts.length) {
        templateSelectHtml = `<optgroup label="标准示例">${stdOpts.join('')}</optgroup><optgroup label="我的示例">${myOpts.join('')}</optgroup>`;
    } else if (stdOpts.length) {
        templateSelectHtml = stdOpts.join('');
    } else if (myOpts.length) {
        templateSelectHtml = `<optgroup label="我的示例">${myOpts.join('')}</optgroup>`;
    } else {
        templateSelectHtml = `<option value="">暂无可用示例</option>`;
    }

    // V1.3.22 A29: 案由/案字两列常显（置于生成流程之前，流程选项随两属性联动）
    const caseInfoRowHtml = buildGenCaseInfoRowHtml();

    return `
        <div class="gen-form-group">
            <label class="gen-form-label">文书类型</label>
            <select class="gen-form-select" id="genDocType" onchange="onGenDocTypeChange(this.value)" ${availTypes.length ? '' : 'disabled'}>
                ${dtSelectHtml}
            </select>
        </div>

        ${caseInfoRowHtml}

        ${wfHintHtml ? `<div class="gen-form-hint" style="margin-top:6px;font-size:12px;color:var(--text-muted);font-style:italic;">${wfHintHtml}</div>` : ''}

        <div class="gen-form-group">
            <label class="gen-form-label">文书示例</label>
            <select class="gen-form-select" id="genTemplate" onchange="quickState.template=this.value">
                ${templateSelectHtml}
            </select>
        </div>

        <div class="gen-form-group">
            <label class="gen-form-label">指令</label>
            <div id="genReqTemplates" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;"></div>
            <textarea class="gen-form-textarea" id="genRequirement"
                      placeholder="可选：描述特殊要求或关注点，帮助系统更好理解需求"
                      onchange="quickState.requirement=this.value">${escapeHtml(quickState.requirement || '')}</textarea>
        </div>
    `;
}

// V1.3.22 A29: 案由/案字两列常显（替代 v1.45 案件阶段选择行）
// 有值 → 值 + 「来自案件信息」标签（只读展示）；缺失 → 下拉补选；任一缺失时流程下拉仅剩通用兜底
function buildGenCaseInfoRowHtml() {
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    if (!c) return '';
    const org = localStorage.getItem('currentBusiness') || 'court';
    const words = (typeof caseWordListByOrg !== 'undefined' && caseWordListByOrg[org]) || [];
    const cause = c.cause || '';
    const word = getCaseWordOfCase(c);
    const causeCell = cause
        ? `<div class="gen-caseinfo-value">${escapeHtml(cause)}<span class="gen-caseinfo-src">来自案件信息</span></div>`
        : `<select class="gen-form-select" id="genCause" onchange="onGenCaseInfoSelect('cause', this.value)"><option value="">请选择案由</option>${buildCauseOptionsHtml()}</select>
           <div class="gen-caseinfo-hint">本案未识别出案由，请选择</div>`;
    const wordCell = word
        ? `<div class="gen-caseinfo-value">${escapeHtml(word)}<span class="gen-caseinfo-src">来自案件信息</span></div>`
        : (words.length > 0
            ? `<select class="gen-form-select" id="genCaseWord" onchange="onGenCaseInfoSelect('word', this.value)">
                <option value="">请选择案字</option>
                ${words.map(w => `<option value="${escapeHtml(w)}">${escapeHtml(w)}</option>`).join('')}
               </select>
               <div class="gen-caseinfo-hint">本案未识别出案字，请选择</div>`
            : `<div class="gen-caseinfo-value gen-caseinfo-empty">—</div>`);
    return `
        <div class="gen-form-group">
            <div class="gen-caseinfo-grid">
                <div class="gen-caseinfo-cell">
                    <label class="gen-form-label">案由</label>
                    ${causeCell}
                </div>
                <div class="gen-caseinfo-cell">
                    <label class="gen-form-label">案字</label>
                    ${wordCell}
                </div>
            </div>
        </div>`;
}

// V1.3.22 A29: 构建案由下拉选项（optgroup=案由分类；组名与叶子均可选，叶子加缩进前缀）
function buildCauseOptionsHtml() {
    const org = localStorage.getItem('currentBusiness') || 'court';
    const tree = (typeof causeTreeDataByOrg !== 'undefined' && causeTreeDataByOrg[org]) || [];
    let html = '';
    tree.forEach(cat => {
        let inner = '';
        (cat.children || []).forEach(child => {
            if (typeof child === 'string') {
                inner += `<option value="${escapeHtml(child)}">${escapeHtml(child)}</option>`;
            } else if (child && typeof child === 'object') {
                inner += `<option value="${escapeHtml(child.name)}">${escapeHtml(child.name)}</option>`;
                (child.children || []).forEach(leaf => {
                    inner += `<option value="${escapeHtml(leaf)}">　└ ${escapeHtml(leaf)}</option>`;
                });
            }
        });
        if (inner) html += `<optgroup label="${escapeHtml(cat.name)}">${inner}</optgroup>`;
    });
    return html;
}

// V1.3.22 A29: 快速生成弹框 - 案由/案字补全选择（缺失列下拉选中后回写并重渲染）
function onGenCaseInfoSelect(field, val) {
    if (!val) return;
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    if (!c) return;
    if (field === 'cause') c.cause = val;
    if (field === 'word') c.caseWord = val;
    c.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    // V1.3.29 A36: 补全后按新案由/案字重算可用类型；类型失效则回落第一个，再在该类型下重选流程
    const availTypes = getQuickAvailableDocTypes(c);
    if (!availTypes.some(t => t.key === quickState.docType)) {
        quickState.docType = availTypes.length ? availTypes[0].key : '';
    }
    const quickWfs = getQuickWorkflowsOfDocType(c, quickState.docType);
    if (!quickWfs.some(wf => wf.id === quickState.workflowId)) {
        quickState.workflowId = quickWfs.length ? quickWfs[0].id : '';
        quickState.template = getFirstTemplate(quickState.docType);
        quickState.model = resolveWorkflowModelForCase(c, quickState.docType);
    }
    showNotification(field === 'cause' ? '案由已补全' : '案字已补全', 'success');
    renderGenModalBody();
}

// V1.3.22 A29 修订: 案由/案字缺失时流程下拉仅剩通用兜底仍可生成，不再强制禁用开始按钮
function updateGenModalStartBtnState() {
    const btn = document.getElementById('genModalStartBtn');
    if (!btn) return;
    btn.disabled = false;
}

function updateGenModalFooter(exceeded) {
    const btn = document.getElementById('genModalStartBtn');
    if (!btn) return;
    if (exceeded) {
        btn.innerHTML = '<i class="fas fa-arrow-right"></i> 前往案件详情页配置';
        btn.setAttribute('onclick', 'goToCaseFilesForGen()');
    } else {
        btn.innerHTML = '<i class="fas fa-magic"></i> 开始生成';
        btn.setAttribute('onclick', 'startQuickGen()');
    }
}

function startQuickGen() {
    // V1.3.30: 文书类型下拉存在、流程由类型内部解析；workflowId 为空仅发生在该类型下无可用流程的异常态
    if (!quickState.workflowId) {
        showNotification('当前文书类型下暂无可用生成流程，请补全案件案由/案字或切换文书类型', 'warning');
        return;
    }
    // V1.3.22 A29 修订: 案由/案字缺失时流程下拉仅剩通用兜底，兜底流程可直接生成，不再强制补全
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    if (!c) return;
    // v2.23 (任务 8.2): 移除 Token 超限前置判断，直接跳转详情页生成

    // 跳转案件详情页，默认使用全部材料并自动触发生成，与详情页配置生成文书的体验统一
    closeGenModal();
    // v2.23 (任务 9.1): 配置写入 sessionStorage，详情页读取后预填并清除
    const genConfig = {
        caseId: quickState.caseId,
        docType: quickState.docType,
        template: quickState.template,
        requirement: quickState.requirement || '',
        autoGen: true,
        autoIntroduceElements: quickState.docType === 'judgment'
    };
    sessionStorage.setItem('listGenConfig', JSON.stringify(genConfig));
    window.location.href = `case-files.html?caseId=${encodeURIComponent(quickState.caseId)}`;
}

function goToCaseFilesForGen() {
    closeGenModal();
    window.location.href = `case-files.html?caseId=${encodeURIComponent(quickState.caseId)}`;
}

function generateQuickDoc() {
    const c = getCurrentCases().find(x => x.id === quickState.caseId);
    const current = getCurrentBusiness();
    const templates = getCurrentTemplates();
    const typeName = getCurrentDocTypes()[quickState.docType]?.name || '法律文书';
    const templateName = getTemplateName(templates[quickState.template]) || typeName;
    const labels = current.partiesLabels;
    
    let content = '';
    if (currentBusiness === 'court') {
        content = '<div style="font-family:\'SimSun\',serif;line-height:2;text-align:justify;">\n<h2 style="text-align:center;font-size:20pt;font-weight:bold;margin-bottom:24px;">' + templateName + '</h2>\n<p style="text-align:center;margin-bottom:18px;">' + c.caseNumber + '</p>\n<p style="text-indent:2em;margin-bottom:10px;"><strong>' + labels[0] + '：</strong>' + c.partyA + '。</p>\n<p style="text-indent:2em;margin-bottom:10px;"><strong>' + labels[1] + '：</strong>' + c.partyB + '。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">一、案件由来和审理经过</h3>\n<p style="text-indent:2em;margin-bottom:10px;">' + labels[0] + '诉' + labels[1] + c.cause + '一案，本院立案后依法公开开庭进行了审理。本案现已审理终结。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">二、' + labels[0] + '诉称</h3>\n<p style="text-indent:2em;margin-bottom:10px;">' + labels[0] + '向本院提出诉讼请求，要求' + labels[1] + '承担相应责任。事实和理由：' + (quickState.requirement || '详见起诉状及相关证据材料。') + '</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">三、本院查明的事实</h3>\n<p style="text-indent:2em;margin-bottom:10px;">本院经审理认定事实如下：根据当事人陈述及经审查确认的证据，本院查明案件事实清楚，证据确实充分。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">四、本院认为</h3>\n<p style="text-indent:2em;margin-bottom:10px;">根据相关法律规定，结合本案查明的事实，本院认为' + labels[0] + '诉请于法有据，应予支持。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">五、判决结果</h3>\n<p style="text-indent:2em;margin-bottom:10px;">依照相关法律规定，判决如下：</p>\n<p style="text-indent:2em;margin-bottom:10px;">一、' + labels[1] + '于本判决生效之日起十日内履行相应义务；</p>\n<p style="text-indent:2em;margin-bottom:10px;">二、驳回' + labels[0] + '的其他诉讼请求。</p>\n<p style="text-indent:2em;margin-bottom:20px;">如不服本判决，可在判决书送达之日起十五日内提起上诉。</p>\n<p style="text-align:right;margin-bottom:8px;">审　判　长　' + c.handler.replace('法官', '') + '</p>\n<p style="text-align:right;margin-bottom:20px;">二〇二六年七月二日</p>\n</div>';
    } else if (currentBusiness === 'procuratorate') {
        content = '<div style="font-family:\'SimSun\',serif;line-height:2;text-align:justify;">\n<h2 style="text-align:center;font-size:20pt;font-weight:bold;margin-bottom:24px;">' + templateName + '</h2>\n<p style="text-align:center;margin-bottom:18px;">' + c.caseNumber + '</p>\n<p style="text-indent:2em;margin-bottom:10px;"><strong>' + labels[0] + '：</strong>' + c.partyA + '。</p>\n<p style="text-indent:2em;margin-bottom:10px;"><strong>' + labels[1] + '：</strong>' + c.partyB + '。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">一、案件来源</h3>\n<p style="text-indent:2em;margin-bottom:10px;">本案由公安机关侦查终结，以' + labels[0] + '涉嫌' + c.cause + '，于近日移送本院审查起诉。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">二、审查认定的事实</h3>\n<p style="text-indent:2em;margin-bottom:10px;">经依法审查查明：' + labels[0] + '实施了' + c.cause + '行为，事实清楚，证据确实充分。' + (quickState.requirement || '具体事实详见侦查卷宗。') + '</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">三、处理意见</h3>\n<p style="text-indent:2em;margin-bottom:10px;">本院认为，' + labels[0] + '的行为已触犯《中华人民共和国刑法》相关规定，犯罪事实清楚，证据确实充分，应当以' + c.cause + '追究其刑事责任。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">四、决定事项</h3>\n<p style="text-indent:2em;margin-bottom:10px;">根据审查情况，本院决定依法提起公诉。</p>\n<p style="text-align:right;margin-bottom:8px;">' + c.handler + '</p>\n<p style="text-align:right;margin-bottom:20px;">二〇二六年七月二日</p>\n</div>';
    } else {
        content = '<div style="font-family:\'SimSun\',serif;line-height:2;text-align:justify;">\n<h2 style="text-align:center;font-size:20pt;font-weight:bold;margin-bottom:24px;">' + templateName + '</h2>\n<p style="text-align:center;margin-bottom:18px;">' + c.caseNumber + '</p>\n<p style="text-indent:2em;margin-bottom:10px;"><strong>' + labels[0] + '：</strong>' + c.partyA + '。</p>\n<p style="text-indent:2em;margin-bottom:10px;"><strong>' + labels[1] + '：</strong>' + c.partyB + '。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">一、调解请求</h3>\n<p style="text-indent:2em;margin-bottom:10px;">' + labels[0] + '因' + c.cause + '与' + labels[1] + '发生争议，向本调解委员会申请调解。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">二、争议事实</h3>\n<p style="text-indent:2em;margin-bottom:10px;">经调解委员会调查核实，双方当事人就' + c.cause + '事项存在争议。' + (quickState.requirement || '具体事实详见调解申请书及相关材料。') + '</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">三、调解结果</h3>\n<p style="text-indent:2em;margin-bottom:10px;">经双方当事人自愿协商，达成如下协议：双方同意通过友好协商方式解决争议，' + labels[1] + '同意向' + labels[0] + '作出相应补偿。</p>\n<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">四、协议履行</h3>\n<p style="text-indent:2em;margin-bottom:10px;">本协议自双方签字之日起生效，双方应按照协议内容履行各自义务。</p>\n<p style="text-align:right;margin-bottom:8px;">调　解　员　' + c.handler.replace('调解员', '') + '</p>\n<p style="text-align:right;margin-bottom:20px;">二〇二六年七月二日</p>\n</div>';
    }
    
    quickState.document = {
        id: `doc_${Date.now()}`,
        title: current.docTitlePrefix + ' ' + templateName,
        docType: quickState.docType,
        template: quickState.template,
        wordCount: Math.round(1500 + Math.random() * 1000),
        createdAt: new Date().toISOString().split('T')[0],
        versions: [{
            type: 'original',
            content: content,
            createdAt: new Date().toISOString().split('T')[0]
        }]
    };
}

function getDocumentContent(doc, type) {
    if (!doc) return '';
    if (doc.versions && doc.versions.length) {
        const version = doc.versions.find(v => v.type === type) || doc.versions[doc.versions.length - 1];
        return version.content || '';
    }
    return doc.content || '';
}

function openDocumentPreviewWindow(doc, caseId, versionType) {
    const content = getDocumentContent(doc, versionType);
    const previewWin = window.open('', '_blank', 'width=900,height=800,menubar=no,toolbar=no');
    if (!previewWin) {
        showNotification('浏览器弹窗被拦截，请允许弹窗后重试', 'error');
        return;
    }
    const caseInfo = caseId ? findCaseById(caseId)?.caseItem : null;
    const caseNo = caseInfo ? caseInfo.caseNumber : '';
    const causeName = caseInfo ? caseInfo.cause : '';
    previewWin.document.write('<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>' + doc.title + ' - 文书预览</title>\n    <style>\n        body { font-family: "Noto Serif SC", "SimSun", serif; margin: 0; padding: 40px; background: #f5f5f5; }\n        .preview-container { max-width: 800px; margin: 0 auto; background: white; padding: 50px 60px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }\n        .preview-header { text-align: center; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 2px solid #333; }\n        .preview-title { font-size: 22px; font-weight: 700; margin: 0 0 10px; color: #1a1a1a; }\n        .preview-meta { font-size: 14px; color: #666; }\n        .preview-content { font-size: 16px; line-height: 1.8; color: #333; }\n        .preview-content p { margin: 1em 0; text-indent: 2em; }\n        .preview-content h2 { font-size: 18px; font-weight: 600; margin: 2em 0 1em; color: #1a1a1a; }\n        .preview-content h3 { font-size: 16px; font-weight: 600; margin: 1.5em 0 0.8em; color: #1a1a1a; }\n        .preview-content strong { font-weight: 600; }\n        .preview-content .align-center { text-align: center; }\n        .preview-footer { margin-top: 60px; text-align: right; font-size: 14px; color: #666; }\n        @media print {\n            body { background: white; padding: 0; }\n            .preview-container { box-shadow: none; padding: 20px; }\n        }\n    </style>\n</head>\n<body>\n    <div class="preview-container">\n        <div class="preview-header">\n            <div class="preview-title">' + doc.title + '</div>\n            <div class="preview-meta">' + caseNo + ' · ' + causeName + '</div>\n        </div>\n        <div class="preview-content">' + content + '</div>\n        <div class="preview-footer">文书生成时间：' + new Date().toLocaleString() + '</div>\n    </div>\n</body>\n</html>');
    previewWin.document.close();
}

function saveQuickDocument() {
    if (!quickState.document || !quickState.caseId) return null;
    const cases = getCurrentCases();
    const caseItem = cases.find(c => c.id === quickState.caseId);
    if (!caseItem) return null;
    // v1.37: 调用统一版本管理工具（任务 4.2）
    const content = quickState.document.versions?.[0]?.content || '';
    const successMaterialIds = (caseItem.files || [])
        .filter(f => getParseStatus(f) === 'success').map(f => f.id);
    const savedVersion = addDocumentVersion(caseItem.id, {
        type: 'original',
        genMethod: 'material',
        statGenMethod: 'quick',  // V1.3.34: 仅用于统计采集（不落库），区分列表页快速生成
        source: 'ai',
        content,
        createdBy: getCurrentUserName(),
        config: {
            docType: quickState.docType,
            template: quickState.template,
            prompt: quickState.requirement || '',
            modelId: quickState.model,
            materialIds: successMaterialIds,
            materialTokens: getAllMaterialsTokens(caseItem)
        }
    });
    addHistoryTask({
        type: 'generate',
        caseId: caseItem.id,
        caseName: caseItem.caseName || caseItem.caseNumber,
        docId: savedVersion ? `doc_${quickState.docType}_${caseItem.id}` : '',
        docTitle: quickState.document.title
    });
    return savedVersion;
}

// ===== 批量生成（全屏面板） =====
// v1.37: 批量生成 mock 文书内容（任务 4.2）
function buildBatchMockContent(c, docType, template, requirement) {
    const labels = getCurrentBusiness().partiesLabels;
    const docTypes = getCurrentDocTypes();
    const docTypeName = docTypes[docType]?.name || '法律文书';
    const templates = getDocTypeTemplates(docType);
    const templateName = getTemplateName(templates[template]) || docTypeName;
    const reqHint = requirement ? `<p style="text-indent:2em;margin-bottom:10px;">生成需求：${requirement}</p>` : '';
    return `<div style="font-family:'SimSun',serif;line-height:2;text-align:justify;">
<h2 style="text-align:center;font-size:20pt;font-weight:bold;margin-bottom:24px;">${templateName}</h2>
<p style="text-align:center;margin-bottom:18px;">${c.caseNumber || ''}</p>
<p style="text-indent:2em;margin-bottom:10px;"><strong>${labels[0]}：</strong>${c.partyA || '-'}。</p>
<p style="text-indent:2em;margin-bottom:10px;"><strong>${labels[1]}：</strong>${c.partyB || '-'}。</p>
<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">一、案件事实</h3>
<p style="text-indent:2em;margin-bottom:10px;">经审理查明：${c.caseName || ''}（${c.cause || '-'}）一案，事实清楚，证据确实充分。</p>
${reqHint}
<h3 style="font-size:13pt;margin:20px 0 12px;font-weight:bold;">二、处理意见</h3>
<p style="text-indent:2em;margin-bottom:10px;">根据相关法律规定，结合本案查明的事实，依法作出如下处理。</p>
<p style="text-align:right;margin-bottom:8px;">${c.handler || ''}</p>
<p style="text-align:right;margin-bottom:20px;">${new Date().toLocaleDateString('zh-CN')}</p>
</div>`;
}

function openBatchFullscreen() {
    if (selectedCaseIds.size === 0) {
        showNotification('请先勾选要批量处理的案件', 'warning');
        return;
    }
    document.getElementById('batchFullscreen').classList.add('show');
    const firstDocType = getFirstDocType();
    batchState.docType = firstDocType;
    batchState.template = getFirstTemplate(firstDocType);
    batchState.results = [];
    batchState.totalElapsed = 0;
    batchState.completedCount = 0;
    batchState.failedCount = 0;
    renderBatchConfig();
}

function closeBatchFullscreen() {
    if (batchState.timerInterval) {
        if (!confirm('批量任务正在执行，离开将停止。确定返回吗？')) return;
        stopBatchTimer();
    }
    document.getElementById('batchFullscreen').classList.remove('show');
}

function renderBatchConfig() {
    const selectedCases = getCurrentCases().filter(c => selectedCaseIds.has(c.id));
    const current = getCurrentBusiness();
    const docTypes = getCurrentDocTypes();
    // V1.3.29 A36: 批量生成同样按「该类型 + 通用」取系统预设示例，我的示例平铺在后
    const batchOrg = localStorage.getItem('currentBusiness') || 'court';
    const batchStdTpls = (typeof getTemplatesByDocType === 'function') ? getTemplatesByDocType(batchOrg, batchState.docType) : [];
    // V1.3.30: 我的示例按所选文书类型过滤（含通用项）
    const batchMyTpls = (typeof getMyDocTemplatesFlat === 'function')
        ? (typeof filterMineByDocType === 'function' ? filterMineByDocType(getMyDocTemplatesFlat(batchOrg), batchState.docType) : getMyDocTemplatesFlat(batchOrg))
        : [];
    const container = document.getElementById('batchFsContainer');
    const docTypeOptions = Object.entries(docTypes)
        .map(([k, v]) => '<option value="' + k + '" ' + (k === batchState.docType ? 'selected' : '') + '>' + v.name + '</option>')
        .join('');
    // v1.24: 模板按来源分组（标准 / 我的）
    const stdOpts = [], myOpts = [];
    const batchOpt = (k, name) => '<option value="' + k + '" ' + (k === batchState.template ? 'selected' : '') + '>' + escapeHtml(name) + '</option>';
    batchStdTpls.forEach(t => stdOpts.push(batchOpt(t.key, t.name)));
    batchMyTpls.forEach(t => myOpts.push(batchOpt(t.key, t.name)));
    let batchTemplateSelectHtml;
    if (stdOpts.length && myOpts.length) {
        batchTemplateSelectHtml = '<optgroup label="标准示例">' + stdOpts.join('') + '</optgroup><optgroup label="我的示例">' + myOpts.join('') + '</optgroup>';
    } else if (stdOpts.length) {
        batchTemplateSelectHtml = stdOpts.join('');
    } else if (myOpts.length) {
        batchTemplateSelectHtml = '<optgroup label="我的示例">' + myOpts.join('') + '</optgroup>';
    } else {
        batchTemplateSelectHtml = '<option value="">暂无可用示例</option>';
    }
    const labels = current.partiesLabels;

    // v2.22: 解析预检改用 parseStatus，区分"部分异常"（可生成）与"全部异常"（无法生成）
    const partialErrorCases = selectedCases.filter(c => {
        const s = getCaseParseStats(c);
        return s.error > 0 && s.success > 0;
    });
    const noAvailableCases = selectedCases.filter(c => {
        const s = getCaseParseStats(c);
        return s.total > 0 && s.success === 0;
    });
    const hasOcrWarning = partialErrorCases.length > 0;
    const ocrWarningHtml = hasOcrWarning ? `
        <div class="batch-ocr-warning" style="margin:0 0 16px;padding:14px 16px;background:#fefce8;border:1px solid #fde68a;border-radius:10px;">
            <div style="display:flex;align-items:flex-start;gap:8px;margin-bottom:10px;">
                <i class="fas fa-exclamation-triangle" style="color:#d97706;margin-top:2px;"></i>
                <div style="flex:1;">
                    <div style="font-size:13px;font-weight:600;color:#92400e;margin-bottom:4px;">${partialErrorCases.length} 个案件存在部分解析失败的材料</div>
                    <div style="font-size:12px;color:#a16207;line-height:1.5;">${partialErrorCases.map(c => c.caseName || c.caseNumber).join('、')}</div>
                </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="batch-ocr-btn ${batchState.ocrStrategy === 'skip' ? 'active' : ''}" onclick="setOcrStrategy('skip')" style="padding:6px 14px;border-radius:6px;font-size:12px;font-weight:500;cursor:pointer;border:1px solid ${batchState.ocrStrategy === 'skip' ? '#d97706' : '#e2e8f0'};background:${batchState.ocrStrategy === 'skip' ? '#fef3c7' : '#fff'};color:${batchState.ocrStrategy === 'skip' ? '#92400e' : '#64748b'};">
                    <i class="fas fa-forward"></i> 跳过异常案件
                </button>
                <button class="batch-ocr-btn ${batchState.ocrStrategy === 'partial' ? 'active' : ''}" onclick="setOcrStrategy('partial')" style="padding:6px 14px;border-radius:6px;font-size:12px;font-weight:500;cursor:pointer;border:1px solid ${batchState.ocrStrategy === 'partial' ? '#d97706' : '#e2e8f0'};background:${batchState.ocrStrategy === 'partial' ? '#fef3c7' : '#fff'};color:${batchState.ocrStrategy === 'partial' ? '#92400e' : '#64748b'};">
                    <i class="fas fa-file-alt"></i> 仅用已识别材料生成
                </button>
            </div>
        </div>
    ` : '';
    const noAvailableHtml = noAvailableCases.length > 0 ? `
        <div style="margin:0 0 16px;padding:14px 16px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;">
            <div style="display:flex;align-items:flex-start;gap:8px;">
                <i class="fas fa-ban" style="color:#dc2626;margin-top:2px;"></i>
                <div style="flex:1;">
                    <div style="font-size:13px;font-weight:600;color:#991b1b;margin-bottom:4px;">${noAvailableCases.length} 个案件无可用材料（全部解析失败），将被自动跳过</div>
                    <div style="font-size:12px;color:#b91c1c;line-height:1.5;">${noAvailableCases.map(c => c.caseName || c.caseNumber).join('、')}</div>
                </div>
            </div>
        </div>
    ` : '';
    
    container.innerHTML = `
        <div class="batch-fs-section">
            <div class="batch-fs-section-title"><i class="fas fa-tasks"></i> 已选案件清单（${selectedCases.length}）</div>
            <div class="batch-selected-list" id="batchSelectedList">
                ${selectedCases.map(c => {
                    const s = getCaseParseStats(c);
                    const partialErr = s.error > 0 && s.success > 0;
                    const noAvail = s.total > 0 && s.success === 0;
                    const badge = noAvail
                        ? ' <span style="display:inline-block;padding:1px 6px;background:#fee2e2;color:#991b1b;border-radius:4px;font-size:11px;font-weight:500;margin-left:6px;">无可用材料</span>'
                        : (partialErr ? ' <span style="display:inline-block;padding:1px 6px;background:#fef3c7;color:#92400e;border-radius:4px;font-size:11px;font-weight:500;margin-left:6px;">解析异常</span>' : '');
                    return `
                    <div class="batch-selected-item" data-case-id="${c.id}">
                        <div class="info">
                            <div class="case-no">${c.caseName || c.caseNumber}${badge}</div>
                            <div class="case-meta">${c.caseNumber} · ${c.cause}</div>
                        </div>
                        <button class="batch-remove-btn" onclick="removeBatchCase('${c.id}')" title="移除">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    `;
                }).join('')}
            </div>
        </div>

        ${ocrWarningHtml}

        ${noAvailableHtml}

        <div class="batch-fs-section">
            <div class="batch-fs-section-title"><i class="fas fa-cog"></i> 批量生成配置</div>
            <div class="batch-fs-config">
                <div>
                    <label class="drawer-form-label">文书类型</label>
                    <select class="drawer-form-select" onchange="onBatchDocTypeChange(this.value)">
                        ${docTypeOptions}
                    </select>
                </div>
                <div>
                    <label class="drawer-form-label">文书示例</label>
                    <select class="drawer-form-select" id="batchTemplate" onchange="batchState.template=this.value">
                        ${batchTemplateSelectHtml}
                    </select>
                </div>
                <div class="batch-mode-info">
                    <i class="fas fa-info-circle"></i>
                    <span>批量生成使用材料生成方式。若某案件材料量过大导致 Workflow 超限，该案件将标记为失败，可在批量任务面板点击"进入详情页处理"改用分步生成。</span>
                </div>
                <div class="full">
                    <label class="drawer-form-label">指令</label>
                    <div id="batchReqTemplates" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;"></div>
                    <textarea class="drawer-form-textarea" id="batchRequirement"
                              placeholder="可选：描述特殊要求或关注点，帮助系统更好理解需求"
                              onchange="batchState.requirement=this.value"></textarea>
                </div>
            </div>
        </div>

        <button class="batch-fs-start-btn" id="batchStartBtn" onclick="startBatchExec()" ${selectedCases.length === 0 ? 'disabled' : ''}>
            <i class="fas fa-rocket"></i> 开始批量生成（后台执行）
        </button>

        <div style="margin-top:16px;padding:14px;background:#fff7ed;border-radius:10px;font-size:12px;color:#9a3412;line-height:1.65;">
            <i class="fas fa-info-circle"></i> 批量任务将串行执行，您可以等待完成或返回案件列表处理其他事务。完成后可统一下载。
        </div>
    `;

    // 渲染指令内置模板标签
    renderReqTemplates('batchReqTemplates', batchState.docType, 'batchRequirement');
}

function onBatchDocTypeChange(docType) {
    batchState.docType = docType;
    batchState.template = getFirstTemplate(docType);
    batchState.requirement = '';  // 切换文书类型时清空指令
    renderBatchConfig();
}

function removeBatchCase(caseId) {
    selectedCaseIds.delete(caseId);
    const cb = document.querySelector('#caseListBody .case-checkbox[value="' + caseId + '"]');
    if (cb) cb.checked = false;
    updateSelectionUI();
    if (selectedCaseIds.size === 0) {
        document.getElementById('batchFsContainer').innerHTML = `
            <div class="batch-empty-tip">
                <i class="fas fa-inbox"></i>
                <div style="font-size:16px;font-weight:500;margin-bottom:6px;color:var(--text-secondary);">没有已选案件</div>
                <div style="font-size:13px;">请返回案件列表勾选案件后再进行批量生成</div>
            </div>
        `;
        const startBtn = document.getElementById('batchStartBtn');
        if (startBtn) startBtn.disabled = true;
    } else {
        renderBatchConfig();
    }
}

function startBatchExec() {
    if (!batchState.docType) {
        showNotification('请选择文书类型', 'warning');
        return;
    }
    if (selectedCaseIds.size === 0) return;

    // v2.25 (任务 8.2): 批量生成不再做前端 Token/字数超限预检，统一交给 workflow 执行后返回结果；
    // 无可用材料等失败场景由 runBatchAsync 处理，确保生成结果明细始终有数据可展示。

    // v2.23 (任务 6.3): 批量文书队列限制检查
    const limit = getBatchQueueLimit();
    const running = getBatchQueueRunningCount();
    const submitCount = selectedCaseIds.size;
    if (submitCount + running > limit) {
        const remain = Math.max(0, limit - running);
        showNotification(`批量文书队列已满，当前剩余 ${remain} 个位置，请减少提交数量或稍后再试`, 'warning');
        return;
    }

    const selectedArr = Array.from(selectedCaseIds);
    batchState.results = selectedArr.map(caseId => ({ caseId, status: 'pending', duration: 0, wordCount: 0 }));
    batchState.completedCount = 0;
    batchState.failedCount = 0;
    batchState.totalElapsed = 0;

    // v2.23 (任务 9.2): 异步队列模式——进入全屏进度页实时展示生成过程
    const taskId = `batch_${Date.now()}`;
    addBatchQueueTask({
        id: taskId,
        caseIds: selectedArr,
        docType: batchState.docType,
        template: batchState.template,
        requirement: batchState.requirement || '',
        status: 'running',
        progress: 0,
        total: selectedArr.length,
        success: 0,
        failed: 0,
        createdAt: new Date().toISOString()
    });

    renderBatchRunning();
    startBatchTimer();
    updateBatchTaskBadge();

    // 异步执行批量生成
    runBatchAsync(taskId).catch(err => console.error('[batch] runBatchAsync error', err));
}

function renderBatchRunning() {
    const container = document.getElementById('batchFsContainer');
    if (!container) return;
    const results = Array.isArray(batchState.results) ? batchState.results : [];
    container.innerHTML = `
        <div class="batch-running-header">
            <div class="batch-running-left">
                <div class="batch-running-icon"><i class="fas fa-cogs"></i></div>
                <div class="batch-running-info">
                    <h3>批量生成进行中...</h3>
                    <p id="batchProgressText">正在处理 0/${results.length} 个案件</p>
                </div>
            </div>
            <div class="batch-running-right">
                <div class="batch-running-time" id="batchElapsedTime">00:00</div>
                <div class="batch-running-label">已用时</div>
            </div>
        </div>
        <div class="batch-queue" id="batchQueueList">
            ${results.map((r, i) => renderBatchItem(r, i)).join('')}
        </div>
    `;
}

function renderBatchItem(result, idx) {
    const statusMap = {
        done: { cls: 'done', icon: '✓', text: '已完成', actionCls: 'done' },
        failed: { cls: 'failed', icon: '!', text: '生成失败', actionCls: 'failed' },
        current: { cls: 'current', icon: '<i class="fas fa-spinner"></i>', text: '生成中...', actionCls: 'current' },
        pending: { cls: 'pending', icon: (idx + 1), text: '排队等待', actionCls: '' }
    };
    const s = statusMap[result.status] || statusMap.pending;
    const c = getCurrentCases().find(x => x.id === result.caseId);
    const reasonBtn = result.status === 'failed' && result.failReason
        ? ' <button class="batch-reason-btn" onclick="showBatchFailReason(' + idx + ')" title="查看原因"><i class="fas fa-eye"></i></button>'
        : '';
    return '<div class="batch-queue-item ' + s.cls + '">\n        <div class="batch-queue-icon">' + s.icon + '</div>\n        <div class="batch-queue-info">\n            <div class="batch-queue-name">' + (c ? (c.caseName || c.caseNumber) : '未知案件') + '</div>\n            <div class="batch-queue-detail">' + (c ? c.caseNumber + ' · ' + c.cause : '') + '</div>\n        </div>\n        <div class="batch-queue-right">\n            <span class="batch-queue-time">' + (result.duration || '-') + 's</span>\n            <span class="batch-queue-action ' + s.actionCls + '">' + s.text + '</span>' + reasonBtn + '\n        </div>\n    </div>';
}

function updateBatchRunningUI() {
    const listEl = document.getElementById('batchQueueList');
    if (listEl) listEl.innerHTML = batchState.results.map((r, i) => renderBatchItem(r, i)).join('');
    const progressEl = document.getElementById('batchProgressText');
    if (progressEl) progressEl.textContent = '正在处理 ' + (batchState.completedCount + batchState.failedCount) + '/' + batchState.results.length + ' 个案件';
}

function setOcrStrategy(strategy) {
    batchState.ocrStrategy = strategy;
    renderBatchConfig();
}

function getBatchFailReason(caseItem) {
    const stats = getCaseParseStats(caseItem);
    if (stats.total === 0) {
        return '案件无材料，无法生成文书';
    }
    // v2.22: 全部异常→无可用材料（任务 3.4，无论何种策略都跳过）
    if (stats.success === 0) {
        return '无可用材料：全部文件解析失败，请进入案件详情页重新上传或解析';
    }
    // 部分异常：按策略处理（skip 跳过；partial 仅用已识别材料生成，不阻断）
    if (stats.error > 0 && batchState.ocrStrategy === 'skip') {
        return '跳过：存在解析失败的材料';
    }
    // v2.25 (任务 8.2/6.2): workflow 超限异常改用 estimatedTokens 估算，避免按文件 size 字节误算导致 mock 大文件被误判为超限
    const successFiles = (caseItem.files || []).filter(f => getParseStatus(f) === 'success');
    const charCount = successFiles.reduce((sum, f) => sum + (typeof estimateFileTokens === 'function' ? estimateFileTokens(f) : 500), 0);
    if (charCount > 80000) {
        const isJudgment = batchState.docType === 'judgment';
        return isJudgment
            ? '材料量过大（Workflow 超限），请进入案件详情页使用分步生成'
            : '材料量过大（Workflow 超限），请进入案件详情页精简材料后生成';
    }
    if (Math.random() < 0.1) {
        return '生成服务响应超时，请稍后重试';
    }
    return '';
}

// v2.23 (任务 9.2): 异步批量生成——不阻塞列表页操作，进度通过顶部栏查看
async function runBatchAsync(taskId) {
    for (let i = 0; i < batchState.results.length; i++) {
        const r = batchState.results[i];
        if (r.status === 'done') continue;
        r.status = 'current';

        const c = getCurrentCases().find(x => x.id === r.caseId);
        const failReason = c ? getBatchFailReason(c) : '案件不存在';

        if (failReason) {
            r.status = 'failed';
            r.failReason = failReason;
            r.duration = 0;
            r.wordCount = 0;
            batchState.failedCount++;
            updateBatchTaskProgress(taskId, i + 1, batchState.completedCount, batchState.failedCount);
            updateBatchTaskBadge();
            updateBatchRunningUI();
            await new Promise(res => setTimeout(res, 200));
            continue;
        }

        // v2.23 (任务 8.2/6.2): 移除前端 Token 超限判断，依赖 workflow 返回
        const modelId = resolveWorkflowModelForCase(c, batchState.docType);
        const baseTime = 800;
        const variance = Math.random() * 600;
        await new Promise(res => setTimeout(res, baseTime + variance));

        r.status = 'done';
        r.duration = Math.round((baseTime + variance) / 100 * 10) / 10;
        r.wordCount = Math.round(2000 + Math.random() * 3000);
        r.genMode = 'material';
        batchState.completedCount++;

        // 保存为新版本
        const batchContent = buildBatchMockContent(c, batchState.docType, batchState.template, batchState.requirement || '');
        const successMaterialIds = (c.files || [])
            .filter(f => getParseStatus(f) === 'success').map(f => f.id);
        const savedVersion = addDocumentVersion(c.id, {
            type: 'original',
            genMethod: 'material',
            statGenMethod: 'batch',  // V1.3.34: 仅用于统计采集（不落库），区分批量生成
            source: 'ai',
            content: batchContent,
            createdBy: getCurrentUserName(),
            config: {
                docType: batchState.docType,
                template: batchState.template,
                prompt: batchState.requirement || '',
                modelId: modelId,
                materialIds: successMaterialIds,
                materialTokens: 0
            }
        });
        r.versionId = savedVersion?.versionId || '';
        r.docId = savedVersion ? `doc_${batchState.docType}_${c.id}` : '';

        updateBatchTaskProgress(taskId, i + 1, batchState.completedCount, batchState.failedCount);
        updateBatchTaskBadge();
        updateBatchRunningUI();
        await new Promise(res => setTimeout(res, 200));
    }

    // 标记任务完成，保存结果快照供任务通知面板查看
    updateBatchQueueTask(taskId, {
        status: 'done',
        finishedAt: new Date().toISOString(),
        results: batchState.results.map(r => ({
            caseId: r.caseId,
            status: r.status,
            failReason: r.failReason || '',
            duration: r.duration || 0,
            wordCount: r.wordCount || 0,
            versionId: r.versionId || '',
            docId: r.docId || ''
        })),
        completedCount: batchState.completedCount,
        failedCount: batchState.failedCount,
        totalElapsed: batchState.totalElapsed
    });
    updateBatchTaskBadge();

    // 显示完成汇总通知
    const total = batchState.results.length;
    const success = batchState.completedCount;
    const failed = batchState.failedCount;
    showNotification(`批量生成完成：成功 ${success} 个${failed > 0 ? `，失败 ${failed} 个` : ''}`, failed > 0 ? 'warning' : 'success');

    // 记录批量生成历史任务（只在实际完成时记录一次，避免从通知面板重复添加）
    const totalWordsForHistory = batchState.results.reduce((sum, r) => sum + (r.wordCount || 0), 0);
    const templates = getCurrentTemplates();
    const typeName = (getCurrentDocTypes()[batchState.docType] || {}).name || '';
    const templateName = getTemplateName(templates[batchState.template]);
    const baseTitle = templateName ? `${typeName} · ${templateName}` : typeName;
    addHistoryTask({
        type: 'batch',
        caseId: '',
        caseName: `批量生成 ${batchState.results.length} 个案件`,
        docId: '',
        docTitle: `${baseTitle} · 成功 ${batchState.completedCount} 个 · 共 ${totalWordsForHistory.toLocaleString()} 字`
    });

    // 渲染结果总览页，确保"生成结果明细"有数据
    renderBatchDone();
    stopBatchTimer();
}

function updateBatchTaskProgress(taskId, progress, success, failed) {
    updateBatchQueueTask(taskId, { progress, success, failed });
}

// v2.23 (任务 9.2): 顶部栏"批量任务"按钮徽章
function updateBatchTaskBadge() {
    const state = getBatchQueueState();
    const running = state.tasks.filter(t => t.status === 'running').length;
    const badge = document.getElementById('batchTaskBadge');
    if (badge) {
        badge.textContent = running;
        badge.style.display = running > 0 ? 'flex' : 'none';
    }
    // 如果进度面板打开，刷新内容
    const panel = document.getElementById('batchTaskPanel');
    if (panel && panel.classList.contains('show')) {
        renderBatchTaskPanel();
    }
}

// v2.23 (任务 9.2): 切换批量任务进度面板
function toggleBatchTaskPanel() {
    const panel = document.getElementById('batchTaskPanel');
    if (!panel) return;
    panel.classList.toggle('show');
    if (panel.classList.contains('show')) {
        renderBatchTaskPanel();
    }
}

function renderBatchTaskPanel() {
    const body = document.getElementById('batchTaskPanelBody');
    if (!body) return;
    const state = getBatchQueueState();
    const tasks = state.tasks.slice(0, 10); // 最近 10 条

    if (tasks.length === 0) {
        body.innerHTML = '<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">暂无任务通知</div>';
        return;
    }

    body.innerHTML = tasks.map(t => {
        const isRunning = t.status === 'running';
        const progressText = isRunning ? `处理中 ${t.progress || 0}/${t.total}` : `完成（成功 ${t.success || 0}，失败 ${t.failed || 0}）`;
        const statusCls = isRunning ? 'running' : 'done';
        const time = new Date(t.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        // v2.24: 已完成任务展示"查看结果"按钮，跳转结果总览页
        const resultBtn = !isRunning
            ? `<button class="batch-task-failed-btn" style="background:var(--accent-primary,#2563eb);" onclick="showBatchTaskResult('${t.id}')">查看结果</button>`
            : '';
        const failedHint = !isRunning && (t.failed || 0) > 0
            ? `<div class="batch-task-failed-hint">有 ${t.failed} 个失败案件，请在结果详情中处理</div>`
            : '';
        return `
            <div class="batch-task-item ${statusCls}">
                <div class="batch-task-header">
                    <span class="batch-task-name">${t.total} 个案件 · ${getCurrentDocTypes()[t.docType]?.name || '法律文书'}</span>
                    <span class="batch-task-status ${statusCls}">${isRunning ? '处理中' : '已完成'}</span>
                </div>
                <div class="batch-task-progress">${progressText}</div>
                <div class="batch-task-time">${time}</div>
                ${failedHint}
                ${resultBtn}
            </div>
        `;
    }).join('');
}

// v2.24: 从任务通知面板打开结果总览页
function showBatchTaskResult(taskId) {
    const state = getBatchQueueState();
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    // 关闭任务通知面板
    const panel = document.getElementById('batchTaskPanel');
    if (panel) panel.classList.remove('show');

    // 打开批量全屏面板
    const fullscreen = document.getElementById('batchFullscreen');
    if (!fullscreen) return;
    fullscreen.classList.add('show');

    // 从任务快照恢复 batchState，复用 renderBatchDone 渲染结果明细
    batchState.docType = task.docType || '';
    batchState.template = task.template || '';
    batchState.requirement = task.requirement || '';
    batchState.results = (task.results || []).map(r => ({ ...r }));
    batchState.completedCount = task.completedCount || 0;
    batchState.failedCount = task.failedCount || 0;
    batchState.totalElapsed = task.totalElapsed || 0;

    renderBatchDone();
}

function retryBatchFailed() {
    const failedResults = batchState.results.filter(r => r.status === 'failed');
    if (failedResults.length === 0) {
        showNotification('没有失败的案件可重试', 'info');
        return;
    }
    // v2.23: 重试也走异步队列
    const failedCaseIds = failedResults.map(r => r.caseId);
    const taskId = `batch_retry_${Date.now()}`;
    addBatchQueueTask({
        id: taskId,
        caseIds: failedCaseIds,
        docType: batchState.docType,
        template: batchState.template,
        requirement: batchState.requirement || '',
        status: 'running',
        progress: 0,
        total: failedCaseIds.length,
        success: 0,
        failed: 0,
        createdAt: new Date().toISOString()
    });

    // 重置失败项状态
    failedResults.forEach(r => {
        r.status = 'pending';
        r.failReason = '';
        r.wordCount = 0;
    });
    batchState.completedCount = batchState.results.filter(r => r.status === 'done').length;
    batchState.failedCount = 0;

    showNotification(`已重新加入队列，${failedCaseIds.length} 个案件重试中`, 'success');
    updateBatchTaskBadge();
    runBatchAsync(taskId);
}

function showBatchFailReason(idx) {
    const r = batchState.results[idx];
    if (!r || !r.failReason) return;
    const c = getCurrentCases().find(x => x.id === r.caseId);
    const name = c ? (c.caseName || c.caseNumber || '未知案件') : '未知案件';
    alert('「' + name + '」生成失败\n\n原因：' + r.failReason);
}

// 失败项「去处理」按钮：新标签页打开案件详情页
function goHandleCase(caseId) {
    if (!caseId) return;
    const url = 'case-files.html?caseId=' + encodeURIComponent(caseId);
    const win = window.open(url, '_blank');
    if (!win) {
        showNotification('浏览器拦截了新窗口，请允许弹出窗口后重试', 'info');
    }
}

function startBatchTimer() {
    stopBatchTimer();
    batchState.timerInterval = setInterval(() => {
        batchState.totalElapsed++;
        const el = document.getElementById('batchElapsedTime');
        if (el) el.textContent = formatBatchTime(batchState.totalElapsed);
    }, 1000);
}

function stopBatchTimer() {
    if (batchState.timerInterval) {
        clearInterval(batchState.timerInterval);
        batchState.timerInterval = null;
    }
}

function formatBatchTime(s) {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return m + ':' + sec;
}

function renderBatchDone() {
    const container = document.getElementById('batchFsContainer');
    if (!container) return;

    const results = Array.isArray(batchState.results) ? batchState.results : [];
    const totalTime = formatBatchTime(batchState.totalElapsed || 0);
    const totalWords = results.reduce((sum, r) => sum + (r.wordCount || 0), 0);
    const completedCount = batchState.completedCount || 0;
    const failedCount = batchState.failedCount || 0;

    const resultsHtml = results.length === 0
        ? '<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px;">暂无生成结果数据</div>'
        : results.map((r, i) => {
            const c = getCurrentCases().find(x => x.id === r.caseId);
            const isFailed = r.status === 'failed';
            const reasonBtn = isFailed
                ? ' <button class="batch-reason-btn" onclick="showBatchFailReason(' + i + ')" title="查看原因"><i class="fas fa-eye"></i></button>'
                : '';
            // 失败项额外提供「去处理」按钮，跳转案件详情页单独处理
            const handleBtn = isFailed
                ? ' <button class="batch-handle-btn" onclick="goHandleCase(\'' + r.caseId + '\')" title="进入案件详情页处理"><i class="fas fa-arrow-right"></i> 去处理</button>'
                : '';
            const rightText = isFailed
                ? '<span style="color:#dc2626;">' + (r.failReason || '生成失败') + '</span>' + reasonBtn + handleBtn
                : '<span style="color:#059669;">' + (r.wordCount || 0).toLocaleString() + '字 · ' + (r.duration || 0) + 's</span>';
            return '<div class="batch-result-item ' + (isFailed ? 'failed' : '') + '">\n            <span><strong>' + (i + 1) + '. ' + (c ? (c.caseName || c.caseNumber) : '未知案件') + '</strong> (' + (c ? c.caseNumber : '') + ')</span>\n            ' + rightText + '\n        </div>';
        }).join('');

    const retryBtn = failedCount > 0
        ? `<button class="batch-btn-action outline" onclick="retryBatchFailed()"><i class="fas fa-redo"></i> 重试失败的（${failedCount}）</button>`
        : '';

    container.innerHTML = `
        <div class="batch-done-section">
            <div class="batch-done-icon"><i class="fas fa-check-double"></i></div>
            <div class="batch-done-title">批量生成全部完成！</div>
            <div class="batch-done-desc">共处理 <strong>${results.length}</strong> 个案件，<strong>${completedCount}</strong> 个成功，<strong>${failedCount}</strong> 个失败。</div>

            <div class="batch-done-stats">
                <div class="batch-done-stat"><div class="val">${results.length}</div><div class="lbl">案件总数</div></div>
                <div class="batch-done-stat"><div class="val">${completedCount}</div><div class="lbl">成功数量</div></div>
                <div class="batch-done-stat"><div class="val">${totalWords.toLocaleString()}</div><div class="lbl">总字数</div></div>
                <div class="batch-done-stat"><div class="val">${totalTime}</div><div class="lbl">总耗时</div></div>
            </div>

            <div class="batch-done-actions">
                <button class="batch-btn-action download" onclick="downloadAllBatch()"><i class="fas fa-download"></i> 一键打包下载</button>
                ${retryBtn}
                <button class="batch-btn-action outline" onclick="newBatchTask()"><i class="fas fa-plus"></i> 新建批量任务</button>
                <button class="batch-btn-action outline" onclick="closeBatchFullscreen()"><i class="fas fa-arrow-left"></i> 返回案件列表</button>
            </div>

            <div class="batch-result-list">
                <h4><i class="fas fa-list-alt"></i> 生成结果明细</h4>
                ${resultsHtml}
            </div>
        </div>
    `;
}

function downloadAllBatch() {
    showNotification('批量下载：共 ' + batchState.completedCount + ' 个文书将打包为 ZIP（原型演示）', 'success');
}

function newBatchTask() {
    clearSelection();
    document.getElementById('batchFsContainer').innerHTML = `
        <div class="batch-empty-tip">
            <i class="fas fa-inbox"></i>
            <div style="font-size:16px;font-weight:500;margin-bottom:6px;color:var(--text-secondary);">请返回案件列表勾选案件</div>
            <div style="font-size:13px;">勾选案件后再次点击「批量生成」</div>
        </div>
    `;
    document.getElementById('batchFullscreen').classList.remove('show');
}

function showBatchHelp() {
    alert('批量生成模式使用指南\n====================\n• 同时处理多个案件的文书生成\n• AI 在后台逐个执行，可离开处理其他事务\n• 适合类型化案件批量处理 / 制式文书批量生产\n\n操作步骤：\n1. 在案件列表勾选要处理的案件\n2. 点击顶部「批量生成」按钮进入全屏面板\n3. 配置文书示例和生成模式\n4. 点击「开始批量生成」\n5. 等待完成，一键打包下载\n\n如需对单个案件快速生成，请点击列表行的 ⚡ 按钮。');
}

// ===== 新建案件弹窗 =====
let uploadedFiles = [];
// v2.34: 用户是否手动编辑过案件名称（控制文件名自动填充/清空）
let caseNameEdited = false;

// v2.34: 标记用户手动编辑案件名称（HTML oninput 调用）
function onCaseNameInput() {
    caseNameEdited = true;
}

// v2.34: 案件名称默认值 = 首个文件名去扩展名
function autoFillCaseName() {
    if (caseNameEdited || uploadedFiles.length === 0) return;
    const nameInput = document.getElementById('createCaseNameInput');
    if (!nameInput) return;
    const firstName = uploadedFiles[0].name;
    const dotIndex = firstName.lastIndexOf('.');
    const base = (dotIndex > 0 ? firstName.substring(0, dotIndex) : firstName).trim();
    nameInput.value = base;
}

function openCreateCaseDialog() {
    uploadedFiles = [];
    document.getElementById('uploadFileList').innerHTML = '';
    document.getElementById('createCaseFile').value = '';
    // v2.34: 案件名称输入框（保留字段，默认自动填充文件名，用户可改）
    caseNameEdited = false;
    const nameInput = document.getElementById('createCaseNameInput');
    if (nameInput) nameInput.value = '';
    updateCreateSubmitBtn();

    document.getElementById('createCaseOverlay').classList.add('show');
    document.getElementById('createCaseDialog').classList.add('show');
}

function closeCreateCaseDialog() {
    document.getElementById('createCaseOverlay').classList.remove('show');
    document.getElementById('createCaseDialog').classList.remove('show');
}

// v2.33: 主按钮文案固定「上传并解析」；0 文件时弱化置灰，点击弹提示（必须 ≥1 个文件才能建案）
function updateCreateSubmitBtn() {
    const btn = document.getElementById('createCaseSubmitBtn');
    if (!btn) return;
    const hasFiles = uploadedFiles.length > 0;
    btn.classList.toggle('btn-empty-hint', !hasFiles);
    btn.title = hasFiles ? '' : '请先上传至少 1 个材料文件';
}

// v2.33: 上传限制对齐实际系统（PRD 第九章）
// 类型：PDF / DOC / DOCX / JPG / JPEG / PNG / ZIP 整卷压缩包
// 大小：单个材料 ≤ 50MB；ZIP 压缩包 ≤ 1000MB
function handleFileUpload(input) {
    const files = Array.from(input.files);
    if (files.length === 0) return;

    const validExts = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.zip'];
    const SINGLE_FILE_LIMIT = 50 * 1024 * 1024;       // 单个材料 50MB
    const ZIP_ARCHIVE_LIMIT = 1000 * 1024 * 1024;     // 压缩包 1000MB
    let addedCount = 0;

    files.forEach(file => {
        const ext = '.' + file.name.split('.').pop().toLowerCase();
        if (!validExts.includes(ext)) {
            showNotification(`${file.name} 格式不支持，请上传 PDF / DOC / DOCX / JPG / JPEG / PNG 或 ZIP 文件`, 'error');
            return;
        }
        const isZip = ext === '.zip';
        const limit = isZip ? ZIP_ARCHIVE_LIMIT : SINGLE_FILE_LIMIT;
        const limitText = isZip ? '1000MB' : '50MB';
        if (file.size > limit) {
            showNotification(`${file.name} 超过${isZip ? '压缩包' : '单个材料'} ${limitText} 限制`, 'error');
            return;
        }
        uploadedFiles.push({ name: file.name, size: file.size });
        addedCount++;
    });

    if (addedCount > 0) {
        renderFileList();
        updateCreateSubmitBtn();
        // v2.34: 名称未手动编辑时自动填充首个文件名
        autoFillCaseName();
    }
    input.value = '';
}

function renderFileList() {
    const listEl = document.getElementById('uploadFileList');
    // v2.33: 图标按文件类型区分（压缩包/图片/文档）
    const fileIcon = (name) => {
        const ext = '.' + name.split('.').pop().toLowerCase();
        if (ext === '.zip') return 'fa-file-archive';
        if (['.jpg', '.jpeg', '.png'].includes(ext)) return 'fa-file-image';
        return 'fa-file-alt';
    };
    listEl.innerHTML = uploadedFiles.map((f, i) => {
        const sizeStr = f.size < 1024 * 1024 ? (f.size / 1024).toFixed(1) + ' KB' : (f.size / 1024 / 1024).toFixed(1) + ' MB';
        return `
            <div class="upload-file-item">
                <i class="fas ${fileIcon(f.name)}"></i>
                <span class="upload-file-name">${f.name}</span>
                <span class="upload-file-size">${sizeStr}</span>
                <button class="upload-file-remove" onclick="removeUploadedFile(${i})"><i class="fas fa-times"></i></button>
            </div>
        `;
    }).join('');
}

function removeUploadedFile(index) {
    uploadedFiles.splice(index, 1);
    renderFileList();
    updateCreateSubmitBtn();
    // v2.34: 文件全部移除后，名称未手动编辑时同步清空；仍有文件则回填新的首个文件名
    const nameInput = document.getElementById('createCaseNameInput');
    if (nameInput && !caseNameEdited) {
        nameInput.value = uploadedFiles.length > 0
            ? (uploadedFiles[0].name.replace(/\.[^.]+$/, '')).trim()
            : '';
    }
}
// v2.34: 提交新建案件（极简流程）
// 必须 ≥1 个文件才能建案：0 文件时提示并高亮上传区，不建案
// 案件名称必填：默认自动填充首个文件名（用户可改），空值时提示并聚焦输入框
// 建案后材料进入解析中，标记 firstParsePending，生成 mock 识别结果
function submitCreateCase() {
    // v2.33: 建案前置校验（原支持 0 文件建案，现必须 ≥1 个文件）
    if (uploadedFiles.length === 0) {
        showNotification('请先上传至少 1 个材料文件，再上传并解析', 'error');
        const uploadArea = document.getElementById('uploadArea');
        if (uploadArea) {
            uploadArea.classList.add('upload-area-nudge');
            setTimeout(() => uploadArea.classList.remove('upload-area-nudge'), 1500);
        }
        return;
    }

    // v2.34: 案件名称必填校验（弹窗内可见可改，避免用户找不到刚建的案子）
    const nameInput = document.getElementById('createCaseNameInput');
    const caseName = (nameInput ? nameInput.value : '').trim();
    if (!caseName) {
        showNotification('请填写案件名称', 'error');
        if (nameInput) {
            nameInput.focus();
            nameInput.classList.add('input-error-nudge');
            setTimeout(() => nameInput.classList.remove('input-error-nudge'), 1500);
        }
        return;
    }

    const now = new Date().toISOString().split('T')[0];
    const currentUser = getCurrentUserName();

    const newCase = {
        id: 'newcase_' + Date.now(),
        caseName: caseName,
        caseNumber: '',
        caseWord: '',
        cause: '',
        type: 'contract',
        partyA: '',
        partyB: '',
        handler: currentUser,
        // v1.39: handlers 数组与 handler 同步（用户侧新建为单承办人，保持向后兼容）
        handlers: [currentUser],
        createdBy: currentUser,
        status: 'pending',
        date: now,
        fileCount: uploadedFiles.length,
        updatedAt: now,
        filesInitialized: true,
        files: uploadedFiles.map((f, i) => ({
            id: `newcase_${Date.now()}_file_${i + 1}`,
            name: f.name,
            size: f.size,
            estimatedTokens: estimateFileTokens(f),
            updatedAt: now,
            ocrStatus: 'pending',
            parseStatus: 'parsing',  // v2.32: 上传后进入解析中
            errorType: null,
            parsedAt: null
        })),
        documents: []
    };

    // v2.32: 首次解析标记（列表页「待确认」标 + 详情页确认提示条依据，用户确认后清除）
    newCase.firstParsePending = true;
    // V1.2.21: 建案日期（「新」标识依据——建案当天有效，跨自然日自动隐藏）
    newCase.createdAt = formatLocalDate(new Date());
    // v2.32: mock 识别结果（解析完成后由「编辑」弹框预填）
    newCase.parseResult = generateMockParseResult(uploadedFiles[0].name);

    getCurrentBusiness().cases.unshift(newCase);
    saveBusinessSystems();
    // V1.3.34: 数据统计采集点——新建案件（累计口径：时间窗口内新建数；案件删除不影响历史统计）
    if (typeof recordUsageEvent === 'function') {
        recordUsageEvent({ type: 'case_create', caseId: newCase.id, caseName: newCase.caseName || '' });
    }
    renderCaseList();
    closeCreateCaseDialog();

    const caseIdForParse = newCase.id;
    const newFileIds = newCase.files.map(f => f.id);
    showNotification(`已上传 ${uploadedFiles.length} 个文件，正在解析...`, 'success');
    newFileIds.forEach(fid => startMockParsing(caseIdForParse, fid));
}

// v2.32: 页面加载时续接未完成的 mock 解析（覆盖刷新/切页中断的 parsing 文件）
function resumePendingParsing() {
    getCurrentCases().forEach(c => {
        (c.files || []).forEach(f => {
            if (f.parseStatus === 'parsing') startMockParsing(c.id, f.id);
        });
    });
}

// ===== 补充上传弹窗 =====
let supplementCaseId = '';
let supplementFiles = [];

function openSupplementUpload(caseId) {
    supplementCaseId = caseId;
    const cases = getCurrentCases();
    const caseItem = cases.find(c => c.id === caseId);

    if (caseItem) {
        document.getElementById('supplementCaseName').textContent = caseItem.caseName || caseItem.caseNumber;
        document.getElementById('supplementFileCount').textContent = caseItem.fileCount || 0;
    }

    supplementFiles = [];
    document.getElementById('supplementFileList').innerHTML = '';
    document.getElementById('supplementFile').value = '';

    // 恢复上次使用的目标分类
    const categorySelect = document.getElementById('supplementCategorySelect');
    if (categorySelect) {
        const lastCategory = localStorage.getItem('last_supplement_category') || '其他材料';
        categorySelect.value = [...categorySelect.options].some(o => o.value === lastCategory) ? lastCategory : '其他材料';
    }

    document.getElementById('supplementOverlay').classList.add('show');
    document.getElementById('supplementDialog').classList.add('show');
}

function closeSupplementUpload() {
    document.getElementById('supplementOverlay').classList.remove('show');
    document.getElementById('supplementDialog').classList.remove('show');
}

function handleSupplementUpload(input) {
    const files = input.files;
    if (!files || files.length === 0) return;

    const validExts = ['.pdf', '.doc', '.docx'];
    const categorySelect = document.getElementById('supplementCategorySelect');
    const category = categorySelect ? categorySelect.value : '其他材料';
    let addedCount = 0;
    let invalidCount = 0;
    let oversizedCount = 0;

    for (const file of files) {
        const ext = '.' + file.name.split('.').pop().toLowerCase();
        if (!validExts.includes(ext)) {
            invalidCount++;
            continue;
        }
        if (file.size > 100 * 1024 * 1024) {
            oversizedCount++;
            continue;
        }
        supplementFiles.push({ name: file.name, size: file.size, category });
        addedCount++;
    }

    if (invalidCount > 0) {
        showNotification(`有 ${invalidCount} 个文件格式不支持，补充上传仅支持 .pdf / .doc / .docx 文件`, 'warning');
    }
    if (oversizedCount > 0) {
        showNotification(`有 ${oversizedCount} 个文件超过 100MB 限制`, 'warning');
    }
    if (addedCount > 0) {
        renderSupplementFileList();
    }
    input.value = '';
}

function renderSupplementFileList() {
    const listEl = document.getElementById('supplementFileList');
    listEl.innerHTML = supplementFiles.map((f, i) => {
        const sizeStr = f.size < 1024 * 1024 ? (f.size / 1024).toFixed(1) + ' KB' : (f.size / 1024 / 1024).toFixed(1) + ' MB';
        return `
            <div class="upload-file-item">
                <i class="fas fa-file-archive"></i>
                <span class="upload-file-name">${f.name}</span>
                <span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:4px;background:#e0f2fe;color:#0369a1;font-size:11px;white-space:nowrap;margin-right:8px;">${f.category || '其他材料'}</span>
                <span class="upload-file-size">${sizeStr}</span>
                <button class="upload-file-remove" onclick="removeSupplementFile(${i})"><i class="fas fa-times"></i></button>
            </div>
        `;
    }).join('');
}

function removeSupplementFile(index) {
    supplementFiles.splice(index, 1);
    renderSupplementFileList();
}

function submitSupplementUpload() {
    if (supplementFiles.length === 0) {
        closeSupplementUpload();
        return;
    }

    const cases = getCurrentCases();
    const caseItem = cases.find(c => c.id === supplementCaseId);
    if (caseItem) {
        if (!caseItem.files) caseItem.files = [];

        supplementFiles.forEach(f => {
            const fileObj = {
                id: `${caseItem.id}_file_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
                name: f.name,
                size: f.size,
                estimatedTokens: estimateFileTokens(f),
                category: f.category || '其他材料',
                updatedAt: new Date().toISOString().split('T')[0],
                ocrStatus: 'pending',
                parseStatus: 'parsing',  // v1.36: 上传后进入解析中
                errorType: null,
                parsedAt: null
            };

            // 插入到同类材料的最后，保持分类聚集
            const targetCategory = fileObj.category;
            let insertIndex = caseItem.files.length;
            for (let i = caseItem.files.length - 1; i >= 0; i--) {
                if ((caseItem.files[i].category || '其他材料') === targetCategory) {
                    insertIndex = i + 1;
                    break;
                }
            }
            caseItem.files.splice(insertIndex, 0, fileObj);
        });

        caseItem.fileCount = caseItem.files.length;
        caseItem.updatedAt = new Date().toISOString().split('T')[0];

        // 记忆本次使用的分类
        const lastCategory = supplementFiles[supplementFiles.length - 1].category;
        if (lastCategory) {
            localStorage.setItem('last_supplement_category', lastCategory);
        }

        // v1.36: 启动 mock 解析流程（每个文件独立延时 2-3 秒）
        const caseIdForParse = caseItem.id;
        const newFileIds = caseItem.files.slice(-supplementFiles.length).map(f => f.id);
        saveBusinessSystems();
        renderCaseList();
        closeSupplementUpload();
        showNotification(`成功上传 ${supplementFiles.length} 个文件，正在解析...`, 'success');
        newFileIds.forEach(fid => startMockParsing(caseIdForParse, fid));
        return;
    }

    saveBusinessSystems();
    renderCaseList();
    closeSupplementUpload();
    showNotification(`成功上传 ${supplementFiles.length} 个文件`, 'success');
}

// ===== 通用工具函数 =====
function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function formatDate(dateStr) {
    return dateStr || '-';
}

// ===== 案件文件管理（新标签页） =====
function openCaseFiles(caseId) {
    const url = `case-files.html?caseId=${encodeURIComponent(caseId)}`;
    const win = window.open(url, '_blank');
    if (!win) {
        showNotification('浏览器弹窗被拦截，请允许弹窗后重试', 'error');
    }
}

// ===== 解析 / 文书 / 同步弹窗占位函数（避免未实现功能报运行时错误） =====
let ocrPanelCaseId = '';
let ocrCurrentTab = 'done';

function openOcrPanel(caseId) {
    const c = getCurrentCases().find(x => x.id === caseId);
    if (!c) return;
    ocrPanelCaseId = caseId;
    document.getElementById('ocrCaseName').textContent = c.caseName || c.caseNumber || '案件';
    renderOcrList('done');
    document.getElementById('ocrDialog').classList.add('show');
    document.getElementById('ocrOverlay').classList.add('show');
}

function closeOcrPanel() {
    document.getElementById('ocrDialog').classList.remove('show');
    document.getElementById('ocrOverlay').classList.remove('show');
    ocrPanelCaseId = '';
}

function renderOcrList(tab) {
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c) return;
    const files = c.files || [];
    // v2.23: 改用 parseStatus 判断（任务 3.3）
    const doneFiles = files.filter(f => getParseStatus(f) === 'success');
    const pendingFiles = files.filter(f => getParseStatus(f) !== 'success');

    document.getElementById('ocrDoneCount').textContent = doneFiles.length;
    document.getElementById('ocrPendingCount').textContent = pendingFiles.length;

    const listEl = document.getElementById('ocrList');
    const displayFiles = tab === 'done' ? doneFiles : pendingFiles;

    if (displayFiles.length === 0) {
        listEl.innerHTML = `<div class="empty-state" style="padding:40px 20px;"><div class="empty-title">${tab === 'done' ? '暂无已解析成功的文件' : '暂无未完成解析的文件'}</div></div>`;
    } else {
        listEl.innerHTML = displayFiles.map(f => {
            const ps = getParseStatus(f);
            let statusClass, statusText, statusIcon, statusLabel;
            if (ps === 'success') {
                statusClass = 'done'; statusLabel = '解析完成'; statusText = '解析完成'; statusIcon = 'fa-check-circle';
            } else if (ps === 'parsing' || ps === 'uploading') {
                statusClass = 'pending'; statusLabel = '解析中'; statusText = '解析中'; statusIcon = 'fa-spinner fa-spin';
            } else {
                statusClass = 'error'; statusLabel = '解析失败'; statusText = getParseErrorLabel(f.errorType); statusIcon = 'fa-exclamation-circle';
            }
            const isError = ps === 'error';
            return `
                <div class="ocr-item">
                    <div class="ocr-item-info">
                        <div class="ocr-item-name" onclick="startEditFileName('${f.id}', this)" title="点击编辑文件名">${f.name}</div>
                        <div class="ocr-item-meta">${formatFileSize(f.size)} · ${f.updatedAt || '-'}${isError ? ' · <span style="color:#dc2626;">' + statusText + '</span>' : ''}</div>
                    </div>
                    <div class="ocr-actions">
                        <span class="ocr-status ${statusClass}"><i class="fas ${statusIcon}"></i> ${statusLabel}</span>
                        ${isError ? `
                            <button class="btn btn-secondary" onclick="retryOcr('${f.id}')" title="重新解析"><i class="fas fa-redo"></i> 重新解析</button>
                            <button class="btn btn-secondary" onclick="reuploadFile('${f.id}')" title="重新上传"><i class="fas fa-upload"></i> 重新上传</button>
                            <button class="btn btn-danger" onclick="deleteParseFile('${f.id}')" title="删除"><i class="fas fa-trash"></i></button>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    const retryBtn = document.getElementById('ocrRetryAllBtn');
    if (retryBtn) retryBtn.style.display = (tab === 'pending' && pendingFiles.length > 0) ? 'inline-flex' : 'none';
    // 记录当前 tab
    ocrCurrentTab = tab;
}

function switchOcrTab(tab) {
    document.getElementById('ocrTabDone').classList.toggle('active', tab === 'done');
    document.getElementById('ocrTabPending').classList.toggle('active', tab === 'pending');
    renderOcrList(tab);
}

function startEditFileName(fileId, el) {
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c || !c.files) return;
    const f = c.files.find(x => x.id === fileId);
    if (!f) return;
    const oldName = f.name;
    el.outerHTML = `<input class="ocr-edit-name" value="${oldName.replace(/"/g, '&quot;')}" 
        onblur="saveFileName('${fileId}', this)" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='Escape'){this.value=this.defaultValue;this.blur();}" 
        style="font-size:14px;font-weight:500;color:var(--text-primary);border:1px solid var(--accent-primary);border-radius:4px;padding:2px 6px;outline:none;width:100%;background:var(--bg-primary);">`;
    const input = document.querySelector('.ocr-edit-name');
    if (input) {
        // 选中文件名（不含扩展名）
        const dotIdx = oldName.lastIndexOf('.');
        if (dotIdx > 0) input.setSelectionRange(0, dotIdx);
        else input.select();
        input.focus();
    }
}

function saveFileName(fileId, input) {
    const newName = input.value.trim();
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c || !c.files) return;
    const f = c.files.find(x => x.id === fileId);
    if (!f) return;
    if (newName && newName !== f.name) {
        f.name = newName;
        showNotification('文件名已更新', 'success');
    }
    renderOcrList(ocrCurrentTab);
}

// v2.23: retryAllOcr 改用 startMockParsing（任务 3.3）
function retryAllOcr() {
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c || !c.files) return;
    let count = 0;
    c.files.forEach(f => {
        if (getParseStatus(f) !== 'success') {
            startMockParsing(ocrPanelCaseId, f.id);
            count++;
        }
    });
    renderOcrList('pending');
    renderCaseList();
    showNotification(count > 0 ? `已重新提交 ${count} 个文件的解析任务` : '没有需要重新解析的文件', count > 0 ? 'success' : 'info');
}

function retryOcr(fileId) {
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c || !c.files) return;
    const f = c.files.find(x => x.id === fileId);
    if (!f) return;
    startMockParsing(ocrPanelCaseId, fileId);
    renderOcrList(ocrCurrentTab);
    renderCaseList();
    showNotification('已重新提交该文件解析任务', 'success');
}

// v2.23: 重新上传（原型简化为重新走 mock 解析流程，任务 3.3）
function reuploadFile(fileId) {
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c || !c.files) return;
    const f = c.files.find(x => x.id === fileId);
    if (!f) return;
    if (!confirm(`确认重新上传文件「${f.name}」？原文件将被替换并重新解析。`)) return;
    startMockParsing(ocrPanelCaseId, fileId);
    renderOcrList(ocrCurrentTab);
    renderCaseList();
    showNotification('已重新上传并开始解析', 'success');
}

// v2.23: 删除文件（任务 3.3）
function deleteParseFile(fileId) {
    const c = getCurrentCases().find(x => x.id === ocrPanelCaseId);
    if (!c || !c.files) return;
    const f = c.files.find(x => x.id === fileId);
    if (!f) return;
    if (!confirm(`确认删除文件「${f.name}」？删除后不可恢复。`)) return;
    c.files = c.files.filter(x => x.id !== fileId);
    c.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    renderOcrList(ocrCurrentTab);
    renderCaseList();
    showNotification('文件已删除', 'success');
}

function formatFileSize(bytes) {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function previewCaseFile(fileId) {
    showNotification('文件预览功能正在开发中', 'info');
}

function openCaseDocuments(caseId) {
    documentsCaseId = caseId;
    const c = getCurrentCases().find(x => x.id === caseId);
    if (!c) return;
    document.getElementById('documentsCaseName').textContent = c.caseName || c.caseNumber || '案件';
    // v1.37: 文书数按版本统计（任务 4.3）
    const versions = getAllDocumentVersions(caseId);
    document.getElementById('documentsCount').textContent = versions.length;
    renderDocumentsList();
    document.getElementById('documentsDialog').classList.add('show');
    document.getElementById('documentsOverlay').classList.add('show');
}

function closeCaseDocuments() {
    document.getElementById('documentsDialog').classList.remove('show');
    document.getElementById('documentsOverlay').classList.remove('show');
    documentsCaseId = '';
}

// v1.37: 历史文书列表按版本展示（任务 4.3）
function renderDocumentsList() {
    const list = document.getElementById('documentsList');
    if (!list) return;
    const versions = getAllDocumentVersions(documentsCaseId);
    if (versions.length === 0) {
        list.innerHTML = '<div class="empty-state" style="padding:40px 20px;"><div class="empty-title">暂无文书</div><div class="empty-desc">生成文书后将在此展示历史版本</div></div>';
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
        const docTypeName = docTypes[v.docType]?.name || '法律文书';
        const versionNo = `v${v.versionTotal - v.versionIndex + 1}`;
        return `
        <div class="document-item">
            <div class="document-item-info">
                <div class="document-item-name">
                    ${v.title || docTypeName}
                    <span class="version-badge">${versionNo}</span>
                    <span class="doc-gen-method-tag">${genMethodLabel(v.genMethod)}</span>
                    ${v.type !== 'original' ? `<span class="doc-type-tag">${typeLabel(v.type)}</span>` : ''}
                </div>
                <div class="document-item-meta">
                    ${docTypeName} · ${formatTime(v.createdAt)} · ${v.createdBy || '-'}
                </div>
            </div>
            <div class="document-actions">
                <button class="btn btn-secondary" onclick="previewDocumentVersion('${v.versionId}')" title="查看"><i class="fas fa-eye"></i> 查看</button>
                <button class="btn btn-secondary" onclick="refineDocumentVersion('${v.versionId}')" title="精修"><i class="fas fa-pen-nib"></i> 精修</button>
                <button class="btn btn-secondary" onclick="downloadDocumentVersion('${v.versionId}')" title="下载"><i class="fas fa-download"></i> 下载</button>
                <button class="btn btn-danger" onclick="deleteDocumentVersionUI('${v.versionId}')" title="删除"><i class="fas fa-trash"></i> 删除</button>
            </div>
        </div>
    `}).join('');
}

// v1.37: 按版本号查找文书版本（任务 4.3）
function findDocumentVersion(caseId, versionId) {
    const result = findCaseById(caseId);
    if (!result) return null;
    for (const doc of (result.caseItem.documents || [])) {
        if (!doc || !Array.isArray(doc.versions)) continue;
        const v = doc.versions.find(x => x.versionId === versionId);
        if (v) return { org: result.org, caseItem: result.caseItem, doc, version: v };
    }
    return null;
}

// v1.37: 查看指定版本（跳转文书详情页，同全部文书面板的"查看"入口）
// V1.1.13: 不再打开独立预览小窗口，统一跳转 document-detail.html
function previewDocumentVersion(versionId) {
    const res = findDocumentVersion(documentsCaseId, versionId);
    if (!res) { showNotification('版本不存在', 'error'); return; }
    const { doc } = res;
    if (!doc || !doc.id) { showNotification('文书数据异常，无法查看', 'error'); return; }
    window.location.href = `document-detail.html?caseId=${encodeURIComponent(documentsCaseId)}&docId=${encodeURIComponent(doc.id)}`;
}

// v2.24: 精修指定版本（跳转文书精修页，与详情页功能一致）
function refineDocumentVersion(versionId) {
    const url = 'document-polish.html?caseId=' + encodeURIComponent(documentsCaseId) + '&versionId=' + encodeURIComponent(versionId);
    const win = window.open(url, '_blank');
    if (!win) showNotification('浏览器拦截了新窗口，请允许弹出窗口后重试', 'info');
}

// v1.37: 下载指定版本
function downloadDocumentVersion(versionId) {
    const res = findDocumentVersion(documentsCaseId, versionId);
    if (!res) { showNotification('版本不存在', 'error'); return; }
    const { caseItem, version } = res;
    const title = version.title || caseItem.caseName || '文书';
    const blob = new Blob([title + '\n\n' + stripHtml(version.content || '')], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title}_${(version.createdAt || '').split('T')[0]}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('文书已下载', 'success');
}

// v1.37: 删除指定版本（二次确认）
function deleteDocumentVersionUI(versionId) {
    if (!confirm('确定删除该版本文书？删除后不可恢复。')) return;
    const ok = deleteDocumentVersion(documentsCaseId, versionId);
    if (ok) {
        const versions = getAllDocumentVersions(documentsCaseId);
        document.getElementById('documentsCount').textContent = versions.length;
        renderDocumentsList();
        renderCaseList();
        showNotification('版本已删除', 'success');
    } else {
        showNotification('删除失败', 'error');
    }
}

function openSyncDialog() {
    document.getElementById('syncDialog').classList.add('show');
    document.getElementById('syncOverlay').classList.add('show');
}

function closeSyncDialog() {
    document.getElementById('syncDialog').classList.remove('show');
    document.getElementById('syncOverlay').classList.remove('show');
}

function showSyncComingSoon() {
    showNotification('同步案件功能需与案件系统接口对接后方可开发，当前为预留入口', 'info', 5000);
}

function startSync() {
    const mode = document.querySelector('input[name="syncMode"]:checked')?.value || 'incremental';
    showNotification(`已开始${mode === 'incremental' ? '增量' : '全量'}同步（原型演示）`, 'success');
    closeSyncDialog();
}

function getCaseDocument(caseId, docId) {
    const result = findCaseById(caseId);
    if (!result) return null;
    const doc = (result.caseItem.documents || []).find(d => d.id === docId);
    return doc ? { org: result.org, caseItem: result.caseItem, doc } : null;
}

function previewCaseDocument(docId) {
    const res = getCaseDocument(documentsCaseId, docId);
    if (!res) return;
    openDocumentPreviewWindow(res.doc, documentsCaseId);
}

function regenerateCaseDocument(docId) {
    if (!confirm('确定重新生成该文书？将覆盖初稿，修订稿也会被清除。')) return;
    const res = getCaseDocument(documentsCaseId, docId);
    if (!res) return;
    const { caseItem, doc } = res;
    const current = getCurrentBusiness();
    // V1.2.29: docTemplates 的值已由「名称字符串」升级为「{name, content, ...} 对象」，
    //   不兼容会导致文书标题渲染成 [object Object]
    const _tplVal = current.docTemplates[doc.template];
    const templateName = (typeof _tplVal === 'string' ? _tplVal : (_tplVal && _tplVal.name)) || '法律文书';
    // 复用快速生成逻辑：临时设置 quickState，生成后覆盖原文书 versions
    quickState.caseId = documentsCaseId;
    quickState.template = doc.template;
    quickState.requirement = '';
    generateQuickDoc();
    if (quickState.document) {
        doc.title = quickState.document.title;
        doc.versions = quickState.document.versions;
        doc.wordCount = quickState.document.wordCount;
        doc.updatedAt = new Date().toISOString().split('T')[0];
        caseItem.updatedAt = doc.updatedAt;
        saveBusinessSystems();
        addHistoryTask({
            type: 'regenerate',
            caseId: caseItem.id,
            caseName: caseItem.caseName || caseItem.caseNumber,
            docId: doc.id,
            docTitle: doc.title
        });
        renderDocumentsList();
        document.getElementById('documentsCount').textContent = caseItem.documents.length;
        showNotification('文书已重新生成', 'success');
    }
}

function downloadDocument(docId) {
    const res = getCaseDocument(documentsCaseId, docId);
    if (!res) return;
    const { doc } = res;
    const content = getDocumentContent(doc);
    const blob = new Blob([doc.title + '\n\n' + stripHtml(content)], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.title + '.doc';
    a.click();
    URL.revokeObjectURL(url);
}

function stripHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
}

function deleteDocument(docId) {
    const cases = getCurrentCases();
    const caseItem = cases.find(c => c.id === documentsCaseId);
    if (!caseItem) return;
    
    if (!confirm('确定删除该文书？删除后不可恢复。')) return;
    caseItem.documents = caseItem.documents.filter(d => d.id !== docId);
    document.getElementById('documentsCount').textContent = caseItem.documents.length;
    renderDocumentsList();
    showNotification('文书已删除', 'success');
}

// ===== 编辑案件弹窗 =====
let editingCaseId = '';

function openEditCase(caseId) {
    editingCaseId = caseId;
    const cases = getCurrentCases();
    const caseItem = cases.find(c => c.id === caseId);
    if (!caseItem) return;

    const current = getCurrentBusiness();
    const labels = current.partiesLabels;
    document.getElementById('editPartyALabel').textContent = labels[0];
    document.getElementById('editPartyBLabel').textContent = labels[1];

    // v2.32: 首次解析完成后，编辑弹框预填 mock 识别结果（此前为空）
    // 解析未完成时不预填（识别结果尚未"提取"）；非首次解析案件沿用案件原有值
    const displayCase = { ...caseItem };
    const parseStats = getCaseParseStats(caseItem);
    const parseDone = parseStats.parsing === 0 && (caseItem.files || []).length > 0;
    if (caseItem.firstParsePending && parseDone && caseItem.parseResult) {
        displayCase.caseNumber = caseItem.parseResult.caseNumber || caseItem.caseNumber;
        displayCase.caseWord = caseItem.parseResult.caseWord || caseItem.caseWord;
        displayCase.cause = caseItem.parseResult.cause || caseItem.cause;
        displayCase.partyA = caseItem.parseResult.partyA || caseItem.partyA;
        displayCase.partyB = caseItem.parseResult.partyB || caseItem.partyB;
    }

    const causeText = document.getElementById('editCaseCauseText');
    const causeHidden = document.getElementById('editCaseCauseHidden');
    if (displayCase.cause) {
        causeHidden.value = displayCase.cause;
        causeText.textContent = displayCase.cause;
        causeText.classList.remove('placeholder');
    } else {
        causeHidden.value = '';
        causeText.textContent = '请选择案由';
        causeText.classList.add('placeholder');
    }

    document.getElementById('editCaseName').value = displayCase.caseName || '';
    document.getElementById('editCaseNumber').value = displayCase.caseNumber || '';

    const editCaseWordSelect = document.getElementById('editCaseWord');
    const editCaseWords = caseWordListByOrg[currentBusiness] || [];
    editCaseWordSelect.innerHTML = '<option value="">请选择案字</option>' +
        editCaseWords.map(w => `<option value="${w}">${w}</option>`).join('');
    editCaseWordSelect.value = displayCase.caseWord || '';

    document.getElementById('editPartyA').value = displayCase.partyA || '';
    document.getElementById('editPartyB').value = displayCase.partyB || '';
    // v1.39: 编辑时展示全部承办人（顿号分隔），保存时按分隔符拆分同步 handlers
    document.getElementById('editHandler').value = getCaseHandlers(caseItem).join('、');
    document.getElementById('editCaseDate').value = displayCase.date || '';

    document.getElementById('editOverlay').classList.add('show');
    document.getElementById('editDialog').classList.add('show');
}

function closeEditCase() {
    document.getElementById('editOverlay').classList.remove('show');
    document.getElementById('editDialog').classList.remove('show');
    editingCaseId = '';
}

function submitEditCase() {
    const caseName = document.getElementById('editCaseName').value.trim();
    if (!caseName) {
        showNotification('请填写案件名称', 'error');
        return;
    }
    
    const cases = getCurrentCases();
    const caseItem = cases.find(c => c.id === editingCaseId);
    if (!caseItem) return;
    
    const cause = document.getElementById('editCaseCauseHidden').value;
    const type = getCauseType(cause) || caseItem.type;
    
    caseItem.caseName = caseName;
    caseItem.caseNumber = document.getElementById('editCaseNumber').value.trim();
    caseItem.caseWord = document.getElementById('editCaseWord').value || '';
    caseItem.cause = cause;
    caseItem.type = type;
    caseItem.partyA = document.getElementById('editPartyA').value.trim();
    caseItem.partyB = document.getElementById('editPartyB').value.trim();
    // v1.39: 承办人支持多人——按顿号/逗号拆分，同步 handler 与 handlers
    const handlerText = document.getElementById('editHandler').value.trim();
    const handlerArr = handlerText ? handlerText.split(/[、,，]/).map(s => s.trim()).filter(Boolean) : [];
    const primaryHandler = handlerArr[0] || caseItem.handler || getCurrentUserName();
    caseItem.handler = primaryHandler;
    caseItem.handlers = handlerArr.length > 0 ? handlerArr : [primaryHandler];
    caseItem.date = document.getElementById('editCaseDate').value || caseItem.date;
    caseItem.updatedAt = new Date().toISOString().split('T')[0];

    // v2.32 / V1.2.21: 首次编辑保存即完成信息确认——移除「待确认」标与详情页确认提示条
    // （「新」标识由建案日期 createdAt 独立控制，不在此清除）
    if (caseItem.firstParsePending) {
        caseItem.firstParsePending = false;
        delete caseItem.parseResult;
    }

    saveBusinessSystems();
    renderCaseList();
    closeEditCase();
    showNotification('案件信息已更新', 'success');
}

// ===== 案由树形选择器 =====
let causeSelectorTarget = null; // 'create' | 'edit'
let selectedCauseValue = '';

function openCauseSelector(target) {
    causeSelectorTarget = target;
    const currentValue = target === 'create'
        ? (document.getElementById('createCaseCauseHidden')?.value || '')
        : (document.getElementById('editCaseCauseHidden')?.value || '');
    selectedCauseValue = currentValue;
    
    document.getElementById('causeSearchInput').value = '';
    renderCauseTree();
    document.getElementById('causeSelectorModal').classList.add('show');
}

function closeCauseSelector(event) {
    if (event && event.target !== document.getElementById('causeSelectorModal')) return;
    document.getElementById('causeSelectorModal').classList.remove('show');
    causeSelectorTarget = null;
}

function getCurrentCauseTree() {
    return causeTreeDataByOrg[currentBusiness] || causeTreeDataByOrg.court;
}

function renderCauseTree() {
    const container = document.getElementById('causeTreeContainer');
    const tree = getCurrentCauseTree();
    container.innerHTML = tree.map((l1, i1) => {
        const l1Escaped = l1.name.replace(/'/g, "\\'");
        return `
        <div class="cause-level-1 ${l1.expanded ? 'expanded' : ''}" data-level="1" data-index="${i1}">
            <div class="cause-level-1-item">
                <div class="cause-level-1-header" data-cause="${l1.name}" data-level="1" data-index="${i1}">
                    <i class="fas fa-chevron-right cause-expand-icon" onclick="event.stopPropagation(); toggleCauseLevel1(${i1})"></i>
                    <span class="cause-level-1-name" onclick="event.stopPropagation(); selectCause('${l1Escaped}')">${l1.name}</span>
                </div>
            </div>
            <div class="cause-level-2-container">
                ${l1.children.map((l2, i2) => {
                    if (typeof l2 === 'string') {
                        return renderCauseItem(l2, `l1-${i1}`);
                    }
                    const l2Escaped = l2.name.replace(/'/g, "\\'");
                    return `
                    <div class="cause-level-2 ${l2.expanded ? 'expanded' : ''}" data-level="2" data-index="${i1}-${i2}">
                        <div class="cause-level-2-header" data-cause="${l2.name}" data-level="2" data-index="${i1}-${i2}">
                            <i class="fas fa-chevron-right cause-expand-icon" onclick="event.stopPropagation(); toggleCauseLevel2(${i1}, ${i2})"></i>
                            <span class="cause-level-2-name" onclick="event.stopPropagation(); selectCause('${l2Escaped}')">${l2.name}</span>
                        </div>
                        <div class="cause-level-3-container">
                            ${(l2.children || []).map(c => renderCauseItem(c, `l2-${i1}-${i2}`)).join('')}
                        </div>
                    </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;
    }).join('');
    
    updateCauseSelection();
}

function renderCauseItem(causeName, groupKey) {
    return `
        <div class="cause-item ${selectedCauseValue === causeName ? 'selected' : ''}" data-cause="${causeName}" data-group="${groupKey}" onclick="selectCause('${causeName.replace(/'/g, "\\'")}')">
            <span class="cause-name">${causeName}</span>
            <i class="fas fa-check-circle cause-check"></i>
        </div>
    `;
}

function toggleCauseLevel1(index) {
    const tree = getCurrentCauseTree();
    tree[index].expanded = !tree[index].expanded;
    renderCauseTree();
}

function toggleCauseLevel2(i1, i2) {
    const tree = getCurrentCauseTree();
    const l2 = tree[i1].children[i2];
    if (typeof l2 !== 'string') {
        l2.expanded = !l2.expanded;
    }
    renderCauseTree();
}

function selectCause(causeName) {
    selectedCauseValue = causeName;

    if (causeSelectorTarget === 'edit') {
        document.getElementById('editCaseCauseHidden').value = causeName;
        document.getElementById('editCaseCauseText').textContent = causeName;
        document.getElementById('editCaseCauseText').classList.remove('placeholder');
    }
    
    updateCauseSelection();
    closeCauseSelector();
}

function updateCauseSelection() {
    document.querySelectorAll('#causeTreeContainer .cause-item').forEach(item => {
        item.classList.toggle('selected', item.dataset.cause === selectedCauseValue);
    });
    document.querySelectorAll('#causeTreeContainer .cause-level-1-header, #causeTreeContainer .cause-level-2-header').forEach(header => {
        const isSelected = header.dataset.cause === selectedCauseValue;
        header.classList.toggle('selected', isSelected);
        const nameEl = header.querySelector('.cause-level-1-name, .cause-level-2-name');
        if (nameEl) nameEl.classList.toggle('selected', isSelected);
    });
}

function filterCauseTree() {
    const keyword = document.getElementById('causeSearchInput').value.trim().toLowerCase();
    document.querySelectorAll('#causeTreeContainer .cause-item').forEach(item => {
        const name = item.querySelector('.cause-name').textContent.toLowerCase();
        const match = name.includes(keyword);
        item.style.display = match ? 'flex' : 'none';
        if (match && keyword) {
            let parent = item.closest('.cause-level-2');
            if (parent) parent.classList.add('expanded');
            parent = item.closest('.cause-level-1');
            if (parent) parent.classList.add('expanded');
        }
    });
}

// ===== 文书精修 =====
function openRefineModal(caseId, docId) {
    const res = getCaseDocument(caseId, docId);
    if (!res) return;
    refineState.caseId = caseId;
    refineState.docId = docId;
    refineState.messages = [];
    refineState.activeTab = 'original';
    refineState.originalContent = getDocumentContent(res.doc, 'original');
    refineState.revisedContent = getDocumentContent(res.doc, 'revised') || '';

    document.getElementById('refineDocTitle').textContent = res.doc.title;
    document.getElementById('refineCaseName').textContent = res.caseItem.caseName || res.caseItem.caseNumber || '-';
    document.getElementById('refineInput').value = '';
    document.getElementById('refineDialog').classList.add('show');
    document.getElementById('refineOverlay').classList.add('show');
    renderRefineChat();
    renderRefinePreview();
}

function closeRefineModal() {
    document.getElementById('refineDialog').classList.remove('show');
    document.getElementById('refineOverlay').classList.remove('show');
    refineState = { caseId: '', docId: '', messages: [], originalContent: '', revisedContent: '', activeTab: 'original' };
}

function renderRefineChat() {
    const container = document.getElementById('refineChatMessages');
    if (!container) return;
    if (refineState.messages.length === 0) {
        container.innerHTML = `
            <div class="refine-welcome">
                <div class="refine-welcome-icon"><i class="fas fa-magic"></i></div>
                <div class="refine-welcome-title">文书精修助手</div>
                <div class="refine-welcome-desc">请描述您希望如何调整这份文书，例如：<br>“补充违约金计算依据”“简化事实认定部分”“加强法律依据论述”</div>
            </div>
        `;
        return;
    }
    container.innerHTML = refineState.messages.map(m => `
        <div class="refine-message ${m.role}">
            <div class="refine-message-avatar"><i class="fas fa-${m.role === 'user' ? 'user' : 'robot'}"></i></div>
            <div class="refine-message-content">${escapeHtml(m.content)}</div>
        </div>
    `).join('');
    container.scrollTop = container.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function sendRefineMessage() {
    const input = document.getElementById('refineInput');
    const text = input.value.trim();
    if (!text) return;
    refineState.messages.push({ role: 'user', content: text });
    input.value = '';
    renderRefineChat();

    // 模拟 AI 思考与回复
    setTimeout(() => {
        const reply = generateRefineReply(text);
        refineState.messages.push({ role: 'assistant', content: reply });
        renderRefineChat();
    }, 600);
}

function generateRefineReply(userText) {
    const replies = [
        '已收到您的修改意见。我会结合案件材料和现行法律规定，对文书进行针对性调整。',
        '了解，我会重点优化这部分内容，确保表述更加准确、完整。',
        '好的，我将根据您的要求补充相关依据，并调整文书结构。'
    ];
    return replies[Math.floor(Math.random() * replies.length)];
}

function generateRevisedDocument() {
    if (refineState.messages.length === 0) {
        showNotification('请先输入修改意见', 'warning');
        return;
    }
    const res = getCaseDocument(refineState.caseId, refineState.docId);
    if (!res) return;

    // 模拟 AI 基于多轮对话生成修订稿：在原内容末尾追加修订说明
    const original = refineState.originalContent;
    const userNotes = refineState.messages.filter(m => m.role === 'user').map(m => m.content).join('；');
    const revisionSection = `
        <div style="margin-top:24px;padding-top:16px;border-top:2px dashed #2563eb;">
            <h3 style="color:#2563eb;font-size:14pt;margin-bottom:12px;">【AI 修订说明】</h3>
            <p style="text-indent:2em;margin-bottom:10px;">根据您的修改意见（${escapeHtml(userNotes)}），已对文书进行如下调整：</p>
            <p style="text-indent:2em;margin-bottom:10px;">1. 补充了相关法律依据与事实细节；</p>
            <p style="text-indent:2em;margin-bottom:10px;">2. 优化了文书结构与语言表达；</p>
            <p style="text-indent:2em;margin-bottom:10px;">3. 强化了裁判/处理理由的逻辑性与说服力。</p>
            <p style="text-align:right;color:#666;">修订时间：${new Date().toLocaleString()}</p>
        </div>
    `;
    const lastCloseIndex = original.lastIndexOf('</div>');
    if (lastCloseIndex === -1) {
        refineState.revisedContent = original + revisionSection;
    } else {
        refineState.revisedContent = original.slice(0, lastCloseIndex) + revisionSection + original.slice(lastCloseIndex);
    }
    refineState.activeTab = 'revised';
    renderRefinePreview();
    showNotification('修订稿已生成', 'success');
}

function saveRefinedVersion() {
    const res = getCaseDocument(refineState.caseId, refineState.docId);
    if (!res) return;
    if (!refineState.revisedContent) {
        showNotification('请先生成修订稿', 'warning');
        return;
    }
    const { caseItem, doc } = res;
    if (!doc.versions) doc.versions = [];
    // 移除旧的 revised 版本，保留 original
    doc.versions = doc.versions.filter(v => v.type !== 'revised');
    doc.versions.push({
        type: 'revised',
        content: refineState.revisedContent,
        createdAt: new Date().toISOString().split('T')[0],
        messages: JSON.parse(JSON.stringify(refineState.messages))
    });
    doc.updatedAt = new Date().toISOString().split('T')[0];
    caseItem.updatedAt = doc.updatedAt;
    saveBusinessSystems();
    addHistoryTask({
        type: 'refine',
        caseId: caseItem.id,
        caseName: caseItem.caseName || caseItem.caseNumber,
        docId: doc.id,
        docTitle: doc.title
    });
    if (documentsCaseId === refineState.caseId) {
        renderDocumentsList();
        document.getElementById('documentsCount').textContent = caseItem.documents.length;
    }
    showNotification('修订稿已保存', 'success');
    closeRefineModal();
}

function switchRefineTab(type) {
    refineState.activeTab = type;
    document.querySelectorAll('.refine-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === type));
    renderRefinePreview();
}

function renderRefinePreview() {
    const preview = document.getElementById('refinePreviewContent');
    if (!preview) return;
    const content = refineState.activeTab === 'original' ? refineState.originalContent : (refineState.revisedContent || '<div style="padding:40px;text-align:center;color:#999;">点击「生成修订稿」查看 AI 调整后的版本</div>');
    preview.innerHTML = content;
}

// ===== 全部文书面板 =====
let docsPanelSearch = '';

// v2.33: 打开「我的模板」「我的指令」「我的要件」页面
// 业务系统切换已在各页隐藏并固定默认法院，不再通过 URL 传 org 参数
function openMyTemplates() {
    window.open('my-templates.html', '_blank');
}
function openMyPrompts() {
    window.open('my-prompts.html', '_blank');
}
// 打开「我的要件」页面（无当前案由上下文，由用户在页面左侧案由列表自行选择）
function openMyElements() {
    window.open('my-elements.html', '_blank');
}

function openAllDocsPanel() {
    const panel = document.getElementById('docsFsPanel');
    const overlay = document.getElementById('docsFsOverlay');
    panel.classList.add('show');
    overlay.classList.add('show');
    docsPanelSearch = '';
    const searchInput = document.getElementById('docsFsSearchInput');
    if (searchInput) searchInput.value = '';
    renderAllDocs();
}

function closeAllDocsPanel() {
    document.getElementById('docsFsPanel').classList.remove('show');
    document.getElementById('docsFsOverlay').classList.remove('show');
}

function searchAllDocs() {
    docsPanelSearch = (document.getElementById('docsFsSearchInput') || {}).value || '';
    renderAllDocs();
}

function renderAllDocs() {
    const list = document.getElementById('docsFsList');
    if (!list) return;

    // 仅汇总当前业务系统下所有案件的文书
    const current = getCurrentBusiness();
    const allDocs = [];
    (current.cases || []).forEach(c => {
        (c.documents || []).forEach(doc => {
            allDocs.push({ ...doc, _caseName: c.caseName || c.caseNumber, _caseId: c.id });
        });
    });

    // 按生成时间倒序
    allDocs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    // 搜索
    let filtered = allDocs;
    if (docsPanelSearch) {
        const q = docsPanelSearch.toLowerCase();
        filtered = filtered.filter(d =>
            (d.title || '').toLowerCase().includes(q) ||
            (d._caseName || '').toLowerCase().includes(q)
        );
    }

    if (filtered.length === 0) {
        list.innerHTML = '<div class="docs-fs-empty"><i class="fas fa-file-alt"></i><div>暂无文书</div><div style="font-size:13px;margin-top:4px;">生成文书后将在此处展示</div></div>';
        return;
    }

    list.innerHTML = filtered.map(doc => {
        const version = (doc.versions && doc.versions.length) ? doc.versions[doc.versions.length - 1] : null;
        const wordCount = version ? version.wordCount : '';
        const duration = version ? version.duration : '';
        return `
        <div class="docs-fs-item">
            <div class="docs-fs-item-icon"><i class="fas fa-file-alt"></i></div>
            <div class="docs-fs-item-content">
                <div class="docs-fs-item-title">${doc.title || '未命名文书'}</div>
                <div class="docs-fs-item-meta">
                    <span class="docs-fs-item-case">${doc._caseName}</span>
                </div>
                <div class="docs-fs-item-info">
                    <span>${formatDateTime(doc.createdAt)}</span>
                    ${wordCount ? `<span>${wordCount.toLocaleString()}字</span>` : ''}
                    ${duration ? `<span>${duration}s</span>` : ''}
                    ${doc.versions && doc.versions.length > 1 ? `<span>${doc.versions.length}个版本</span>` : ''}
                </div>
            </div>
            <div class="docs-fs-item-actions">
                <button class="docs-fs-action-btn" onclick="viewDocFromPanel('${doc._caseId}','${doc.id}')"><i class="fas fa-eye"></i> 查看</button>
                <button class="docs-fs-action-btn" onclick="refineDocFromPanel('${doc._caseId}','${doc.id}')"><i class="fas fa-pen-nib"></i> 精修</button>
                <button class="docs-fs-action-btn" onclick="downloadDocFromPanel('${doc._caseId}','${doc.id}')"><i class="fas fa-download"></i> 下载</button>
                <button class="docs-fs-action-btn danger" onclick="deleteDocFromPanel('${doc._caseId}','${doc.id}')"><i class="fas fa-trash-alt"></i> 删除</button>
            </div>
        </div>`;
    }).join('');
}

function getPanelDocument(caseId, docId) {
    // v2.26: 适配 case-data.js 统一的 findCaseById 返回结构 { org, caseItem }
    const c = findCaseById(caseId)?.caseItem;
    if (!c) return null;
    const doc = (c.documents || []).find(d => d.id === docId);
    if (!doc) return null;
    return { caseItem: c, doc };
}

function viewDocFromPanel(caseId, docId) {
    closeAllDocsPanel();
    window.location.href = `document-detail.html?caseId=${caseId}&docId=${docId}`;
}

function refineDocFromPanel(caseId, docId) {
    closeAllDocsPanel();
    const res = getPanelDocument(caseId, docId);
    if (!res) return;
    const { caseItem, doc } = res;
    const content = getDocumentContent(doc);
    localStorage.setItem('refineContext', JSON.stringify({
        caseName: caseItem.caseName || caseItem.caseNumber || '',
        docTitle: doc.title || '法律文书',
        docContent: content
    }));
    const win = window.open('chat.html?refine=1', '_blank');
    if (!win) {
        showNotification('弹出窗口被阻止，请允许弹出窗口后重试', 'warning');
    }
}

function regenerateDocFromPanel(caseId, docId) {
    closeAllDocsPanel();
    window.location.href = `case-files.html?caseId=${caseId}&regenerateDocId=${docId}`;
}

function downloadDocFromPanel(caseId, docId) {
    const res = getPanelDocument(caseId, docId);
    if (!res) return;
    const { caseItem, doc } = res;
    const content = getDocumentContent(doc);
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
}

function deleteDocFromPanel(caseId, docId) {
    const res = getPanelDocument(caseId, docId);
    if (!res) return;
    const { caseItem, doc } = res;
    if (!confirm(`确定要删除文书「${doc.title || '未命名文书'}」吗？删除后不可恢复。`)) return;
    caseItem.documents = caseItem.documents.filter(d => d.id !== docId);
    caseItem.updatedAt = new Date().toISOString().split('T')[0];
    saveBusinessSystems();
    renderAllDocs();
    showNotification('文书已删除', 'success');
}

// v2.26: 删除重复的 findCaseById 定义，统一使用 case-data.js 的版本（返回 { org, caseItem }）
// 旧版本返回 caseItem 本身，与 getAllDocumentVersions/addDocumentVersion 等函数期望的 result.caseItem 不匹配

function formatDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', function() {
    // v1.72: 业务系统切换入口已隐藏，固定按法院业务运行；
    // 清理历史会话残留的其他业务值，避免指令模板等按 localStorage 业务键读取的配置错乱
    currentBusiness = 'court';
    localStorage.setItem('currentBusiness', 'court');

    loadColumnConfig();
    // v1.26: 清理页面刷新/关闭导致的异常挂起批量任务，避免阻塞新提交
    if (typeof cleanupBatchQueueState === 'function') cleanupBatchQueueState();
    updateCauseFilter();
    updateCaseWordFilter();
    updateHandlerFilter();
    renderCaseHeader();
    renderCaseList();

    // v2.32: 续接未完成的 mock 解析（页面刷新/切页中断的 parsing 文件）
    resumePendingParsing();

    // v2.32: 支持详情页提示条【去修改】跳转——自动打开对应案件的编辑弹框
    const openEditCaseId = sessionStorage.getItem('openEditCaseId');
    if (openEditCaseId) {
        sessionStorage.removeItem('openEditCaseId');
        setTimeout(() => {
            const result = findCaseById(openEditCaseId);
            if (result) openEditCase(openEditCaseId);
        }, 100);
    }

    // v1.36: 监听文件解析状态更新事件，自动刷新列表（mock 解析完成后触发）
    window.addEventListener('case-file-parse-updated', function(e) {
        renderCaseList();
    });

    // v1.37: 支持 ?openDocs=caseId 自动打开历史文书弹窗（任务 4.3，案件详情页入口）
    const urlParams = new URLSearchParams(window.location.search);
    const openDocsCaseId = urlParams.get('openDocs');
    if (openDocsCaseId) {
        // 延迟执行，确保 DOM 渲染完成
        setTimeout(() => {
            const result = findCaseById(openDocsCaseId);
            if (result) {
                // 若案件不在当前业务系统，先切换
                if (result.org !== currentBusiness) {
                    switchBusinessSystem(result.org);
                }
                openCaseDocuments(openDocsCaseId);
            } else {
                showNotification('未找到案件', 'warning');
            }
        }, 100);
    }

    document.getElementById('caseSearchInput').addEventListener('input', filterCases);
    document.getElementById('causeFilter').addEventListener('change', filterCases);
    document.getElementById('caseWordFilter').addEventListener('change', filterCases);
    // v1.83: 承办人可搜索下拉——输入即筛、聚焦展开候选、回车选首个、点击外部收起
    document.getElementById('handlerFilter').addEventListener('input', onHandlerInput);
    document.getElementById('handlerFilter').addEventListener('focus', openHandlerOptions);
    document.getElementById('handlerFilter').addEventListener('keydown', onHandlerKeydown);
    document.getElementById('handlerClearBtn').addEventListener('click', clearHandlerFilter);
    document.getElementById('handlerMenu').addEventListener('mousedown', function(e) {
        const opt = e.target.closest('[data-handler-option]');
        if (!opt) return;
        e.preventDefault(); // 避免输入框先失焦
        selectHandlerOption(opt.dataset.value);
    });
    document.getElementById('uploadDateStart').addEventListener('change', filterCases);
    document.getElementById('uploadDateEnd').addEventListener('change', filterCases);

    // 文书精修输入框支持 Ctrl+Enter 发送
    const refineInput = document.getElementById('refineInput');
    if (refineInput) {
        refineInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                sendRefineMessage();
            }
        });
    }

    document.addEventListener('click', function(e) {
        // v1.83: 点击承办人组件外部收起候选菜单
        const handlerCombo = document.getElementById('handlerCombo');
        if (handlerCombo && !handlerCombo.contains(e.target)) closeHandlerOptions();
        const panel = document.getElementById('colConfigPanel');
        const configBtn = document.querySelector('.col-config-toolbar-btn');
        if (panel && panel.classList.contains('show') && !panel.contains(e.target) && (!configBtn || !configBtn.contains(e.target))) {
            panel.classList.remove('show');
            if (configBtn) configBtn.classList.remove('active');
        }
    });
    
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const genModal = document.getElementById('genModal');
            if (genModal && genModal.classList.contains('show')) {
                closeGenModal();
            }
            if (document.getElementById('createCaseDialog').classList.contains('show')) {
                closeCreateCaseDialog();
            }
            if (document.getElementById('syncDialog').classList.contains('show')) {
                closeSyncDialog();
            }
            if (document.getElementById('ocrDialog').classList.contains('show')) {
                closeOcrPanel();
            }
            if (document.getElementById('documentsDialog').classList.contains('show')) {
                closeCaseDocuments();
            }
            if (document.getElementById('editDialog').classList.contains('show')) {
                closeEditCase();
            }
            if (document.getElementById('causeSelectorModal').classList.contains('show')) {
                closeCauseSelector();
            }
            if (document.getElementById('refineDialog').classList.contains('show')) {
                closeRefineModal();
            }
            if (document.getElementById('docsFsPanel').classList.contains('show')) {
                closeAllDocsPanel();
            }
        }
    });
});
