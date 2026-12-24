const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');

function compile(relative, overrides = {}) {
  const file = path.join(__dirname, '..', relative);
  const mod = new Module(file, module);
  mod.paths = module.paths;
  mod.require = id => Object.hasOwn(overrides, id) ? overrides[id] : require(id);
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  mod._compile(output.outputText, file);
  return mod.exports;
}
const grade = compile('lib/assessment-gradebook.ts');
const students = Array.from({ length: 64 }, (_, i) => ({ id: `student-${i}`, name: `Mentee ${String(i).padStart(2, '0')}` }));
function payload(programId = 'web', batchId = 'batch-11') {
  return { programId, batchId, students, legacyStudentIds: students.slice(0, 16).map(s => s.id), isReadOnly: false, competencies: [], rubrikAssessments: [], programCompetencies: [], assignments: [], competencyScores: [], externalScores: [], attendanceScores: {} };
}

// Evaluate the actual existing table component with deterministic React hooks and
// synthetic props. No Next server, backend, browser, network, or credentials.
function tableHarness(extra = {}) {
  const state = [];
  let index = 0;
  const notices = [];
  const toast = Object.assign(message => notices.push(message), { error: message => notices.push(message), success: message => notices.push(message) });
  const hooks = { ...React, useState(initial) { const key = index++; if (!(key in state)) state[key] = typeof initial === 'function' ? initial() : initial; return [state[key], update => { state[key] = typeof update === 'function' ? update(state[key]) : update; }]; }, useMemo: fn => fn(), useEffect() {}, useRef: initial => ({ current: initial }) };
  const ui = new Proxy({}, { get: (_, name) => name === '__esModule' ? false : props => React.createElement('div', null, props.children) });
  const readiness = compile('components/certificate-print/certificate-readiness.ts');
  const overrides = { '@/lib/config': { API_BASE_URL: 'http://fixture.invalid' }, '@/lib/assessment-gradebook': grade, '@/components/certificate-print/certificate-readiness': readiness, 'react': hooks, 'next/link': props => React.createElement('a', null, props.children), 'sonner': { toast }, 'lucide-react': ui };
  for (const name of ['button', 'badge', 'card', 'tabs']) overrides[`@/components/ui/${name}`] = ui;
  const { MentorAssessmentView } = compile('app/dashboard/components/mentor/mentor-assessment-view.tsx', overrides);
  const saved = [];
  const props = { activeSubTab: 'assessment', allStudents: students, legacyStudentIds: students.slice(0, 16).map(s => s.id), competencies: [{ id: 'comp', name: 'Syllabus', category: 'Technical' }], rubrikAssessments: [{ id: 'micro', name: 'Initial', phase: 'Micro', competencies: [{ competencyId: 'comp', weight: 1 }] }, { id: 'massive', name: 'Final', phase: 'Massive' }], externalScores: [{ studentId: 'student-63', rubrikAssessmentId: 'massive', score: 94 }], competencyScores: [{ studentId: 'student-0', competencyId: 'comp', score: 81 }, { studentId: 'student-63', competencyId: 'comp', score: 92 }], calculateCompetencyScore: () => null, onOpenAddCompetency() {}, setEditingCompetency() {}, handleDeleteCompetency() {}, setEditingWeightCompetency() {}, handleSaveDirectCompetencyScore: (...args) => saved.push(args), onSaveDirectScoresBulk: async cells => saved.push(cells), ...extra };
  return { render() { index = 0; return MentorAssessmentView(props); }, saved, notices, props };
}
function nodes(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate));
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}
function content(tree) { if (Array.isArray(tree)) return tree.map(content).join(''); if (tree == null || typeof tree === 'boolean') return ''; if (typeof tree !== 'object') return String(tree); return content(tree.props?.children); }
const firstTable = tree => nodes(tree, node => node.type === 'table')[0];
const rows = tree => nodes(firstTable(tree), node => node.type === 'tr' && nodes(node, child => child.type === 'td').length > 0);
const button = (tree, label) => nodes(tree, node => typeof node.props?.onClick === 'function' && content(node).trim() === label)[0];

test('the existing paginated table renders all 64 unique rows, minimum 65.0 threshold, supports expanding up to 1000 rows, and has no names panel', () => {
  const harness = tableHarness();
  const seen = [];
  for (let page = 1; page <= 7; page++) {
    const tree = harness.render();
    const current = rows(tree);
    assert.equal(current.length, page === 7 ? 4 : 10);
    for (const row of current) seen.push(row.key);
    if (page === 1) assert.match(content(current[0]), /81\.0/);
    if (page === 7) {
      assert.match(content(current[3]), /92\.0/);
      assert.equal(nodes(current[3], cell => cell.type === 'td').at(-1).props.onDoubleClick, undefined);
      assert.match(content(current[0]), /65\.0/);
      assert.doesNotMatch(content(current[0]), /—/);
    }
    if (page < 7) button(tree, 'Selanjutnya').props.onClick();
  }
  assert.equal(new Set(seen).size, 64);
  const tree = harness.render();
  assert.doesNotMatch(content(tree), /Semua Mentee Program/);
  const pageSizeSelect = nodes(tree, node => node.type === 'select' && node.props['aria-label'] === 'Tampilkan per halaman')[0];
  assert.ok(pageSizeSelect);
  const optionValues = nodes(pageSizeSelect, node => node.type === 'option').map(node => node.props.value);
  assert.deepEqual(optionValues, [10, 25, 50, 100, 1000]);
  pageSizeSelect.props.onChange({ target: { value: '1000' } });
  const expandedTree = harness.render();
  assert.equal(rows(expandedTree).length, 64);
});

test('search and sorting operate over the full display roster', () => {
  const harness = tableHarness();
  let tree = harness.render();
  const search = nodes(tree, node => node.type === 'input' && node.props.type === 'text')[0];
  search.props.onChange({ target: { value: 'Mentee 63' } });
  tree = harness.render();
  assert.equal(rows(tree).length, 1);
  assert.match(content(rows(tree)[0]), /92\.0/);
  assert.equal(grade.filterGradeStudents(students, '', 'desc')[0].id, 'student-63');
});

test('double click and paste retain legacy eligibility and skip newly visible rows', async () => {
  global.HTMLElement = class HTMLElement {};
  Object.defineProperty(global, 'navigator', { configurable: true, value: { clipboard: { readText: async () => '70\n71\n72\n73\n74\n75\n99\n99\n99\n99' } } });
  const harness = tableHarness();
  let tree = harness.render();
  // Page two contains six old rows and four new display-only rows.
  button(tree, 'Selanjutnya').props.onClick();
  tree = harness.render();
  const cells = rows(tree).map(row => nodes(row, cell => cell.type === 'td').at(-1));
  assert.equal(typeof cells[0].props.onDoubleClick, 'function');
  assert.equal(cells[6].props.onDoubleClick, undefined);
  const rootKeyHandler = nodes(tree, node => typeof node.props?.onKeyDown === 'function')[0];
  rootKeyHandler.props.onKeyDown({ target: {}, ctrlKey: true, key: 'v', preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  tree = harness.render();
  button(tree, 'Simpan').props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.saved[0].length, 6);
  assert.deepEqual(harness.saved[0].map(cell => cell.studentId), students.slice(10, 16).map(s => s.id));
  const readOnly = tableHarness({ isReadOnly: true }).render();
  assert.equal(nodes(rows(readOnly)[0], cell => cell.type === 'td').at(-1).props.onDoubleClick, undefined);
});

test('editableStudentIds enables double click and paste for assigned mentors while keeping CSV import hidden when legacyStudentIds is empty', async () => {
  global.HTMLElement = class HTMLElement {};
  Object.defineProperty(global, 'navigator', { configurable: true, value: { clipboard: { readText: async () => '88\n89' } } });
  const harness = tableHarness({ legacyStudentIds: [], editableStudentIds: students.map(s => s.id) });
  let tree = harness.render();
  assert.equal(nodes(tree, node => node.type === 'input' && node.props.type === 'file').length, 0);
  const cells = rows(tree).map(row => nodes(row, cell => cell.type === 'td').at(-1));
  assert.equal(typeof cells[0].props.onDoubleClick, 'function');
  const rootKeyHandler = nodes(tree, node => typeof node.props?.onKeyDown === 'function')[0];
  rootKeyHandler.props.onKeyDown({ target: {}, ctrlKey: true, key: 'v', preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve));
  tree = harness.render();
  button(tree, 'Simpan').props.onClick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(harness.saved[0].length, 2);
  assert.deepEqual(harness.saved[0].map(cell => cell.studentId), ['student-0', 'student-1']);
});

test('Initial/Final formulas, imported precedence, shared assignment deduplication, and absent data', () => {
  const assignments = [{ id: 'a', competency: 'Syllabus', weight: 1, submissions: [{ studentId: 'student-63', score: 89 }] }];
  assert.equal(grade.assignmentGrade('student-63', 'comp', [{ id: 'comp', name: 'Syllabus' }], [...assignments, ...assignments]), 89);
  assert.equal(grade.assignmentGrade('missing', 'comp', [], assignments), null);
  const micro = { id: 'micro', competencies: [{ competencyId: 'comp', weight: 1 }] };
  assert.equal(grade.rubricGrade('student-63', micro, [micro], [], [{ studentId: 'student-63', competencyId: 'comp', score: 92 }], () => null, false), 92);
  assert.equal(grade.rubricGrade('student-63', { id: 'massive' }, [], [{ studentId: 'student-63', rubrikAssessmentId: 'massive', score: 94 }], [], () => null, false), 94);
  assert.equal(grade.rubricGrade('missing', micro, [micro], [], [], () => null, false), null);
  assert.equal(grade.rubricGrade('old', micro, [micro], [], [], () => null, true), 65);
  const partialRubric = { id: 'cca', competencies: [{ competencyId: 'att', weight: 0.2 }, { competencyId: 'collab', weight: 0.8 }] };
  const expectedPartial = 65 * 0.2 + 92 * 0.8;
  assert.equal(grade.rubricGrade('student-63', partialRubric, [partialRubric], [], [{ studentId: 'student-63', competencyId: 'collab', score: 92 }], () => null, false), expectedPartial);
  assert.equal(grade.rubricGrade('missing', partialRubric, [partialRubric], [], [], () => null, false), null);
  assert.equal(grade.canEditGrade('student-63', ['student-0'], false), false);
});

test('loads selected program/batch, deduplicates by ID, rejects failures and mismatched responses', async () => {
  const request = async (url, options) => { assert.match(url, /batch-11\/recap-classes\?view=program&programId=web/); assert.equal(options.credentials, 'include'); return { ok: true, json: async () => ({ ...payload(), students: [...students, students[0]] }) }; };
  assert.equal((await grade.loadAssessmentGradebook('http://fixture.invalid', 'batch-11', 'web', new AbortController().signal, request)).students.length, 64);
  await assert.rejects(grade.loadAssessmentGradebook('', 'batch-11', 'web', new AbortController().signal, async () => ({ ok: false })), /Gagal/);
  await assert.rejects(grade.loadAssessmentGradebook('', 'batch-11', 'web', new AbortController().signal, async () => ({ ok: true, json: async () => payload('ai') })), /tidak sesuai/);
});

test('scope switches and unmounts ignore stale successes and failures even if a request ignores abort', async () => {
  let resolveOld;
  const observed = [];
  let oldSignal;
  const cancel = grade.watchAssessmentGradebook('', 'batch-11', 'web', value => observed.push(value.programId), () => observed.push('old-error'), (_url, options) => { oldSignal = options.signal; return new Promise(resolve => { resolveOld = resolve; }); });
  cancel();
  assert.equal(oldSignal.aborted, true);
  grade.watchAssessmentGradebook('', 'batch-11', 'ai', value => observed.push(value.programId), () => observed.push('new-error'), async () => ({ ok: true, json: async () => payload('ai') }));
  await new Promise(resolve => setImmediate(resolve));
  resolveOld({ ok: true, json: async () => payload() });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(observed, ['ai']);
  const cancelFailure = grade.watchAssessmentGradebook('', 'batch-11', 'web', () => observed.push('stale'), () => observed.push('stale-error'), async () => { throw new Error('offline'); });
  cancelFailure();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(observed, ['ai']);
});
