// v1.92 AI问答独立页：左栏案件资料（只读）+ 右栏复用原对话组件 + 底部生成文书入口
// 复用 case-files.js 提供的函数库（会话 / 存要件 / 存笔记 / 要件读写等），不复制实现、不改数据结构。

function initAiChatPage() {
    const cid = new URLSearchParams(window.location.search).get('caseId');
    if (!cid) { showNotification('未指定案件 ID', 'error'); return; }
    const result = findCaseById(cid);
    if (!result) { showNotification('案件不存在', 'error'); return; }

    // 全局变量来自 case-files.js（同页共享全局词法作用域）
    caseId = cid;
    caseItem = result.caseItem;
    org = result.org || 'court';
    currentBusiness = org;
    try { localStorage.setItem('currentBusiness', org); } catch (e) {}

    const info = document.getElementById('aiqCaseInfo');
    if (info) info.textContent = (caseItem.caseName || '案件材料') + (caseItem.caseNumber ? ' · ' + caseItem.caseNumber : '');

    // 会话：按案件加载；无会话时自动建一条空会话（沿用 v1.87 口径，零迁移）
    loadCaseAiChatSessions();
    if (!aiChatSessions.length) createAiChatSession({ silent: true });
    renderAiChat();

    renderAiChatCasePanel();
    setTimeout(function () { const i = document.getElementById('aiqInput'); if (i) i.focus(); }, 120);
}

function renderAiChatCasePanel() {
    if (!caseItem) return;

    // 材料：仅展示已解析文件，保持与问答检索范围口径一致
    const files = getAiChatMaterialFiles();
    const parsed = files.filter(f => f && f.parseStatus === 'success');
    const materialList = document.getElementById('aiqMaterialList');
    if (materialList) {
        materialList.innerHTML = parsed.length
            ? parsed.map(f => '<div class="aiq-case-item" title="' + escapeHtmlForElements(f.name) + '"><i class="fas fa-file-alt"></i><span>' + escapeHtmlForElements(f.name) + '</span></div>').join('')
            : '<div class="aiq-case-empty">暂无已解析材料</div>';
    }
    setText('aiqMaterialCount', parsed.length);

    // 要件：标准 / 我的 / 个案合并展示（只读）
    const data = loadCaseElementsAll() || { standard: [], mine: [], case: [] };
    const elements = [].concat(data.standard || [], data.mine || [], data.case || []).filter(p => p && p.name);
    const elementList = document.getElementById('aiqElementList');
    if (elementList) {
        elementList.innerHTML = elements.length
            ? elements.map(p => '<div class="aiq-case-item" title="' + escapeHtmlForElements(p.name) + '"><i class="fas fa-puzzle-piece"></i><span>' + escapeHtmlForElements(p.name) + '</span></div>').join('')
            : '<div class="aiq-case-empty">尚未配置要件</div>';
    }
    setText('aiqElementCount', elements.length);

    // 法条：读已保存的检索结果；未检索时给出返回详情页的引导
    try { if (typeof initCaseLaws === 'function') initCaseLaws(); } catch (e) {}
    const laws = (caseLawsState && caseLawsState.status === 'done' && Array.isArray(caseLawsState.items)) ? caseLawsState.items : [];
    const lawList = document.getElementById('aiqLawList');
    if (lawList) {
        lawList.innerHTML = laws.length
            ? laws.map(l => '<div class="aiq-case-item" title="' + escapeHtmlForElements(l.name || '') + '"><i class="fas fa-gavel"></i><span>' + escapeHtmlForElements(l.name || l.content || '适用法条') + '</span></div>').join('')
            : '<div class="aiq-case-empty">请在案件详情页确认适用法条</div>';
    }
    setText('aiqLawCount', laws.length);
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value);
}

function backToCase() {
    if (!caseItem) { window.location.href = 'cases.html'; return; }
    window.location.href = 'case-files.html?caseId=' + encodeURIComponent(caseItem.id);
}

// v1.92: 带问答沉淀回详情页生成。要件/笔记已各自落 localStorage，此处仅传递提示上下文；
// 不新增埋点、不改任何数据结构，详情页读取后 toast 一次即清除。
function generateFromAiChat() {
    if (!caseItem) return;
    // 按本案全部会话统计沉淀（用户可能在别的会话里存入，不应漏带）
    const savedCount = aiChatSessions.reduce(function (n, sess) {
        const msgs = Array.isArray(sess.messages) ? sess.messages : [];
        return n + msgs.filter(function (m) {
            return m.role === 'ai' && (m.savedToElements || m.savedToDocument);
        }).length;
    }, 0);
    try {
        sessionStorage.setItem('aiChatGenContext', JSON.stringify({
            caseId: caseItem.id, savedCount: savedCount, from: 'ai-chat', ts: Date.now()
        }));
    } catch (e) {}
    window.location.href = 'case-files.html?caseId=' + encodeURIComponent(caseItem.id);
}

document.addEventListener('DOMContentLoaded', initAiChatPage);
