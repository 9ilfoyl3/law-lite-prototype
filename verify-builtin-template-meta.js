/**
 * V1.2.30 缺陷复现 + 修复验证（真实加载路径）
 *
 * 上一轮的教训：验证脚本直接读 case-data.js 的默认常量，没走「localStorage 覆盖」这条运行时路径，
 * 所以"验证通过"而实际页面无效。本脚本改为构造陈旧 localStorage 数据，跑完整加载链路。
 *
 * 场景 A（复现缺陷）：源文件去掉 applyBuiltinTemplateMetaAll() 调用 + 陈旧 localStorage
 *   → 期望：内置模板仍是「名称字符串」，content 为空（对应页面上的「无 N 章 + 空态预览」）
 * 场景 B（修复后）：源文件原样 + 同一份陈旧 localStorage
 *   → 期望：content 被兜底补全，「一审普通程序」7 章、「简易程序」5 章，且已回写 localStorage
 * 场景 C（版本号变化路径）：_dataVersion 与代码不同，管理端显式覆盖同 key
 *   → 期望：管理端自定义内容不得被兜底冲掉
 * 场景 D：管理端停用的内置模板 → 期望：不被兜底复活
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = __dirname;
const KEY = 'caseAssistant_businessSystems';
const ADMIN_KEY = 'adminDocTemplates';
const SRC = fs.readFileSync(path.join(ROOT, 'js', 'case-data.js'), 'utf8');

const noop = () => {};
function makeStore(seed) {
    const m = new Map(Object.entries(seed || {}));
    return {
        getItem: k => (m.has(k) ? m.get(k) : null),
        setItem: (k, v) => m.set(k, String(v)),
        removeItem: k => m.delete(k),
        clear: () => m.clear(),
        _dump: () => Object.fromEntries(m)
    };
}
function run(src, seed, label) {
    const store = makeStore(seed);
    const sandbox = {
        localStorage: store,
        console: { log: noop, warn: noop, error: noop, info: noop, debug: noop },
        setTimeout: () => 0,
        clearTimeout: noop,
        setInterval: () => 0,
        window: { dispatchEvent: noop, addEventListener: noop, location: { search: '' } },
        CustomEvent: function () {},
        navigator: { userAgent: 'node' },
        document: {
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
            createElement: () => ({
                style: {}, classList: { add: noop, remove: noop },
                appendChild: noop, remove: noop, setAttribute: noop, addEventListener: noop, innerHTML: ''
            }),
            body: { appendChild: noop },
            addEventListener: noop
        }
    };
    const ctx = vm.createContext(sandbox);
    vm.runInContext(src, ctx, { filename: label + ':case-data.js' });
    return { ctx, store, q: expr => vm.runInContext(expr, ctx) };
}

// 章节数：与 case-files.js parseTemplateSections 同为「按行解析」，此处按序号行计数
function countSections(content) {
    if (typeof content !== 'string' || !content) return 0;
    return content.split('\n').filter(l => /^\s*\d+\s*[.、]/.test(l)).length;
}

let failures = 0;
function check(name, cond, detail) {
    console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  -> ' + detail : ''));
    if (!cond) failures++;
}

// ---- 第一步：先跑一次"干净浏览器"，拿到当前代码生成的最新数据，再把它降级成旧形态 ----
const fresh = run(SRC, {}, 'fresh');
const freshData = JSON.parse(fresh.store._dump()[KEY]);
const freshCourtTpls = freshData.court.docTemplates;
console.log('[seed] 干净环境生成的内置模板数:', Object.keys(freshCourtTpls).length);
check('干净环境：模板已是对象且含 content',
    typeof freshCourtTpls['judgment-civil-1st'] === 'object' && countSections(freshCourtTpls['judgment-civil-1st'].content) === 7);

// 降级为旧形态：模板值退回「名称字符串」，并保留旧的 DATA_VERSION 语义（与当前代码一致 → 迁移块会被跳过）
const staleData = JSON.parse(JSON.stringify(freshData));
Object.keys(staleData.court.docTemplates).forEach(k => {
    staleData.court.docTemplates[k] = freshCourtTpls[k].name;   // 旧形态：只有名称
});
const STALE = { [KEY]: JSON.stringify(staleData) };
console.log('[seed] 陈旧数据形态: docTemplates["judgment-civil-1st"] =',
    JSON.stringify(staleData.court.docTemplates['judgment-civil-1st']));

// ---- 场景 A：复现缺陷（去掉兜底调用，等价于 V1.2.29 的行为）----
console.log('\n场景 A：陈旧 localStorage + 无兜底（复现 V1.2.29 的页面现象）');
const srcNoFill = SRC.replace('applyBuiltinTemplateMetaAll();', '/* applyBuiltinTemplateMetaAll(); 停用用于复现 */');
check('兜底调用确实被移除', srcNoFill !== SRC);
const A = run(srcNoFill, STALE, 'A');
const aTpl = A.q('getCurrentTemplates()["judgment-civil-1st"]');
const aContent = (aTpl && typeof aTpl === 'object') ? aTpl.content : '';
check('A: 模板是无 content 的旧形态（复现"无 N 章 / 预览空态"）',
    typeof aTpl === 'string' || !aContent, 'type=' + typeof aTpl + ' sections=' + countSections(aContent));

// ---- 场景 B：修复后 ----
console.log('\n场景 B：陈旧 localStorage + 兜底（当前代码）');
const B = run(SRC, STALE, 'B');
const bTpl = B.q('getCurrentTemplates()["judgment-civil-1st"]');
const bSimple = B.q('getCurrentTemplates()["judgment-civil-simple"]');
const bExec = B.q('getCurrentTemplates()["execution-notice"]');
check('B: 一审普通程序 = 7 章', countSections(bTpl.content) === 7, 'sections=' + countSections(bTpl.content));
check('B: 简易程序 = 5 章', countSections(bSimple.content) === 5, 'sections=' + countSections(bSimple.content));
check('B: 两者章节结构不同', bTpl.content !== bSimple.content);
// V1.2.32: scene 字段已移除（原产品数据模型无此项），改为断言其【不存在】
check('B: scene 字段已彻底移除（V1.2.32）', !('scene' in bTpl), JSON.stringify(Object.keys(bTpl)));
check('B: 含「法律适用依据」章节（法条演示链路依赖）', /法律适用依据/.test(bTpl.content));
check('B: 执行通知书不再与判决书同构', countSections(bExec.content) === 4 && /执行依据/.test(bExec.content));
check('B: docType 正确（判决书类型下才出现）',
    bTpl.docType === 'judgment' && bExec.docType === 'execution', bTpl.docType + '/' + bExec.docType);
const persisted = JSON.parse(B.store._dump()[KEY]);
check('B: 兜底结果已回写 localStorage（下次加载仍有效）',
    countSections(persisted.court.docTemplates['judgment-civil-1st'].content) === 7);

// ---- 场景 C：版本号变化路径 + 管理端显式覆盖 ----
console.log('\n场景 C：版本号变化 + 管理端对同 key 的显式覆盖');
const staleVer = JSON.parse(JSON.stringify(staleData));
staleVer._dataVersion = '1.18';   // 与代码 DATA_VERSION 不同 → 迁移块会执行
const customContent = '1. 管理端自定义章节A\n2. 管理端自定义章节B';
const SEED_C = {
    [KEY]: JSON.stringify(staleVer),
    [ADMIN_KEY]: JSON.stringify({ court: { 'judgment-civil-1st': { name: '民事判决书（一审普通程序）', docType: 'judgment', content: customContent, enabled: true } } })
};
const C = run(SRC, SEED_C, 'C');
const cTpl = C.q('getCurrentTemplates()["judgment-civil-1st"]');
const cSimple = C.q('getCurrentTemplates()["judgment-civil-simple"]');
check('C: 管理端自定义内容未被兜底覆盖', cTpl.content === customContent, 'sections=' + countSections(cTpl.content));
check('C: 未自定义的内置模板仍被补全', countSections(cSimple.content) === 5);

// ---- 场景 D：管理端停用的内置模板不得被复活 ----
console.log('\n场景 D：管理端停用的内置模板');
const SEED_D = {
    [KEY]: JSON.stringify(staleVer),
    [ADMIN_KEY]: JSON.stringify({ court: { __builtinDisabled__: ['execution-notice'] } })
};
const D = run(SRC, SEED_D, 'D');
const dTpls = D.q('Object.keys(getCurrentTemplates())');
check('D: 已停用的 execution-notice 未被兜底复活', dTpls.indexOf('execution-notice') < 0);
check('D: 未停用的模板仍在且已补全', dTpls.indexOf('judgment-civil-1st') >= 0 && countSections(D.q('getCurrentTemplates()["judgment-civil-1st"].content')) === 7);

// ---- 场景 E：defaultDocTemplatesByOrg 仍为「key → 名称」字符串（管理端兼容）----
console.log('\n场景 E：管理端派生数据兼容性');
check('E: defaultDocTemplatesByOrg.court 仍是名称字符串映射',
    typeof fresh.q('defaultDocTemplatesByOrg.court["judgment-civil-1st"]') === 'string',
    fresh.q('defaultDocTemplatesByOrg.court["judgment-civil-1st"]'));
check('E: BUILTIN_DOC_TEMPLATE_META.court 有 9 个模板',
    fresh.q('Object.keys(BUILTIN_DOC_TEMPLATE_META.court).length') === 9);

// ---- 场景 F：管理端记录里的内置 key content 为空（initCaseData 每次加载都会写回空值）----
// 这是"兜底必须排在最后一次 initCaseData 之后"的回归测试：
// 若兜底放在其之前，mergeAdminDocTemplates 会把空 content 再写回去，页面上依旧是空态预览。
console.log('\n场景 F：管理端记录里内置模板 content 为空');
const SEED_F = {
    [KEY]: JSON.stringify(staleData),
    [ADMIN_KEY]: JSON.stringify({ court: { 'judgment-civil-1st': { name: '民事判决书（一审普通程序）', docType: 'judgment', content: '', enabled: true } } })
};
const F = run(SRC, SEED_F, 'F');
check('F: 空 content 的管理端记录被兜底补全', countSections(F.q('getCurrentTemplates()["judgment-civil-1st"].content')) === 7,
    'sections=' + countSections(F.q('getCurrentTemplates()["judgment-civil-1st"].content')));

console.log('\n===== ' + (failures ? 'FAILED: ' + failures : 'ALL CHECKS PASSED') + ' =====');
process.exit(failures ? 1 : 0);
