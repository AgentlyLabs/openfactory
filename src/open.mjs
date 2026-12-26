// The loop behind `openfactory open`: keys in, screens out.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { modelsOf, takeOff, accounts, askAccount, chatsOf, endAsking, kinds, newAccount, openWith, workOf } from './accounts.mjs';
import { AGENTS } from './agents.mjs';
import { segments, setDepth } from './draw.mjs';
import { git, program } from './read.mjs';
import { projectFolder } from './base.mjs';
import { ask, cleanEnv, endAll, NOTHING, statusOf, withTasks, copyOf, isIn } from './factories.mjs';
import { finds, spot } from './find.mjs';
import { answerOf } from './events.mjs';
import { flowsOf } from './flow.mjs';
import { fill, formOf, newAccountForm, newFactory, newChat, newRole, newTask } from './form.mjs';
import { clean } from './keys.mjs';
import { choose, chosenFor } from './roles.mjs';
import { own, apart, home, list, load, newLog, stopRun, tail, workers } from './run.mjs';
import { OURS, removeChat, canChat, chatOf, chats, newChatIn, send } from './chats.mjs';
import { roomOf, talkingTo, hasSide, stops, arrange, choices, frame, inside, opening, page, readToEnd, roomIn, settle, TABS, topOf, welcome } from './screen.mjs';
import { found, wantsOf } from './talk.mjs';

/** What x takes away here: the chat or the factory that is chosen, in the sidebar, in a list or on its own page. */
export function chosen(state, lines = []) {
  if (state.open || state.form) return null;
  const to = state.side ? stops(state).all[stops(state).here].to : { view: state.view, at: state.at || (state.line ?? 0) + 1, chat: lines[state.line ?? 0]?.chat };
  const chat = ['chats', 'chat'].includes(to.view) && to.chat && state.chats?.find((c) => c.id === to.chat);
  const factory = !to.view && to.at ? state.factories[to.at - 1] : null;
  return chat ? { id: chat.id, chat: chat.id } : factory ? { id: factory.folder, factory } : null;
}

/** The state after a key, on a page of `long` lines of which `high` show. `quit`, `again` and `hide` say what the loop has to do. */
export function press({ sure, ...state }, key, { high = 20, long = Infinity, top = state.from, ready = true, lines = [], wide = true } = {}) {
  const go = (more) => ({ ...state, line: 0, from: 0, open: null, paged: false, side: false, ...more });
  const page = (by) => ({ ...state, paged: true, from: Math.max(0, Math.min(top + by, Math.max(0, long - high))) });
  if (sure && key === 'escape') return state;
  const deep = state.at || state.view;
  const turn = (by) => (state.at && !state.view ? go({ tab: (state.tab + by + TABS.length) % TABS.length }) : state);
  const count = deep ? lines.length : state.factories.length;
  const step = (by) => (state.open || !count ? page(by) : { ...state, paged: false, from: 0, line: Math.max(0, Math.min(count - 1, (state.line ?? 0) + by)) });
  // An open line is kept as it was opened, so news that comes in meanwhile never puts another task under the key.
  const here = state.open ?? lines[state.line ?? 0];
  const act = state.open && state.sent?.id !== here.id && here.acts?.find((a) => a.key === key);
  if (act?.form?.words && !ready) return state; // the same for a chat
  if (act?.twice && !sure) return { ...state, sure: true };
  if (act?.stop) return sure ? { ...state, stop: act.stop } : { ...state, sure: true };
  if (act) return { ...state, act };
  // The step that is the person's: Enter says yes to it, or has their own agent do it, once they have read what that agent is told.
  if (key === 'return' && state.open && here.approve && state.sent?.id !== here.id) {
    if (here.own) return { ...state, act: here.acts.find((a) => a.key === 'g') };
    return ready ? { ...state, start: { helper: 0, task: here.task } } : { ...state, paged: true, from: Math.max(0, long - high) };
  }
  // Nobody hands on words they have not seen, so before the end of them the key does nothing.
  if (state.open && here.task && state.sent?.id !== here.id && /^[1-9]$/.test(key)) return !ready ? state : { ...state, start: { helper: Number(key) - 1, task: here.task } };
  // In the sidebar the page follows, so a person sees where they are going before they go in.
  if (state.side) {
    const { all, here: now } = stops(state);
    const to = { up: -1, k: -1, down: 1, j: 1 }[key];
    if (to) return go({ ...all[Math.max(0, Math.min(all.length - 1, now + to))].to, side: true });
    if (['right', 'l', 'return', 'tab', 'escape'].includes(key)) return { ...state, side: false };
    if (['left', 'h', 'backspace'].includes(key)) return state;
  }
  const tabs = state.at && !state.view;
  switch (key) {
    case 'up': case 'k': return step(-1);
    case 'down': case 'j': return step(1);
    case 'return':
      if (!deep) return count ? go({ at: Math.min(count, (state.line ?? 0) + 1), tab: 0 }) : state;
      if (!here) return state;
      if (here.act) return { ...state, act: here.act };
      if (here.chat) return go({ view: 'chat', chat: here.chat, up: 0, draft: '', caret: 0, next: undefined, model: undefined, models: undefined });
      return state.open ? here.to ? go({ tab: TABS.indexOf(here.to.tab), to: here.to.id }) : state : { ...state, open: here, from: 0 };
    case 'escape': case 'backspace': return state.open ? { ...state, open: null, from: 0, paged: false } : state.view ? go({ view: undefined }) : state.at ? go({ at: 0, line: state.at - 1 }) : { ...state, quit: key === 'escape' };
    // Left leads out and right leads in: out of a line, over the pages of a factory, and to the sidebar.
    case 'left': case 'h': return state.open ? { ...state, open: null, from: 0, paged: false } : tabs && state.tab ? turn(-1) : wide ? { ...state, side: true, paged: false } : deep ? press(state, 'backspace', { lines }) : state;
    case 'right': case 'l': return state.open ? state : tabs ? (state.tab < TABS.length - 1 ? turn(1) : state) : press(state, 'return', { lines });
    case 'tab': return turn(1);
    case 'space': case 'pagedown': return page(high);
    case 'pageup': case 'b': return page(-high);
    case 'r': return { ...state, again: true };
    case 's': return state.view === 'accounts' && !state.open ? { ...state, side: false, paged: true, from: Math.max(0, long - high) } : state; // the statistics stand at the end
    case 't': return { ...state, act: { form: { kind: 'chat' } } };
    case 'c': return state.view === 'chats' ? state : go({ view: 'chats' });
    case 'a': return state.view === 'accounts' ? state : go({ view: 'accounts' });
    case 'f': return go({ view: undefined, at: 0 });
    case 'n': return state.view === 'chats' ? { ...state, act: { form: { kind: 'chat' } } } : state.view ? { ...state, act: { form: { kind: 'account' } } } : { ...state, act: { form: { kind: state.at ? 'new' : 'factory' } } };
    case 'p': return !state.at && !state.view && state.canAdd ? { ...state, add: true } : state;
    // Twice, so a slip takes nothing away.
    case 'x': { const it = chosen(state, lines); return !it ? state : sure !== it.id ? { ...state, sure: it.id } : it.chat ? { ...state, remove: it.chat } : { ...state, hide: it.factory }; }
    case 'u': return state.newer?.can ? { ...state, quit: 'update' } : state;
    case 'q': case 'ctrl-c': return { ...state, quit: true };
    default: return state;
  }
}

// The agents a person can talk to in a terminal, started with the first words said for them. Only these two were tried.
const TALKS = ['claude-code', 'codex'];
/** Those of them that are on this computer, never one from inside the project. */
export const helpersIn = (folder) => { try { return AGENTS.filter((a) => TALKS.includes(a.id)).flatMap((a) => { const file = program(a.command, folder); return file ? [{ name: a.name, file }] : []; }); } catch { return []; } };

/** What a person typed as a folder, as its whole path. */
export const folderFrom = (typed, base) => path.resolve(base, typed === '~' || /^~[\\/]/.test(typed) ? path.join(os.homedir(), typed.slice(1)) : typed);

const stageOf = (run) => `${run.steps.length} ${!!run.steps.at(-1)?.running}`; // a step that ends has changed more than when it began
/** What a task changed so far, against where it began. A new file that Git does not know yet has no count. */
export function changesOf(run) {
  let r = { status: 1 };
  let fresh = [];
  try {
    r = git(run.work, ['diff', '--no-ext-diff', '--no-textconv', '--numstat', run.base, '--'], { timeout: 5000 });
    fresh = r.status === 0 ? git(run.work, ['ls-files', '--others', '--exclude-standard'], { timeout: 5000 }).stdout.split('\n').filter(Boolean) : [];
  } catch { /* its folder is gone, for one that was merged and cleaned up */ }
  const files = r.status !== 0 ? [] : clean([...r.stdout.split('\n').filter(Boolean).map((l) => { const [plus, minus, ...file] = l.split('\t'); return { file: file.join(' '), plus: Number(plus) || 0, minus: Number(minus) || 0 }; }), ...fresh.map((file) => ({ file, plus: null, minus: 0 }))]);
  return { id: `task:${run.id}`, as: stageOf(run), files, plus: files.reduce((n, f) => n + f.plus, 0), minus: files.reduce((n, f) => n + f.minus, 0) };
}

const SHOWN = 400; // lines of a change on the screen
/** The change itself, line by line. New files Git does not know yet are only named, with the others. */
export function diffOf(run) {
  let r = { stdout: '' };
  try { r = git(run.work, ['diff', '--no-ext-diff', '--no-textconv', '--no-color', run.base, '--'], { timeout: 5000 }); } catch { /* its folder is gone */ }
  const all = r.stdout.split('\n').filter((l, i, a) => l || i < a.length - 1);
  return { id: `task:${run.id}`, work: run.work, lines: all.length ? all.slice(0, SHOWN).map((l) => clean(l.replace(/\t/g, '  '))) : ['Nothing that Git knows of changed'], more: Math.max(0, all.length - SHOWN) };
}
/** What the agent of a running step has done so far, the newest of it. Null for one that reports only at its end. */
export function liveOf(run) {
  const s = run.steps.at(-1);
  if (!s?.running || !s.speaks) return null;
  let text = '';
  try { text = tail(path.join(run.at, `${s.n}.out`), 400_000); } catch { /* it has just begun */ }
  return { id: `task:${run.id}`, items: answerOf(s.speaks, text, run.work).items.slice(-20) };
}

const version = () => JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
/** How many colours this terminal says it has. */
export const depthOf = (env) => (env.NO_COLOR || env.TERM === 'dumb' ? 0 : /truecolor|24bit/i.test(env.COLORTERM ?? '') ? 24 : 8);

const EVERY_MS = 60_000;
const ACCOUNTS_MS = 300_000;
const TASKS_MS = 2000; // the tasks are small files, so they are read far more often
const HELD_MS = 130; // a key that is held down repeats faster than this
const HAND_MS = 12; // two keys closer together than this were pasted
const TICK_MS = 110;
const LIGHT_MS = 3600; // the light goes over the name, then the maker's
const LONGEST_MS = 5500; // a slow factory never keeps the person at the door

/** Opens the screen and stays until the person leaves. Each factory is read on its own, so a slow one holds up no other. */
export function show(factories, cli, { env = process.env, folder, view: first, wide = false, here: folderHere, add, find, hide, look: lookNewer } = {}) {
  const { stdin, stdout } = process;
  setDepth(depthOf(env));
  const calm = depthOf(env) === 0;
  return new Promise((resolve, reject) => {
    let state = { factories, view: first, at: 0, tab: 0, from: 0, status: {}, tick: 0 };
    let began = calm || first ? 0 : Date.now();
    let last = [];
    let away = null; // the agent that has the terminal
    let boxed = { id: null, at: 0 }; // since when an agent's question stands on the screen
    const look = () => ({ ...state, home: folderHere ?? home(), canAdd: !wide && folder && !listed() ? folder : undefined, helpers: state.open ? helpersIn(state.factories[state.at - 1]?.folder) : [] });
    const busy = new Set();
    const dims = () => ({ width: stdout.columns, height: stdout.rows });
    const bare = () => !state.factories.length && !state.view && !state.form;
    const opens = () => { const t = Date.now() - began; return t < LIGHT_MS || (t < LONGEST_MS && state.factories.some((f) => !state.status[f.folder])); };
    const now = () => (bare() ? welcome({ folder, wide, tick: state.tick }, dims()) : opens() && !state.form && !state.find ? opening(state, Math.min(1, (Date.now() - began) / LIGHT_MS), dims()) : frame({ ...look(), now: Date.now() }, dims()));
    // Only the lines that changed are written, so nothing flickers and a quiet screen costs nothing.
    const draw = () => {
      if (away) return;
      const lines = now();
      const talkOf = state.view === 'chat' && state.chats?.find((c) => c.id === state.chat);
      const box = talkOf && wantsOf(talkOf).length ? `${talkOf.id} ${talkOf.turns.length}` : null;
      if (box !== boxed.id) boxed = { id: box, at: Date.now() };
      stdout.write(lines.map((l, i) => (l === last[i] ? '' : `\x1b[${i + 1};1H${l}\x1b[K`)).join('') + (lines.length < last.length ? '\x1b[J' : ''));
      last = lines;
    };
    // The list as it is now. The chosen factory stays chosen while it is on it.
    const take = (list) => {
      const here = state.factories[state.at - 1]?.folder;
      const at = list.findIndex((f) => f.folder === here) + 1;
      // Its page goes with it when it leaves the list.
      state = settle(arrange({ ...state, factories: list, at, ...(state.at && !at ? { line: 0, from: 0, open: null } : {}) }));
    };
    const again = () => { if (away) return; last = []; stdout.write('\x1b[2J'); draw(); };
    let tasksAt = 0;
    let soon = 0; // until then a task was just started or answered, so it is looked for at once
    // What the tasks say now, without a word from anything slower.
    const readTasks = () => {
      const t = Date.now();
      if (away || t - tasksAt < (t < soon ? 300 : TASKS_MS)) return;
      tasksAt = t;
      let tasks;
      try { tasks = list(); } catch { return; } // the slower reading says why
      state = { ...state, work: workOf(tasks) };
      const status = { ...state.status };
      for (const [f, s] of Object.entries(status)) if (s?.apart) status[f] = withTasks(s, tasks, f);
      state = { ...state, status };
      const { expect } = state;
      const came = expect && tasks.find((x) => isIn(x, expect.folder) && !expect.known.includes(x.id));
      if (came) {
        const at = state.factories.findIndex((f) => f.folder === expect.folder) + 1;
        state = { ...state, expect: undefined };
        if (at && at === state.at && !state.open && !state.form) state = { ...state, tab: TABS.indexOf('Work'), from: 0, paged: false, on: `task:${came.id}`, open: { id: `task:${came.id}`, live: true, parts: [], title: '' } };
      }
      if (state.sent?.id?.startsWith('task:')) { const x = tasks.find((y) => `task:${y.id}` === state.sent.id); if (!x || x.steps.length > state.sent.steps) state = { ...state, sent: undefined }; }
      state = settle(state);
      const x = state.open?.steps && tasks.find((y) => `task:${y.id}` === state.open.id);
      if (x && (state.changed?.id !== state.open.id || state.changed.as !== stageOf(x))) state = { ...state, changed: changesOf(x) };
      state = { ...state, live: x ? liveOf(x) : null };
    };
    // Chats are files too. The open one is looked at often while it answers, so its words appear as they are written.
    let chatsAt = 0;
    const readChats = (now = false) => {
      const t = Date.now();
      if (away || (!now && t - chatsAt < (state.chats?.some((c) => c.running) ? 350 : TASKS_MS))) return;
      chatsAt = t;
      const was = state.chats?.find((c) => c.id === state.chat)?.running;
      state = settle({ ...state, chats: chats() });
      if (was && !state.chats.find((c) => c.id === state.chat)?.running) { asking = false; readAccounts(); } // what it used shows at once
    };
    const say = (id, name, words, model, more = {}) => {
      const a = (state.accounts ?? accounts()).find((x) => x.name === name);
      if (!a) throw new Error(`There is no account called ${name} here`);
      if (!canChat(a.agent)) throw new Error(`${a.title} can't answer inside the screen yet. Press t to open it by itself`);
      const at = chatOf(id).folder;
      send(id, a, words, { file: openWith(a, {}).file, model, env: cleanEnv(fs.realpathSync.native(at), { own: true }), ...more });
      readChats(true);
    };
    const drop = (id) => {
      try { removeChat(id); } catch (e) { return wrong(clean(e.message)); }
      state = { ...state, view: 'chats', chat: undefined, side: false, line: 0, open: null, on: undefined, draft: '', caret: 0, models: undefined, model: undefined, sure: undefined };
      readChats(true);
    };
    // Letters are words here, so every shortcut needs ctrl.
    // The list of models: asked for once for each account, while the person can type a name already.
    const lists = new Map();
    const openModels = () => {
      const a = talkingTo(state).account;
      if (!a) return;
      state = { ...state, models: { name: a.name, words: '', at: 0, all: lists.get(a.name) } };
      if (!lists.has(a.name)) modelsOf(a).then(safe((all) => { lists.set(a.name, all); if (state.models?.name === a.name) { state = { ...state, models: { ...state.models, all, at: 0 } }; draw(); } }), () => {});
    };
    let yes; // a y that waits a moment, in case a word follows
    const allow = (c, who, may) => { say(c.id, who.name, `You may do this now:\n${may.map((x) => x.what).join('\n')}\nGo on.`, state.model, { allow: may.map((x) => x.rule), alone: state.alone }); state = { ...state, up: 0, alone: undefined, model: undefined }; };
    const typed = (char, key, k, quick) => {
      if (yes) { clearTimeout(yes); yes = undefined; state = { ...state, draft: `y${state.draft ?? ''}`, caret: 1 + (state.caret ?? 0) }; }
      const c = state.chats?.find((x) => x.id === state.chat);
      const sure = state.sure;
      state = { ...state, sure: undefined, note: undefined };
      if (sure && k === 'escape') return draw();
      if (key?.ctrl && key.name === 'd') { if (sure) drop(state.chat); else state = { ...state, sure: true }; return draw(); }
      if (state.models) {
        const m = state.models; const list = found(m);
        if (k === 'escape' || (key?.ctrl && key.name === 'o')) state = { ...state, models: undefined };
        else if (k === 'up' || k === 'down') state = { ...state, models: { ...m, at: Math.max(0, Math.min(list.length - 1, m.at + (k === 'up' ? -1 : 1))) } };
        else if ((k === 'return' || k === 'enter') && !quick) state = { ...state, model: list[m.at] ?? '', models: undefined };
        else if (k === 'backspace') state = { ...state, models: { ...m, at: 0, words: [...m.words].slice(0, -1).join('') } };
        else if (char && !key?.ctrl && !key?.meta) state = { ...state, models: { ...m, at: 0, words: `${m.words}${clean(char)}`.slice(0, 120) } };
        return draw();
      }
      const draft = state.draft ?? '';
      const other = !draft && !quick && /^[12]$/.test(char ?? '') && talkingTo(state).move[Number(char) - 1];
      if (other) { state = { ...state, next: other.name, model: undefined }; return draw(); }
      const { may, canAlone, alone, account: who } = talkingTo({ ...state, room: roomOf(dims().width), high: inside(dims().height) });
      // The box has to have been there for a moment, and a y with more behind it is the beginning of a word.
      if (char === 'y' && !draft && !quick && !sure && may.length) { if (Date.now() - boxed.at < 700) return draw(); yes = setTimeout(safe(() => { yes = undefined; if (left || away || state.view !== 'chat' || state.chat !== c.id || state.draft) return; try { allow(c, who, may); } catch (e) { wrong(clean(e.message)); } draw(); }), HELD_MS); return draw(); }
      if (key?.ctrl && key.name === 'b' && canAlone && !quick) { state = { ...state, alone: !alone }; return draw(); }
      const caret = Math.min(state.caret ?? draft.length, draft.length);
      const write = (t) => ({ ...state, draft: draft.slice(0, caret) + t + draft.slice(caret), caret: caret + t.length });
      const before = [...segments.segment(draft.slice(0, caret))].at(-1)?.segment.length ?? 0; // one sign can be several long
      const after = [...segments.segment(draft.slice(caret))][0]?.segment.length ?? 0;
      const word = /\S+\s*$/.exec(draft.slice(0, caret))?.[0].length ?? caret;
      if (k === 'escape') state = settle({ ...state, view: 'chats', chat: undefined, model: undefined, open: null, note: undefined, on: `chat:${state.chat}` });
      else if (k === 'left') state = !draft && hasSide(dims().width) ? { ...state, side: true } : { ...state, caret: caret - (key?.meta || key?.ctrl ? word : before) };
      else if (k === 'right') state = { ...state, caret: caret + (key?.meta || key?.ctrl ? /^\s*\S*/.exec(draft.slice(caret))[0].length : after) };
      else if (k === 'home' || (key?.ctrl && key.name === 'a')) state = { ...state, caret: 0 };
      else if (k === 'end' || (key?.ctrl && key.name === 'e')) state = { ...state, caret: draft.length };
      else if (key?.meta && ['b', 'f'].includes(key.name)) state = { ...state, caret: key.name === 'b' ? caret - word : caret + /^\s*\S*/.exec(draft.slice(caret))[0].length };
      else if (k === 'up' || k === 'pageup') state = { ...state, up: Math.min(state.up + (k === 'up' ? 1 : 10), Math.max(0, page({ ...look(), now: Date.now() }, dims().width, dims().height).length - 4)) };
      else if (k === 'down' || k === 'pagedown') state = { ...state, up: Math.max(0, state.up - (k === 'down' ? 1 : 10)) };
      else if (key?.ctrl && key.name === 's') { const able = (state.accounts ?? []).filter((a) => canChat(a.agent) && !['out', 'gone'].includes(a.state)).map((a) => a.name); if (able.length) state = { ...state, model: undefined, next: able[(able.indexOf(state.next ?? c?.account) + 1) % able.length] }; }
      else if (key?.ctrl && key.name === 'o') openModels();
      else if (key?.ctrl && key.name === 'x') { const t = c?.turns.at(-1); if (t?.pid) stopRun(t.pid, { group: true }); readChats(true); }
      else if (key?.ctrl && key.name === 'u') state = { ...state, draft: draft.slice(caret), caret: 0 };
      else if (k === 'ctrl-w' || (k === 'backspace' && key?.meta)) state = { ...state, draft: draft.slice(0, caret - word) + draft.slice(caret), caret: caret - word };
      else if (k === 'backspace') state = { ...state, draft: draft.slice(0, caret - before) + draft.slice(caret), caret: caret - before };
      else if (k === 'delete') state = { ...state, draft: draft.slice(0, caret) + draft.slice(caret + after) };
      else if (k === 'return' || k === 'enter') {
        if (quick || key?.shift || key?.meta) state = write('\n');
        else if (/^\/model\s*$/.test(draft)) { state = { ...state, draft: '', caret: 0 }; openModels(); }
        else if (/^\/model\s+-/.test(draft)) return wrong('A model has a name, not an option');
        else if (/^\/model\s+\S+\s*$/.test(draft)) state = { ...state, model: draft.trim().split(/\s+/)[1], draft: '', caret: 0 };
        else if (draft.trim() && c && !c.running) { say(c.id, state.next ?? c.account, draft.trim(), state.model, { alone: state.alone }); state = { ...state, draft: '', caret: 0, up: 0, next: undefined, model: undefined, alone: undefined }; }
      } else if (char && !key?.ctrl && !key?.meta) { const more = char === '\t' ? ' ' : clean(char); state = write(char === ' ' ? ' ' : more); }
      draw();
    };
    const wrong = (words) => { state = { ...state, note: words, from: 0, paged: false, sent: undefined, expect: undefined }; draw(); };
    // A command of ours that goes on when the screen is closed. What it says is kept, so its reason is known when it can't start.
    const begin = (args, at) => {
      let fd;
      let child;
      let file;
      try {
        ({ file, fd } = newLog());
        child = spawn(process.execPath, [cli, ...args], { cwd: at.folder, detached: true, windowsHide: true, stdio: ['ignore', fd, fd], env: cleanEnv(fs.realpathSync.native(at.folder), { own: true }) });
      } catch (e) { wrong(clean(e.message)); return; } finally { if (fd !== undefined) fs.closeSync(fd); }
      soon = Date.now() + 6000;
      child.on('error', safe((e) => wrong(clean(e.message))));
      // 2 says that it never began. Everything later stands with the task itself.
      child.on('exit', safe((code) => { tasksAt = 0; if (code === 2 && !left) wrong(clean(fs.readFileSync(file, 'utf8').split(/\n\n.* \d+\.\d+\.\d+\n/)[0].split('\n').findLast((l) => l.trim()) ?? 'It could not start')); else if (state.sent) state = { ...state, sent: undefined }; }));
      child.unref();
    };
    let asking = false;
    // Each account is asked how much is used. That takes seconds, so nothing waits for it.
    const readAccounts = () => {
      if (away || asking) return;
      let all;
      try { all = accounts(); } catch (e) { if (state.view) wrong(clean(e.message)); return; }
      asking = true;
      const old = new Map((state.accounts ?? []).map((a) => [a.name, a]));
      state = settle({ ...state, accounts: all.map((a) => (old.has(a.name) ? { ...a, ...old.get(a.name), can: a.can } : a)) });
      const put = safe((a) => { if (!left) state = settle({ ...state, accounts: state.accounts.map((x) => (x.name === a.name ? { ...a, used: a.used ?? x.used } : x)) }); });
      readUsage();
      Promise.all(all.map((a) => askAccount(a).then(put, () => put({ ...a, state: 'unknown' })))).then(() => { asking = false; });
    };
    // Counting takes a while the first time, so a process of its own does it, and goes on where it stopped.
    let counting = false;
    const readUsage = () => {
      if (away || counting) return;
      counting = true;
      const at = own('.');
      ask(process.execPath, [cli, 'usage', '--json'], at, { ms: 90_000, says: (l) => l[0] }).then(safe(({ value }) => {
        counting = false;
        if (left || !value?.accounts) return;
        const by = new Map(value.accounts.map((a) => [a.name, a]));
        state = settle({ ...state, accounts: (state.accounts ?? []).map((a) => (by.has(a.name) ? { ...a, used: by.get(a.name) } : a)) });
        if (value.accounts.some((a) => a.partial)) setTimeout(safe(readUsage), 3000).unref();
      }));
    };
    const names = (at) => { try { return workers(AGENTS, at.folder).map((w) => w.name); } catch (e) { wrong(clean(e.message)); return []; } };
    const formFor = (of, at) => {
      if (of.kind === 'account') return newAccountForm(kinds());
      const room = roomIn(state.accounts);
      if (of.kind === 'chat') { const all = state.accounts ?? accounts(); return newChat({ names: all.map((a) => a.name), room, chats: chatsOf(all), account: of.account, words: of.words, ours: of.ours, folder: at?.folder ?? folderHere ?? home() }); }
      if (of.kind === 'factory') return newFactory(folderHere && !wide ? folderHere : `~${path.sep}`);
      if (!['new', 'role'].includes(of.kind)) { const t = state.status[at.folder]?.tasks?.find((x) => x.id === of.task); return t ? formOf(of, t, names(at), room) : undefined; }
      if (of.kind === 'role') return newRole({ ...of, names: names(at), now: state.status[at.folder]?.ai?.[of.role], room });
      let flows = [];
      let why = '';
      try { flows = flowsOf(copyOf(at.folder)); } catch (e) { why = clean(e.message).replace(/\.$/, ''); }
      return newTask({ flows, why, names: names(at), room, ai: chosenFor(at.folder), loose: fs.existsSync(at.folder) && git(at.folder, ['status', '--porcelain']).stdout.trim() !== '' });
    };
    const setUp = (at) => {
      const job = state.status[at.folder]?.setup?.start === 'empty' ? 'new' : 'setup';
      state = { ...state, sent: { id: 'setup', says: 'Putting the building blocks in place …' } };
      ask(process.execPath, [cli, job, at.folder, '--json'], at.folder, { says: (l) => l[0] }).then(safe(({ value, error }) => {
        if (left) return;
        if (error) { wrong(error); return; }
        state = settle({ ...state, sent: undefined, from: 0, status: { ...state.status, [at.folder]: { ...state.status[at.folder], built: { ...value, ...(calm ? {} : { tick: state.tick }) } } } });
        read(); draw();
      }));
    };
    const stopTask = (id) => {
      const s = load(id).steps.at(-1);
      if (s?.running && s.pid) try { stopRun(s.pid); } catch { /* it just ended */ }
      state = { ...state, sent: { id: `task:${id}`, steps: load(id).steps.length, says: 'Stopping …' } };
      soon = Date.now() + 6000;
      setTimeout(safe(() => { if (state.sent?.says === 'Stopping …') { state = { ...state, sent: undefined }; tasksAt = 0; } }), 4000).unref();
    };
    const listed = () => state.factories.some((f) => f.folder === folderHere);
    const read = () => { if (away) return; if (find) take(find()); for (const f of state.factories) if (!busy.has(f.folder)) {
      busy.add(f.folder);
      statusOf(f, cli).catch((e) => ({ ...NOTHING, at: Date.now(), error: e.message }))
        .then((s) => { busy.delete(f.folder); state = settle(arrange({ ...state, status: { ...state.status, [f.folder]: { ...s, ...(state.status[f.folder]?.built ? { built: state.status[f.folder].built } : {}) } } })); tasksAt = 0; });
    } };
    // Whatever goes wrong, the person gets the terminal back.
    const safe = (f) => (...a) => { try { return f(...a); } catch (e) { return leave(e); } };
    const timers = [setInterval(safe(readAccounts), ACCOUNTS_MS), setInterval(safe(read), EVERY_MS), setInterval(safe(() => { state.tick += calm ? 0 : 1; readTasks(); readChats(); draw(); }), TICK_MS)];
    let left = false;
    lookNewer?.().then(safe((version) => { if (version && !left) { state = { ...state, newer: version }; draw(); } }), () => {});
    const leave = (error) => {
      if (left) return;
      left = true;
      timers.forEach(clearInterval);
      endAll(); endAsking();
      stdout.off('resize', resized);
      for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.off(s, stop);
      if (away) { away.kill('SIGTERM'); away.unref(); stdout.write('\x1b[?25h'); } else give();
      if (error instanceof Error) reject(error); else resolve(state.quit === 'update' ? 'update' : undefined);
    };
    const stop = (signal) => { if (!(away && signal === 'SIGINT')) leave(); };
    const give = () => { pasting = false; stdin.off('keypress', keys); stdin.setRawMode(false); stdin.pause(); stdout.write('\x1b[0m\x1b[?25h\x1b[?2004l\x1b[?1049l'); };
    const back = () => { stdout.write('\x1b[?1049h\x1b[?2004h\x1b[?25l'); stdin.setRawMode(true); stdin.resume(); stdin.on('keypress', keys); };
    // The agent gets this terminal, the project's folder and the words. No shell reads them.
    const hand = ({ helper, task }) => {
      const at = state.factories[state.at - 1];
      const h = helpersIn(at.folder)[helper];
      return h && lend({ ...h, args: [task], folder: at.folder });
    };
    // The terminal goes to one program of the person's, and comes back when that ends.
    const lend = ({ name, file, args, folder: cwd, env: more = {}, after }) => {
      give();
      let done = false;
      const over = (note) => { if (done || left) return; done = true; away = null; state = { ...state, note, ...(note ? { from: 0, paged: false } : {}) }; back(); again(); read(); after?.(); };
      const failed = (e) => over(`${name} could not start here: ${e.code === 'ENOENT' && !fs.existsSync(cwd) ? 'the folder is gone' : e.message}`);
      try { away = spawn(file, args, { cwd, stdio: 'inherit', env: { ...apart(cleanEnv(fs.realpathSync.native(cwd), { own: true })), ...more } }); } catch (e) { return failed(e); }
      away.on('error', safe(failed)).on('exit', safe((status, signal) => over(signal ? `${name} was stopped (${signal})` : status ? `${name} ended with an error (${status})` : undefined)));
      return undefined;
    };
    let lastKey = 0;
    let pasting = false;
    let prior; // the key before this one
    let sureOf; // a yes that waits a moment, in case the key is only held down
    let asked = 0;
    const drafts = new Map(); // what was written and not sent waits in its chat
    const heard = (char, key) => {
      const k = key?.ctrl && ['c', 'u', 'w'].includes(key.name) ? `ctrl-${key.name}` : key?.name;
      if (/^paste-(start|end)$/.test(k ?? '')) { pasting = k === 'paste-start'; return; }
      if (pasting && Date.now() - lastKey > 1000) pasting = false; // its end got lost on the way
      const quick = pasting || Date.now() - lastKey < HAND_MS;
      if (state.sure && k !== 'escape' && k !== 'ctrl-c') {
        const held = quick || sureOf || Date.now() - lastKey < HELD_MS || Date.now() - asked < 300;
        clearTimeout(sureOf); sureOf = undefined; lastKey = Date.now();
        if (!held) sureOf = setTimeout(safe(() => { sureOf = undefined; if (!left && !away) deal(char, key, k, false); }), HELD_MS);
        return;
      }
      clearTimeout(sureOf); sureOf = undefined;
      deal(char, key, k, quick);
    };
    const deal = (char, key, k, quick) => {
      const was = state;
      const twice = quick && prior === 'return' && k === 'enter'; // the two halves of one line break from Windows
      prior = k;
      if (twice) return;
      // Counted from when this one is dealt with: a pasted text comes at once, and drawing a long one takes a while.
      try { hear(char, key, k, quick); } finally { lastKey = Date.now(); }
      if (state.sure && !was.sure) asked = Date.now();
      if (was.view === state.view && was.chat === state.chat) return;
      if (state.alone !== undefined) state = { ...state, alone: undefined };
      if (was.view === 'chat' && was.draft) drafts.set(was.chat, was.draft);
      if (state.view === 'chat' && !state.draft && drafts.has(state.chat)) { const draft = drafts.get(state.chat); drafts.delete(state.chat); state = { ...state, draft, caret: draft.length }; draw(); }
    };
    const hear = (char, key, k, quick) => {
      // A pasted text is words. Where nobody writes it does nothing, and it never answers "are you sure".
      if (k !== 'ctrl-c' && quick && !state.form && !state.find && !(state.view === 'chat' && !state.side) && char) return;
      if (state.form && k !== 'ctrl-c') {
        const was = state.form;
        const { args, ...form } = fill(state.form, key?.ctrl || key?.meta ? '' : char, k, { quick }) ?? {};
        state = { ...state, paged: false, from: 0, form: args || !form.kind ? undefined : form };
        if (args && form.kind === 'chat') {
          const [name, model, words, at] = args;
          if (!at) { state = { ...state, form: { ...was, missing: 'folder', on: was.fields.findIndex((x) => x.id === 'folder') } }; return wrong('Name a folder first'); }
          const cwd = folderFrom(at, folderHere ?? home());
          if (!fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) { state = { ...state, form: was }; return wrong(`There is no folder ${clean(cwd)}`); }
          const a = (state.accounts ?? accounts()).find((x) => x.name === name);
          if (words?.trim() && canChat(a?.agent)) { let id; try { id = newChatIn(cwd, words); say(id, name, words.trim(), model, was.ours && words.trim() === was.typed?.words && cwd === was.folder ? { allow: OURS(version()) } : {}); state = { ...state, view: 'chat', chat: id, at: 0, up: 0, draft: '', caret: 0, next: undefined, model: undefined, alone: undefined, open: null, side: false }; } catch (e) { if (id) removeChat(id); state = { ...state, form: was }; wrong(clean(e.message)); } return draw(); }
          try { lend({ ...openWith((state.accounts ?? accounts()).find((a) => a.name === name), { model, words }), folder: cwd }); } catch (e) { wrong(clean(e.message)); }
          return draw();
        }
        if (args && form.kind === 'factory') {
          try {
            const real = projectFolder(folderFrom(args[0], folderHere ?? home()));
            take(add(real));
            state = settle({ ...state, view: undefined, at: state.factories.findIndex((f) => f.folder === real) + 1, tab: TABS.indexOf('Setup'), line: 0, open: null, on: undefined, side: false });
            began = 0; read();
          } catch (e) { state = { ...state, form: was }; return wrong(clean(e.message)); }
          return draw();
        }
        if (args && form.kind === 'account') {
          try { const a = newAccount(...args); lend({ ...openWith(a, { signIn: true }), folder: home(), after: () => { asking = false; readAccounts(); } }); } catch (e) { wrong(clean(e.message)); }
          return draw();
        }
        if (args) {
          const at = state.factories[state.at - 1];
          if (form.kind === 'role') { try { choose(at.folder, ...args); } catch (e) { return wrong(clean(e.message)); } state = settle({ ...state, status: { ...state.status, [at.folder]: { ...state.status[at.folder], ai: chosenFor(at.folder) } } }); return draw(); }
          state = { ...state, note: undefined, ...(form.kind === 'new' ? { open: null, tab: TABS.indexOf('Work'), expect: { folder: at.folder, known: list().map((t) => t.id) } } : { sent: { id: `task:${form.task}`, steps: load(form.task).steps.length, says: 'It goes on …' } }) };
          begin(args, at);
        }
        return draw();
      }
      if (key?.ctrl && key.name === 'k' && !bare()) { state = { ...state, sure: undefined, find: state.find ? undefined : { words: '', at: 0 } }; if (state.find) state = { ...state, find: { ...state.find, on: finds(state)[0]?.id } }; return draw(); }
      if (state.find && k !== 'ctrl-c') {
        const lookFor = (words) => { state = { ...state, find: { words, at: 0 } }; state = { ...state, find: { ...state.find, on: finds(state)[0]?.id } }; };
        const was0 = state;
        const f = state.find; const list = finds(state); const now = spot(f, list); const it = list[now];
        if (k === 'escape') state = { ...state, find: undefined };
        else if (k === 'up' || k === 'down') state = { ...state, find: { ...f, ...((to) => ({ at: to, on: list[to]?.id }))(Math.max(0, Math.min(list.length - 1, now + (k === 'up' ? -1 : 1)))) } };
        else if ((k === 'return' || k === 'enter') && !quick) {
          if (!it) return undefined;
          state = { ...state, find: undefined, open: null, side: false, paged: false, from: 0, sure: undefined, note: undefined };
          if (it.to?.view === 'chat' && was0.view === 'chat' && it.to.chat === was0.chat) return draw();
          if (it.act) { try { state = { ...state, form: formFor(it.act.form, state.factories[state.at - 1]) }; } catch (e) { return wrong(clean(e.message)); } } else state = settle({ ...state, line: 0, ...it.to, tab: Math.max(0, TABS.indexOf(it.to.tab)) }, !!it.to.on);
          if (it.to?.view === 'accounts') readAccounts();
        } else if (k === 'backspace') lookFor([...f.words].slice(0, -1).join(''));
        else if (char && !key?.ctrl && !key?.meta) lookFor(`${f.words}${clean(char)}`.slice(0, 80));
        return draw();
      }
      if (state.view === 'chat' && !state.side && k !== 'ctrl-c') { try { return typed(char, key, k, quick); } catch (e) { return wrong(clean(e.message)); } }
      if (!['q', 'escape', 'ctrl-c'].includes(k)) {
        if (bare() && !['c', 'a', 't', 'n'].includes(k)) {
          if (k !== 'return' || wide) return undefined;
          try { state = { ...state, factories: add(), at: 1, tab: TABS.indexOf('Setup') }; } catch (e) { return leave(e); }
          began = Date.now(); read();
          return draw();
        }
        // Any key goes past the opening.
        if (!bare() && opens()) { began = 0; return draw(); }
      }
      const view = state;
      const { width, height } = dims();
      const high = inside(height);
      const all = page({ ...look(), now: Date.now() }, width, height);
      const { again: fresh, hide: gone, remove: away, start, to, act, stop: halt, add: more, ...next } = press({ ...state, canAdd: look().canAdd }, k ?? key?.sequence, { high, long: all.length, top: topOf(state, all, high), wide: hasSide(width), ready: readToEnd(state, all, { width, height }), lines: choices(state) });
      state = settle({ ...next, on: to ?? (next.at === state.at && next.tab === state.tab && next.line === state.line ? state.on : undefined), note: next.open === state.open ? next.note : undefined, turned: calm ? undefined : next.at !== state.at || next.tab !== state.tab ? state.tick : state.turned }, true);
      if (start) return hand(start);
      const at = state.factories[state.at - 1];
      if (halt) stopTask(halt);
      if (act?.form) try { state = { ...state, form: formFor(act.form, at), from: 0, paged: false }; } catch (e) { return wrong(clean(e.message)); }
      if (act?.setup) setUp(at);
      if (act?.diff) state = { ...state, from: 0, paged: true, diff: state.diff?.id === state.open.id ? undefined : diffOf(load(state.open.id.slice(5))) };
      if (act?.takeOff) { const a = state.accounts.find((x) => x.name === act.takeOff); takeOff(a).then(safe(() => { if (!left) { asking = false; state = settle({ ...state, open: null, line: 0, from: 0 }); readAccounts(); draw(); } }), safe((e) => { if (!left) wrong(clean(e.message)); })); }
      if (act?.signIn) {
        try { return lend({ ...openWith(state.accounts.find((x) => x.name === act.signIn), { signIn: true }), folder: home(), after: () => { asking = false; readAccounts(); } }); } catch (e) { return wrong(clean(e.message)); }
      }
      if (state.view === 'accounts' && view.view !== 'accounts') readAccounts();
      if (act?.run) { state = { ...state, note: undefined, sent: { id: state.open.id, steps: state.open.steps.length, says: 'It goes on …' } }; begin(act.run, at); }
      if (more) { try { take(add()); state = settle({ ...state, canAdd: undefined, at: state.factories.findIndex((f) => f.folder === folderHere) + 1, tab: TABS.indexOf('Setup'), line: 0, on: undefined }); read(); } catch (e) { wrong(clean(e.message)); } }
      if (state.quit) return leave();
      if (gone) { take(hide(gone)); state = settle({ ...state, at: 0, line: 0, on: undefined }); }
      if (away) drop(away);
      if (fresh) { read(); readAccounts(); }
      return draw();
    };
    const keys = safe(heard);
    // Another width breaks the words elsewhere, so an open line is read from its start again.
    const resized = safe(() => { if (state.open) state = { ...state, from: 0 }; again(); });
    stdout.write('\x1b[?1049h\x1b[?2004h\x1b[?25l\x1b[2J');
    readline.emitKeypressEvents(stdin, { escapeCodeTimeout: 40 });
    stdin.setRawMode(true); stdin.resume();
    stdin.on('keypress', keys); stdout.on('resize', resized);
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, stop);
    safe(() => { readChats(true); draw(); read(); readAccounts(); })();
  });
}
