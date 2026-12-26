import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fromLog, fromUsage, usable, workOf } from '../src/accounts.mjs';
import { plain, size } from '../src/draw.mjs';
import { NOTHING, withTasks } from '../src/factories.mjs';
import { commandOf, fill, formOf, newAccountForm, newChat, newTask } from '../src/form.mjs';
import { choices, frame, roomIn, settle, welcome } from '../src/screen.mjs';
import { taskLine, taskOf } from '../src/tasks.mjs';

const now = Date.parse('2026-12-26T12:00:00Z');
const began = '2026-12-26T11:50:00Z';
const roles = { lead: { file: 'factory/roles/lead.md' }, builder: { file: 'factory/roles/builder.md', edits: true }, reviewer: { file: 'factory/roles/reviewer.md', reviews: true } };
const step = (id, title, by, next, asks = []) => ({ id, title, by: [by], next: next.map((to) => ({ to })), asks });
const flow = { id: 'feature', file: 'factory/workflows/feature.md', roles, steps: [step('build', '1. Build', 'builder', ['review']), step('review', '2. Review', 'reviewer', ['build', 'merge']), step('merge', '3. Merge', 'lead', ['end'], ['the person, when it costs money'])] };
const did = (n, id, role, worker, more) => ({ n, step: id, role, worker, ok: true, seconds: 120, began, handover: '', ...more });
const run = (...steps) => ({ id: 't1', task: 'Export notes', project: '/one', base: 'a'.repeat(40), branch: 'openfactory-t1', work: '/runs/t1/work', flow, steps });
const built = did(1, 'build', 'builder', 'claude', { next: 'review', handover: 'Built it.\nNext: review' });

test('a task says where it stands, every step so far, and what is ahead', () => {
  const back = did(2, 'review', 'reviewer', 'codex', { next: 'build', handover: 'Too slow.\nNext: build' });
  const t = taskOf(run(built, back, did(3, 'build', 'builder', 'claude', { ok: false, running: true, pid: 1 })));
  assert.equal(t.state, 'running');
  assert.deepEqual(t.steps.map((s) => [s.title, s.back, s.next]), [['Build', false, 'Review'], ['Review', true, 'Build'], ['Build', false, null]]);
  assert.deepEqual(t.steps[1].said, ['Too slow.']);
  assert.deepEqual(t.ahead.map((s) => s.title), ['Review', 'Merge']);
  assert.deepEqual(taskLine(t).acts.map((a) => a.key), ['s']);
  const states = [[[], 'new'], [[did(1, 'build', 'builder', 'c', { ask: 'CSV or PDF?', step: 'build' })], 'asks'], [[did(1, 'build', 'builder', 'c', { ok: false, why: 'ended with code 1' })], 'failed'],
    [[built], 'paused'], [[built, did(2, 'review', 'reviewer', 'c', { next: 'merge' })], 'waits'], [[built, { ...did(2, 'merge', 'person', 'you', { next: 'end' }) }], 'end']];
  for (const [steps, state] of states) assert.equal(taskOf(run(...steps)).state, state);
  assert.equal(taskOf({ ...run(did(1, undefined, 'builder', 'c', {})), flow: undefined }).state, 'done');
});

test('the step of the lead goes to an agent of the person, with the words that say it is not merged', () => {
  const line = taskLine(taskOf(run(built, did(2, 'review', 'reviewer', 'codex', { next: 'merge', handover: 'No findings.\nNext: merge' }))));
  assert.match(line.task, /You are the lead[^]*Do only the step "3\. Merge"[^]*openfactory-t1[^]*not merged[^]*when it costs money[^]*ask me before you act[^]*No findings\./);
  assert.deepEqual(line.acts.map((a) => [a.key, a.form?.first]), [['g', 'end'], ['b', 'build'], ['d', undefined]]); // on, back, and a look at the change
  // Whatever the task holds, the last word is ours.
  assert.match(taskLine(taskOf({ ...run(built, did(2, 'review', 'reviewer', 'c', { next: 'merge' })), task: 'x'.repeat(9000) })).task, /tell me in a few lines what you did\.$/);
});

test('a task without a workflow can be reviewed and fixed, and a broken review goes on as a review', () => {
  const alone = (...steps) => taskLine(taskOf({ ...run(...steps), flow: undefined }));
  const args = (line) => commandOf(formOf(line.acts[0].form, taskOf({ ...run(built), flow: undefined }), ['claude', 'codex'])).args.at(-1);
  const plain = (n, role, more) => did(n, undefined, role, 'claude', more);
  assert.equal(args(alone(plain(1, 'builder'))), 'reviewer');
  assert.equal(args(alone(plain(1, 'builder'), plain(2, 'reviewer', { ok: false, why: 'without a verdict' }))), 'reviewer');
  const no = alone(plain(1, 'builder'), plain(2, 'reviewer', { verdict: 'not ready' }));
  assert.deepEqual([args(no), no.state, no.parts[0][1][0]], ['builder', 'warn', 'Reviewed: not ready']);
  assert.deepEqual(alone().acts.map((a) => a.run), [['run', '--on', 't1']]);
});

test('tasks join what waits and who works, and an open one follows what happens', () => {
  const base = { ...NOTHING, at: now, apart: { working: [], needs: [{ who: 'me', what: 'old', since: null }], live: false } };
  const asks = withTasks(base, [run(did(1, 'build', 'builder', 'c', { ask: 'CSV?' }))], '/one');
  assert.equal(asks.needs.length, 2);
  assert.equal(withTasks(base, [{ ...run(built), project: '/two' }], '/one').tasks.length, 0);
  // Work given in one part of a project shows in that part, and not in the next one.
  const top = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'of-part-')));
  for (const d of ['.git', 'one', 'two']) fs.mkdirSync(path.join(top, d));
  const part = { ...run(built), project: top, folder: 'one/' };
  assert.deepEqual(['one', 'two', ''].map((d) => withTasks(base, [part], path.join(top, d)).tasks.length), [1, 0, 1]);
  assert.equal(withTasks(base, [{ ...part, project: top.replaceAll(path.sep, '/'), folder: '' }], top).tasks.length, 1);
  const state = { factories: [{ name: 'One', folder: '/one' }], at: 1, tab: 2, line: 1, status: { '/one': asks } };
  const open = settle({ ...state, open: choices(state)[1] }, true);
  assert.deepEqual(open.open.acts.map((a) => a.key), ['a']);
  const runs = withTasks(base, [run(did(1, 'build', 'builder', 'c', { ask: 'CSV?' }), did(2, 'build', 'person', 'you', { answer: 'CSV', next: 'build' }), did(3, 'build', 'builder', 'c', { ok: false, running: true }))], '/one');
  const later = settle({ ...open, status: { '/one': runs } });
  assert.deepEqual([later.open.id, later.open.acts.map((a) => a.key)], ['task:t1', ['s']]);
  for (const width of [60, 80, 124]) for (const l of frame({ ...later, now }, { width, height: 30 })) assert.ok(size(l) <= width);
  assert.match(frame({ ...later, now }, { width: 124, height: 44 }).map(plain).join('\n'), /Asked: CSV\?[^]*› Build {2}you[^]*CSV[^]*· Review/);
});

const type = (form, text) => [...text].reduce((f, c) => fill(f, c, c === ' ' ? 'space' : c), form);
test('a form becomes one of our commands, and pasted lines never send it', () => {
  const flows = [{ id: 'bug', name: 'Fix a bug', does: '' }, { id: 'feature', name: 'Build a feature', does: '' }];
  let f = type(newTask({ flows, names: ['a', 'b'] }), 'Export hjk notes');
  assert.deepEqual(commandOf(f).args, ['run', 'Export hjk notes', '--workflow', 'feature', '--review-with', 'b', '--with', 'a']);
  f = fill(fill(fill(f, '\r', 'return', { quick: true }), 'x', 'x', { quick: true }), '\r', 'return', { quick: true });
  assert.equal(f.on, 0);
  assert.equal(commandOf(f).args[1], 'Export hjk notes x');
  assert.equal(commandOf(type(newTask({ flows, names: ['a'] }), '--on x')).args[1], 'on x');
  let empty = newTask({ flows: [], why: 'no factory', names: ['a'] });
  for (let i = 0; i < 5; i += 1) empty = fill(empty, '\r', 'return');
  assert.deepEqual([empty.missing, empty.on, empty.args], ['task', 0, undefined]);
  assert.equal(fill(f, '', 'escape'), null);
  // A pasted tab is a space, and an answer keeps its minus.
  assert.equal(commandOf(type(fill(type(newTask({ flows, names: ['a'] }), 'if'), '\t', 'tab', { quick: true }), 'x')).args[1], 'if x');
  assert.deepEqual(commandOf(type(formOf({ kind: 'answer', task: 't1' }, { ask: 'Offset?' }, []), '-1')).args.at(-1), '-1');
  const t = taskOf(run(built, did(2, 'review', 'reviewer', 'b', { ok: false, why: 'ended with code 1', reads: true })));
  assert.deepEqual(commandOf(formOf(taskLine(t).acts[0].form, t, ['a', 'b'])).args, ['run', '--on', 't1', '--review-with', 'b']);
  // One with nothing left is not the first choice, for new work and for going on.
  const room = { b: { free: false, says: '' } };
  assert.deepEqual(commandOf(formOf(taskLine(t).acts[0].form, t, ['a', 'b'], room)).args.at(-1), 'a');
  assert.deepEqual(commandOf(type(newTask({ flows, names: ['b', 'a', 'c'], room }), 'x')).args.slice(-3), ['c', '--with', 'a']);
  let chat = newChat({ names: ['a', 'b', 'c'], chats: { a: { model: '--model', models: ['opus'], words: true }, b: { model: '-m', words: true }, c: {} } });
  assert.deepEqual(chat.fields.map((f) => f.id), ['words', 'account', 'model', 'named']);
  chat = fill(fill(chat, '', 'tab'), '', 'right');
  assert.deepEqual(commandOf(chat).args, ['a', 'opus', '']);
  assert.deepEqual(commandOf(fill(chat, '', 'down')).args, ['b', null, '']);
  // An agent that takes no words as it opens has no field for them, and what was typed stays for the others.
  const typed = type({ ...chat, on: 0 }, '- --settings=x');
  assert.equal(commandOf(typed).args[2], 'settings=x');
  const other = fill(typed, '', 'up');
  assert.deepEqual([other.fields.map((f) => f.id), commandOf(other).args], [['account'], ['c', null, '']]);
  assert.equal(commandOf(fill(other, '', 'down')).args[2], 'settings=x');
  // A form shows on every page, also where no factory is chosen, or one is still being read.
  assert.match(frame({ factories: [{ name: 'One', folder: '/one' }], at: 1, status: {}, now, form: chat }, { width: 100, height: 44 }).map(plain).join('\n'), /Start it with/);
  for (const at of [0, 1]) assert.match(frame({ factories: [{ name: 'One', folder: '/one' }], at, status: { '/one': { ...NOTHING, at: now } }, now, form: chat }, { width: 100, height: 44 }).map(plain).join('\n'), /Start it with/);
  assert.deepEqual(commandOf(type({ ...newAccountForm([{ value: 'codex', label: 'Codex' }]), on: 1 }, 'Work')).args, ['codex', 'Work']);
});

test('what an account has left is read from its own words, and never who it is', () => {
  assert.deepEqual(fromUsage('Current session: 12% used · resets 6pm (X)\nCurrent week (all models): 41.5% used · day 1 of 7 · resets Jan 2, 2027 at 3am (X)\nCurrent week (Fable): 99% used\nLast 24h').map((l) => [l.title, l.used, l.resets, l.main]),
    [['Now, 5 hours', 12, '6pm', true], ['This week', 41.5, 'Jan 2, 2027 at 3am', true], ['This week, Fable', 99, null, false]]);
  assert.deepEqual(fromUsage('nothing here'), []);
  const line = (at) => JSON.stringify({ payload: { rate_limits: { primary: { used_percent: 100, window_minutes: 43200, resets_at: at }, secondary: null, plan_type: 'plus' } } });
  assert.deepEqual(fromLog(`cut off\n${line(now / 1000 + 60)}\n{"x":1}`, now), { plan: 'Plus', limits: [{ title: 'This month', used: 100, resets: new Date(now + 60000).toISOString(), main: true }] });
  assert.deepEqual(fromLog(line(now / 1000 - 60), now).limits, []);
  assert.equal(fromLog('', now), null);
  assert.ok(!usable({ state: 'in', limits: [{ used: 97, main: true }] }) && usable({ state: 'in', limits: [{ used: 99, main: false }] }) && !usable({ state: 'out', limits: [] }));
  assert.deepEqual(workOf([run(built, did(2, 'review', 'reviewer', 'codex', { running: true, ok: false }))], now), { claude: { busy: 0, steps: 1, seconds: 120 }, codex: { busy: 1, steps: 0, seconds: 0 } });
});

test('one more account gets a folder of its own, joins the workers, and shows on its page', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'of-acc-'));
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'of-bin-'));
  const claude = path.join(bin, process.platform === 'win32' ? 'claude.exe' : 'claude');
  fs.writeFileSync(claude, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  for (const n of ['grok', 'opencode']) fs.copyFileSync(claude, path.join(bin, process.platform === 'win32' ? `${n}.exe` : n));
  const old = { OPENFACTORY_HOME: process.env.OPENFACTORY_HOME, PATH: process.env.PATH };
  Object.assign(process.env, { OPENFACTORY_HOME: home, PATH: `${bin}${path.delimiter}${process.env.PATH}` });
  try {
    const { accounts, newAccount, openWith } = await import('../src/accounts.mjs');
    const a = newAccount('claude-code', '../Work Account!');
    assert.equal(a.name, 'work-account');
    assert.equal(a.env.CLAUDE_CONFIG_DIR, path.join(home, 'accounts', 'work-account', 'home'));
    if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(home, 'accounts', 'work-account')).mode & 0o77, 0);
    assert.throws(() => newAccount('claude-code', 'work account'), /already/);
    assert.throws(() => newAccount('claude-code', '!!'), /needs a name/);
    assert.deepEqual(openWith(a, { model: 'opus', words: 'Hi there' }).args, ['--model', 'opus', 'Hi there']);
    assert.deepEqual(openWith(a, { signIn: true }).args, ['auth', 'login']);
    // One word is never a command of that agent, and a key in the shell doesn't win over the sign-in of an added account.
    assert.deepEqual(openWith(a, { words: 'logout' }).args, ['logout ']);
    assert.ok('ANTHROPIC_API_KEY' in a.env && a.env.ANTHROPIC_API_KEY === undefined);
    assert.throws(() => openWith({ ...a, command: 'not-here-at-all' }), /not installed/);
    // The others sign in and chat. They get no work until we have tried them at it.
    const grok = newAccount('grok-build', 'grok two');
    assert.deepEqual([grok.command, grok.talks, path.basename(path.dirname(grok.env.GROK_HOME))], ['grok', true, 'grok-two']);
    assert.deepEqual([openWith(grok, { signIn: true }).args, openWith(grok, { model: 'x' }).args], [['login'], ['--model', 'x']]);
    const { workers } = await import('../src/run.mjs');
    const { AGENTS } = await import('../src/agents.mjs');
    assert.ok(accounts().some((x) => x.name === 'opencode' && !x.can) && !workers(AGENTS, home).some((w) => ['opencode', 'grok-two', 'grok-build'].includes(w.name)));
    const all = accounts().filter((x) => !x.talks).map((x) => ({ ...x, state: x.name === a.name ? 'out' : 'in', plan: 'Max 20x', limits: x.name === a.name ? [] : [{ title: 'This week', used: 96, resets: null, main: true }] }));
    assert.deepEqual(Object.values(roomIn(all)).map((r) => r.free), all.map(() => false));
    const state = { factories: [], at: 0, view: 'accounts', accounts: all, work: {}, now, line: 0, status: {} };
    for (const width of [60, 100, 140]) for (const l of frame(state, { width, height: 34 })) assert.ok(size(l) <= width);
    assert.match(frame(state, { width: 130, height: 40 }).map(plain).join('\n'), /Claude[^]*96% of the week/);
    assert.match(choices(state).flatMap((l) => l.parts.flat(2)).join('\n'), /This week: 4% left, 96% used/);
    assert.match(plain(welcome({ folder: 'x' }, { width: 100, height: 40 }).join('\n')), /No factory needed:[^]*a your AI accounts[^]*t open a chat/);
    assert.ok(choices(state).slice(0, -1).every((l) => l.acts.some((x) => x.signIn)));
    assert.equal(choices(state).at(-1).act.form.kind, 'account');
  } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});
