import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { AGENTS } from '../src/agents.mjs';
import { plain, size } from '../src/draw.mjs';
import { NOTHING, withTasks } from '../src/factories.mjs';
import { whereTo } from '../src/flow.mjs';
import { commandOf, fill, formOf, newRole, newTask } from '../src/form.mjs';
import { diffOf, liveOf, press } from '../src/open.mjs';
import { load, said, standing } from '../src/run.mjs';
import { choices, frame, readToEnd } from '../src/screen.mjs';
import { taskLine, taskOf } from '../src/tasks.mjs';
import { CLI, project } from './helpers.mjs';

const now = Date.parse('2026-12-26T12:00:00Z');
const began = '2026-12-26T11:50:00Z';
const roles = { lead: { file: 'f/roles/lead.md' }, builder: { file: 'f/roles/builder.md', edits: true }, reviewer: { file: 'f/roles/reviewer.md', reviews: true } };
const step = (id, title, by, next) => ({ id, title, by: [by], next: next.map((to) => ({ to })), asks: [] });
const flow = { id: 'feature', file: 'f/workflows/feature.md', roles, steps: [step('build', '1. Build', 'builder', ['review']), step('review', '2. Review', 'reviewer', ['build', 'merge']), step('merge', '3. Merge', 'lead', ['end'])] };
const did = (n, id, role, worker, more) => ({ n, step: id, role, worker, reads: role === 'reviewer', ok: true, seconds: 120, began, handover: '', ...more });
const run = (...steps) => ({ id: 't1', task: 'Export notes', project: '/one', base: 'a'.repeat(40), branch: 'openfactory-t1', work: '/runs/t1/work', flow, steps });
const built = did(1, 'build', 'builder', 'claude', { next: 'review', agent: 'claude-code', session: 's1', changed: true, handover: 'Built it.\nNext: review' });
const passed = did(2, 'review', 'reviewer', 'codex', { next: 'merge', agent: 'codex', session: 's2', handover: 'A blank name is still taken.\nNext: merge' });
const helpers = [{ name: 'Claude Code' }, { name: 'Codex' }];
const at = (r, more = {}) => { const s = withTasks({ ...NOTHING, at: now, apart: { working: [], needs: [], live: true } }, [r], '/one'); const state = { factories: [{ name: 'one', folder: '/one' }], status: { '/one': s }, at: 1, tab: 2, from: 0, now, helpers, ...more }; return { ...state, open: choices(state)[0] }; };
const shows = (state, dims = { width: 132, height: 90 }) => { const all = frame(state, dims); for (const l of all) assert.ok(size(l) <= dims.width, plain(l)); assert.equal(all.length, dims.height); return all.map(plain).join('\n'); };

test('the page of a finished review shows the way, who did it, what changed and what is still open', () => {
  const state = at(run(built, passed), { changed: { id: 'task:t1', files: [{ file: 'export.js', plus: 86, minus: 4 }, { file: 'new.js', plus: null, minus: 0 }], plus: 86, minus: 4 } });
  const page = shows(state);
  for (const part of [/Your call/, /Build +Review +Merge/, /Claude +⬡ ChatGPT +for lead/, /What happened/, /Ready for "Merge"/, /2 files +│?.*\+86 -4/, /The review by codex said[^]*A blank name is still taken/, /Enter.*Have Claude Code do it/, /OpenFactory itself never merges, and ran no check of its own/]) assert.match(page, part);
  assert.doesNotMatch(page, /tests? pass/i);
  shows(state, { width: 80, height: 24 }); shows(state, { width: 60, height: 14 });
  assert.match(shows(at(run(built, passed, did(3, 'build', 'builder', 'claude', { next: 'merge', changed: true })))), /Files changed after this review/);
  assert.match(shows(at(run({ ...built, next: 'merge' }))), /Nobody has reviewed this/);
});

test('Enter has the own agent do it only after its words were read, b sends it back to who built it', () => {
  const state = at(run(built, passed));
  const early = press(state, 'return', { ready: false, long: 90, high: 20 });
  assert.deepEqual([early.start, early.from], [undefined, 70]);
  assert.deepEqual(press(state, 'return', { ready: true }).start, { helper: 0, task: state.open.task });
  assert.equal(readToEnd(state, Array(200).fill(''), { width: 132, height: 38 }), false);
  const back = press(state, 'b', { ready: true }).act;
  assert.deepEqual(commandOf(formOf(back.form, taskOf(run(built, passed)), ['claude'])).args, ['run', '--on', 't1', '--next', 'build']);
  // A step the person only says yes to asks for that, and starts nothing by itself.
  const gated = { ...run(built), flow: { ...flow, steps: flow.steps.map((s) => (s.id === 'review' ? { ...s, gate: true } : s)) } };
  assert.equal(press(at(gated), 'return', { ready: true }).act.form.first, 'review');
});

test('a running step shows what its agent does, and says that words cannot reach it', () => {
  const r = run(built, did(2, 'review', 'reviewer', 'codex', { ok: false, running: true, pid: 1 }));
  const live = { id: 'task:t1', items: [{ kind: 'did', what: 'Read export.js', state: 'done' }, { kind: 'diff', file: 'export.js', plus: ['two'], minus: ['one'], state: 'done' }, { kind: 'did', what: 'npm test', state: 'running' }] };
  const page = shows(at(r, { live }));
  for (const part of [/Right now: Review/, /Read export\.js/, /export\.js +\+1 -1/, /npm test/, /can't reach it while it works/]) assert.match(page, part);
  assert.deepEqual(taskLine(taskOf(r)).acts.map((a) => a.key), ['s']);
  assert.match(shows(at(r)), /says what it did only when it is done/);
});

test('an answer moves nothing: not where a task stands, not what was handed over', () => {
  const only = did(3, 'build', 'builder', 'claude', { asked: 'Why so?', only: true, changed: false, session: 's1', handover: 'Because.\nOnly an answer' });
  const lost = did(4, 'build', 'builder', 'claude', { asked: 'And?', ok: false, changed: false, why: 'ended with code 1' });
  const t = run(built, passed, only, lost);
  assert.deepEqual([standing(t.steps).length, whereTo(t).at.id, taskOf(t).state], [2, 'merge', 'waits']);
  assert.ok(said(t.steps).includes('Built it.') && !said(t.steps).includes('Because.'));
  assert.match(shows(at(t)), /Why so\?[^]*Because\./);
  // One that changed something, or was cut off, counts.
  assert.equal(taskOf(run(built, passed, { ...lost, changed: true })).state, 'failed');
  assert.equal(taskOf(run(built, passed, { ...lost, changed: undefined })).state, 'failed');
});

test('the form to talk names who can still be asked', () => {
  const t = taskOf(run(built, passed));
  const form = formOf(taskLine(t).acts.find((a) => a.key === 't').form, t, ['claude', 'codex']);
  assert.deepEqual(form.fields[1].options.map((o) => o.label), ['Review: codex', 'Build: claude']);
  assert.equal(commandOf(form).missing, 'say');
  let f = [...'Why?'].reduce((x, c) => fill(x, c, c), form);
  f = fill(fill(f, '', 'down'), '', 'right');
  assert.deepEqual(commandOf(f).args, ['run', '--on', 't1', '--say', 'Why?', '--to', '1']);
  assert.equal(formOf({ kind: 'talk', task: 't1' }, t, []).blocked, true);
  assert.ok(!taskLine(taskOf(run({ ...built, session: undefined }))).acts.some((a) => a.key === 't'));
});

test('which AI works for a role is chosen on the Setup page, and suggested when work is given', () => {
  const team = { roles: [{ id: 'lead', name: 'Lead', hands: [] }, { id: 'builder', name: 'Builder', edits: true, hands: [] }, { id: 'reviewer', name: 'Reviewer', reviews: true, hands: [] }], flows: ['Feature'], asks: 1, checks: 1, steps: 3 };
  const s = { ...NOTHING, at: now, tasks: [], setup: { home: true, team }, ai: { reviewer: 'codex' } };
  const state = { factories: [{ name: 'one', folder: '/one' }], status: { '/one': s }, at: 1, tab: 4, now, helpers };
  assert.match(shows(state), /Builder.*no fixed AI[^]*Reviewer.*codex/);
  const lines = choices(state).filter((l) => l.id.startsWith('role:'));
  assert.deepEqual(lines.map((l) => l.id), ['role:builder', 'role:reviewer']); // a lead is the person's own agent
  const form = newRole({ ...lines[1].acts[0].form, names: ['claude', 'codex'], now: 'codex' });
  assert.deepEqual([commandOf(form).args, commandOf(fill(form, '', 'left')).args, commandOf(fill(form, '', 'right')).args], [['reviewer', 'codex'], ['reviewer', 'claude'], ['reviewer', null]]);
  const give = newTask({ flows: [{ id: 'feature', name: 'Feature' }], names: ['claude', 'codex'], ai: { reviewer: 'codex', builder: 'gone' } });
  const filled = [...'x'].reduce((x, c) => fill(x, c, c), give);
  assert.deepEqual(commandOf(filled).args, ['run', 'x', '--workflow', 'feature']);
  assert.equal(give.fields[2].options[0].does, 'reviewer: codex');
});

test('an agent that reports what it does can go on in its session when it stopped', () => {
  for (const id of ['claude-code', 'codex']) {
    const { run: how } = AGENTS.find((a) => a.id === id);
    for (const mode of ['builder', 'reviewer']) {
      assert.ok(how.resume[mode].includes('{session}') && how.resume[mode].includes('{task}'));
      // It may do then what it may do at its first step, and no more.
      assert.deepEqual(how.resume[mode].filter((a) => !['resume', '--resume', '{session}'].includes(a)).sort(), [...how[mode]].sort());
    }
  }
});

// From here on, a small program stands in for Claude Code. It reports the way that does.
const WINDOWS = process.platform === 'win32';
const role = (more) => `---\nname: R\ndoes: works\n${more}---\n`;
const PAGE = '---\nname: Page\ndoes: a\nstarts: b\ndone: c\n---\n## Write\n- By: writer\n## Read\n- By: editor\n- Next: write, when it is wrong\n- Next: publish, when it is fine\n## Publish\n- By: lead\n';
const FILES = { 'factory/factory.json': '{"openfactory":1,"name":"news"}', 'factory/roles/lead.md': role(''), 'factory/roles/writer.md': role('edits: yes\n'), 'factory/roles/editor.md': role('reviews: yes\n'), 'factory/workflows/page.md': PAGE };
const FAKE = `const fs=require('fs');const a=process.argv.slice(2);const told=a[a.indexOf('-p')+1];const old=a.includes('--resume')?a[a.indexOf('--resume')+1]:null;
const say=(o)=>console.log(JSON.stringify({session_id:old??'s-'+(a.includes('--disallowedTools')?'read':'write'),...o}));
const end=(t,more)=>{say({type:'result',result:t,...more})};const did=(id,name,input)=>{say({type:'assistant',message:{content:[{type:'tool_use',id,name,input}]}});say({type:'user',message:{content:[{type:'tool_result',tool_use_id:id}]}})};
if(!a.includes('stream-json')){console.log('no events');process.exit(0)}
if(told.includes('BREAK')){end('No room left',{is_error:true});process.exit(1)}
else if(told.includes('SLEEP')&&!old){did('1','Read',{file_path:process.cwd()+'/a.txt'});setTimeout(()=>{},60000)}
else if(old&&told.includes('Why?'))end('Because it is short.\\nOnly an answer');
else if(old&&told.includes('LIE')){fs.appendFileSync('b.txt','lie');end('Nothing.\\nOnly an answer')}
else if(old){fs.appendFileSync('a.txt','more\\n');end('Longer now.\\nNext: read')}
else if(a.includes('--disallowedTools')){end('Fine.'+(told.includes('make it longer')?' As asked.':'')+'\\nNext: publish')}
else{did('1','Write',{file_path:process.cwd()+'/a.txt',content:'two'});fs.writeFileSync('a.txt','two\\n');end('Wrote it.\\nNext: read')}`;
function rig() {
  const home = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-page-')));
  const fake = path.join(home, 'fake');
  fs.writeFileSync(fake, `#!${process.execPath}\n${FAKE}`, { mode: 0o755 });
  fs.writeFileSync(path.join(home, 'workers.json'), JSON.stringify({ workers: ['one', 'two'].map((name) => ({ name, agent: 'claude-code', command: fake })) }));
  const dir = project({ ...FILES, 'a.txt': 'one\n' });
  for (const a of [['init', '-q'], ['add', '-A'], ['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'one']]) spawnSync('git', ['-C', dir, ...a]);
  const env = { ...process.env, OPENFACTORY_HOME: home };
  const go = (...args) => spawnSync(process.execPath, [CLI, 'run', ...args], { cwd: dir, encoding: 'utf8', env });
  const id = () => fs.readdirSync(path.join(home, 'runs'))[0];
  const within = (f) => { const old = process.env.OPENFACTORY_HOME; process.env.OPENFACTORY_HOME = home; try { return f(); } finally { if (old === undefined) delete process.env.OPENFACTORY_HOME; else process.env.OPENFACTORY_HOME = old; } };
  return { home, dir, env, go, id, within, steps: () => within(() => load(id()).steps) };
}

test('a step keeps its handover from what the agent reported, and an answer or a change comes back from the same session', { skip: WINDOWS }, () => {
  const r = rig();
  const first = r.go('a page', '--workflow', 'page');
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(r.steps().map((s) => [s.handover, s.session, s.next]), [['Wrote it.\nNext: read', 's-write', 'read'], ['Fine.\nNext: publish', 's-read', 'publish']]);
  const why = r.go('--on', r.id(), '--say', 'Why?', '--to', '1');
  assert.equal(why.status, 0, why.stderr);
  assert.match(why.stdout, /Because it is short\.[^]*the task stands where it stood/);
  assert.equal(whereTo(r.within(() => load(r.id()))).at.id, 'publish');
  // A change goes on along the workflow, so it is read again, by somebody who knows what the person said.
  const more = r.go('--on', r.id(), '--say', 'make it longer', '--to', '3');
  assert.equal(more.status, 0, more.stderr);
  assert.deepEqual(r.steps().slice(3).map((s) => [s.step, s.asked ?? null, s.next]), [['write', 'make it longer', 'read'], ['read', null, 'publish']]);
  assert.match(r.steps()[4].handover, /As asked/);
  // One that changed files did more than answer, whatever it says.
  assert.equal(r.go('--on', r.id(), '--say', 'LIE', '--to', '4').status, 0);
  assert.deepEqual(r.steps().slice(5).map((s) => [s.step, !!s.only, s.next]), [['write', false, 'read'], ['read', false, 'publish']]);
  // Whoever reads may not change anything here either.
  assert.match(r.go('--on', r.id(), '--say', 'LIE').stdout, /this review does not count/);
  const broke = r.go('--on', r.id(), '--say', 'BREAK', '--to', '6');
  assert.equal(broke.status, 1);
  assert.match(broke.stdout, /ended with code 1: No room left/);
  for (const [args, reason] of [[['--say', ' '], /Say something first/], [['--say', 'x', '--to', '99'], /There are:/], [['--say', 'x', '--with', 'one'], /--say goes with/], [['--to', '1'], /--say goes with/]]) assert.match(r.go('--on', r.id(), ...args).stderr, reason);
  assert.match(r.go('--say', 'x').stderr, /--say goes with/);
  assert.match(r.within(() => diffOf(load(r.id()))).lines.join('\n'), /^-one$[^]*^\+two$/m);
});

test('while it works its steps can be read, and nothing can be said to it', { skip: WINDOWS }, async () => {
  const r = rig();
  const child = spawn(process.execPath, [CLI, 'run', 'SLEEP'], { cwd: r.dir, env: r.env, stdio: 'ignore' });
  const over = new Promise((done) => child.on('exit', done));
  let live = null;
  for (let i = 0; i < 100 && !live?.items.length; i++) { await new Promise((w) => setTimeout(w, 100)); try { live = r.within(() => liveOf(load(r.id()))); } catch { /* not there yet */ } }
  assert.deepEqual(live.items.map((i) => [i.what, i.state]), [['Read a.txt', 'done']]);
  assert.match(r.go('--on', r.id(), '--say', 'hello').stderr, /can't reach it before it ends/);
  child.kill('SIGTERM');
  await over;
  assert.deepEqual([r.steps()[0].why, r.steps()[0].handover], ['was stopped by you', '']);
});

test('the AI chosen for a role works, one that is named wins, and one that is gone is said before anything starts', { skip: WINDOWS }, async () => {
  const { choose, chosenFor } = await import('../src/roles.mjs');
  const r = rig();
  r.within(() => { choose(r.dir, 'editor', 'one'); choose(r.dir, 'editor', 'two'); choose(r.dir, 'writer', 'two'); choose(r.dir, 'writer', null); });
  assert.deepEqual(r.within(() => chosenFor(path.join(r.dir, 'factory'))), { editor: 'two' });
  assert.equal(r.go('a page', '--workflow', 'page').status, 0);
  assert.deepEqual(r.steps().map((s) => s.worker), ['one', 'two']);
  fs.rmSync(path.join(r.home, 'runs'), { recursive: true });
  assert.equal(r.go('b page', '--workflow', 'page', '--with', 'two', '--review-with', 'one').status, 0);
  assert.deepEqual(r.steps().map((s) => s.worker), ['two', 'one']);
  fs.rmSync(path.join(r.home, 'runs'), { recursive: true });
  r.within(() => choose(r.dir, 'editor', 'gone'));
  const none = r.go('c page', '--workflow', 'page');
  assert.match(none.stderr, /No worker gone, which you chose for the role "editor"/);
  assert.ok(!fs.existsSync(path.join(r.home, 'runs')));
  assert.ok(!fs.readdirSync(r.dir).includes('.openfactory')); // the project never holds it
});
