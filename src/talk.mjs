// How a chat looks: what the person said, what the agent did and answered, and the field to say more in.
import { beside, bold, cut, dim, ends, ink, on, pick, run, pad, spinner, whole } from './draw.mjs';

const [ORANGE, GREEN, BLUE, GREY] = [[226, 132, 98], [120, 214, 178], [92, 150, 255], [200, 200, 212]];
const BRAND = { 'claude-code': ['Claude', '✻', ORANGE, [ORANGE, [255, 184, 140]]], codex: ['ChatGPT', '⬡', GREEN, [[70, 170, 136], GREEN]], antigravity: ['Antigravity', '✦', BLUE, [BLUE, [160, 196, 255]]], 'gemini-cli': ['Gemini', '✦', BLUE, [BLUE, [176, 130, 255]]], 'grok-build': ['Grok', '◆', GREY, [[146, 146, 160], GREY]], opencode: ['OpenCode', '◇', GREY, [[146, 146, 160], GREY]] };
const brand = (agent) => BRAND[agent] ?? [null, '•', 'dim', [GREY, GREY]];
/** The sign of an agent, always the same one in the same colour. */
export const mark = (agent) => ink(brand(agent)[1], brand(agent)[2]);
/** What an account is called: whose AI it is, and the name the person gave it. The first one of an agent has none. */
export const called = (a) => { const [b] = brand(a?.agent); const own = b && a.name !== a.agent ? a.name.replace(new RegExp(`^${b}(-|$)`, 'i'), '') : ''; return [b ?? a?.name ?? '', own]; };
export const named = (a, strong) => { const [b, own] = called(a); return `${mark(a?.agent)} ${strong ? bold(b) : b}${own ? ` ${dim(own)}` : ''}`; };
export const brandOf = (agent) => brand(agent)[3];
/** The colours of a bar: those of the AI, and warm ones when little is left. */
export const heat = (used, agent) => (used >= 90 ? [[246, 190, 92], [244, 98, 88]] : used >= 75 ? [[246, 190, 92], [246, 190, 92]] : brand(agent)[3]);
export const percent = (used) => (used >= 90 ? ink(`${Math.round(used)}%`, 'bad') : `${Math.round(used)}%`);
const DIFF = 6; // lines of a change that show
const change = (i, w) => { const all = [...i.minus.map((l) => ['-', l, [255, 150, 140], [47, 29, 33]]), ...i.plus.map((l) => ['+', l, [140, 230, 170], [24, 42, 35]])]; return [`  ${ink(i.state === 'failed' ? '✗' : '✓', i.state === 'failed' ? 'bad' : 'good')} ${ends(bold(cut(i.file, w - 18)), `${ink(`+${i.plus.length}`, 'good')} ${ink(`-${i.minus.length}`, 'bad')}`, w - 4)}`,
  ...all.slice(0, DIFF).map(([k, l, c, g]) => `    ${on(ink(pad(cut(`${k} ${l}`, w - 6), w - 6), c), g)}`), ...(all.length > DIFF ? [dim(`    ${all.length - DIFF} more lines`)] : [])]; };
/** One thing an agent said, did or changed. */
export const item = (i, w, tick) => (i.kind === 'text' ? ['', ...whole(i.text, w - 4).map((l) => `  ${l}`)] : i.kind === 'diff' ? change(i, w) : [`  ${i.state === 'running' ? spinner(tick) : i.state === 'failed' ? ink('✗', 'warn') : ink('✓', 'good')} ${dim(cut(i.what, w - 6))}`]);

/** What the last answer was not allowed to do, all of it. */
export const wantsOf = (chat) => { const t = chat?.turns.at(-1); const seen = new Set(); return !t || t.running || t.alone ? [] : (t.wants ?? []).filter((x) => x.what && !seen.has(x.what) && seen.add(x.what)); };
export const asksFirst = (chat, w) => { const all = wantsOf(chat); return all.length ? ['', ...beside(w, { title: 'It asks you first', tone: 'warn', lines: (i) => [...all.filter((x) => x.rule), ...all.filter((x) => !x.rule)].flatMap((x) => [...whole(x.what, i - 2).map((l, k) => `${k ? ' ' : ink('›', x.rule ? 'warn' : 'dim')} ${x.rule ? l : dim(l)}`), ...(x.rule ? [] : [dim(cut('  this one can only be allowed in its own app', i))])]) })] : []; };
/** Everything said in a chat. */
export function talk(chat, w, tick) {
  return [...chat.turns.flatMap((t, n) => {
    const before = chat.turns[n - 1];
    const moved = before && before.account !== t.account ? [dim(`  ${mark(t.agent)} from here on with ${t.account}. It was told what was said, not more.`), ''] : [];
    return [...(n ? [''] : []), ...moved, ...whole(t.text, w - 4).map((l) => `${ink('▎', 'pink')}${on(pad(` ${l}`, w - 1), 'raised')}`), '', ...t.items.flatMap((i) => item({ ...i, state: i.state === 'running' && !t.running ? 'failed' : i.state }, w, tick)),
      ...(t.live ? ['', ...whole(t.live, w - 4).map((l) => `  ${l}`)] : t.running && !t.items.some((i) => i.state === 'running') ? [`  ${spinner(tick)} ${dim('at work')}`] : []), ...(t.error ? ['', ...whole(t.error, w - 6).map((l, i) => `  ${i ? ' ' : ink('!', 'warn')} ${l}`)] : [])];
  }), ...asksFirst(chat, w)];
}
const LIST = 8;
/** The models that fit what was typed. The first one is the account's own choice, and a name that is not listed can be used as it stands. */
export const found = ({ all, words }) => { const w = words.trim().toLowerCase(); const hit = (all ?? []).filter((m) => m.toLowerCase().includes(w)); return [...(w ? [] : ['']), ...hit, ...(w && !hit.some((m) => m.toLowerCase() === w) ? [words.trim()] : [])]; };
/** The list to choose a model from. */
export const picker = (p, w, high = LIST) => { const most = Math.max(1, Math.min(LIST, high)); const list = found(p); const from = Math.max(0, Math.min(list.length - most, p.at - most + (most > 2 ? 2 : 1))); return beside(w, { title: 'Model', tone: 'pink', lines: (i) => [`${ink('❯', 'pink')} ${p.words ? `${cut(p.words, i - 6)}▏` : dim('Type to search, or its exact name')}`,
  ...list.slice(from, from + most).map((m, n) => { const known = !m || p.all?.includes(m); return pick(from + n === p.at, ends(cut(m || 'As this account is set', i - 14), !known ? dim('as typed') : m === p.now ? ink('now', 'good') : '', i)); }),
  ...(p.all ? list.length > most ? [dim(`${p.at + 1} of ${list.length}`)] : [] : [`${spinner(p.tick ?? 0)} ${dim('asking for its models')}`])] }); };
const ROWS = 4;
/** The rows of the field, with the one the cursor is in always among them. */
const around = (text, w) => { const all = whole(text, w); const at = all.findIndex((l) => l.includes('▏')); const from = Math.max(0, Math.min(all.length - ROWS, at - ROWS + 2)); return all.slice(from, from + ROWS); };
/** The field at the bottom, with who answers next. */
export const field = ({ draft = '', caret = draft.length, running, account, used, model, move = [], moved, resets, may = [], canAlone, alone }, w) => beside(w, { title: '', tone: move.length || may.length ? 'warn' : running ? 'dim' : 'pink', lines: (i) => [
  ...(move.length ? [cut(`${ink('!', 'warn')} ${bold(`${called(account).filter(Boolean).join(' ')} is ${used >= 100 ? 'used up' : 'almost used up'}`)}${resets ? dim(`, starts again ${resets}`) : ''}`, i), cut(`${move.map((a, n) => `${ink(String(n + 1), 'warn')} go on with ${named(a)} ${dim(`${Math.round(a.used)}% used`)}`).join('   ')}`, i)] : moved ? [dim(cut('Your next message goes there, with everything said so far', i))] : []),
  ...(may.length ? [cut(`${ink('y', 'warn')} allow ${may.length > 1 ? 'these' : 'this'} and go on   ${canAlone ? `${ink('ctrl b', 'warn')} let it work by itself` : ''}`, i)] : []),
  ...(draft ? around(`${draft.slice(0, caret)}▏${draft.slice(caret)}`, i - 2).map((l, n) => `${n ? ' ' : ink('❯', 'pink')} ${l}`) : [`${ink('❯', 'pink')} ${dim(running ? 'It answers. You can write the next message already' : 'Say something')}`]),
  ends(account ? `${named(account)}${alone ? ` ${dim('·')} ${ink('works by itself', 'pink')}` : ''}${model ? ` ${dim('·')} ${cut(model, Math.max(8, i - 60))}` : ''}` : dim('This account is gone. Ctrl s picks another'), used === null || used === undefined ? '' : `${i < 64 ? '' : `${run(used, 14, heat(used, account.agent))} `}${bold(percent(used))} ${dim('used')}`, i)] });
