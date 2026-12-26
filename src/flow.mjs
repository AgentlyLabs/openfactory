// Takes a task along the steps of a workflow, one fresh worker for each, for as long as the steps are done by roles that make or read
// something. A step of anyone else, like merging or putting it live, is where it stops: that is for the person, or the agent that called us.
import { HOMES, isFactory, readFactory } from './factory.mjs';
import { git, readInside } from './read.mjs';
import { load, note, place, said, standing, step } from './run.mjs';

const TIMES = 3; // the same step for one task: more of it means the plan is wrong, and not the work
// One role for a step. With several, the page doesn't say whether each of them does it or any one, so a person starts those.
const works = (flow, s) => s.by.length === 1 && (flow.roles[s.by[0]]?.edits || flow.roles[s.by[0]]?.reviews);

// The factory of the last commit, as the agents get it: they work in a copy that holds only that.
function committed(root) {
  const show = (f) => { const r = git(root, ['show', '--no-textconv', `HEAD:${f}`], { maxBuffer: 1 << 26 }); return r.status === 0 ? r.stdout : ''; };
  const home = HOMES.find((h) => isFactory(show(`${h}/factory.json`)));
  if (!home) throw new Error(HOMES.some((h) => isFactory(readInside(root, `${h}/factory.json`))) ? 'The factory is not committed yet, and the agents work in a copy that holds only what is. Commit it first' : 'This project has no factory, so there is no workflow to follow. "openfactory setup" makes one');
  const list = git(root, ['ls-tree', '-r', '-z', '--full-tree', 'HEAD', '--', `${home}/`]).stdout.split('\0').filter((l) => /^100/.test(l)).map((l) => l.slice(l.indexOf('\t') + home.length + 2)).filter((f) => /^(roles|workflows|extensions)\/[^/]+$/.test(f));
  return { home, factory: readFactory(list, (f) => show(`${home}/${f}`)) };
}
const sound = ({ home, factory }) => { if (factory.problems.length) throw new Error(`The factory has a fault, so nobody can follow it: ${home}/${factory.problems[0].file}: ${factory.problems[0].message}`); };

/** The workflows an agent can begin here. It throws with the reason when there is none. */
export function flowsOf(root) {
  const all = committed(root);
  sound(all);
  return [...all.factory.workTypes].filter(([, w]) => w.steps.some((s) => works({ roles: Object.fromEntries(all.factory.roles) }, s))).map(([id, w]) => ({ id, name: w.name ?? id, does: w.does ?? '' }));
}

/** The steps and roles as they are now, kept with the task: a worker that changes the pages doesn't change its own way. */
export function flowOf(root, name) {
  const { home, factory } = committed(root);
  const work = factory.workTypes.get(name);
  if (!work) throw new Error(`No workflow called ${name}. There are: ${[...factory.workTypes.keys()].join(', ') || 'none'}`);
  sound({ home, factory });
  const flow = { id: name, file: `${home}/${work.file}`, steps: work.steps.map(({ id, title, by, next, asks, reads, uses }) => ({ id, title, by, next, asks, reads, gate: uses.some((x) => factory.extensions.get(x)?.asks) })), roles: Object.fromEntries([...factory.roles.values()].map((r) => [r.id, { file: `${home}/${r.file}`, edits: r.edits, reviews: r.reviews }])) };
  if (!flow.steps.some((s) => works(flow, s))) throw new Error(`No step of ${name} is done by a role that edits or reviews`);
  return flow;
}

/** Where a task stands: the step that comes next, or why it stops there. What a person said or did is a step of its own. */
export function whereTo({ flow, steps: all }) {
  const steps = standing(all);
  const last = steps.at(-1);
  const some = (s) => s.by.some((r) => flow.roles[r]?.edits || flow.roles[r]?.reviews);
  const id = !last ? flow.steps.find(some).id : last.ok ? last.next ?? last.step : last.step;
  if (id === 'end') return { end: true };
  const at = flow.steps.find((s) => s.id === id);
  if (last?.ask) return { at, stop: `The ${last.role} needs an answer: ${last.ask}` };
  const asks = at.asks.length ? `, and asks ${at.asks.join('; ')}` : '';
  if (!works(flow, at)) return { at, stop: `"${at.title}" is for ${at.by.join(', ')}${asks}` };
  if (at.gate && !(last?.role === 'person' && last.step === id)) return { at, stop: `"${at.title}" uses something a person decides about first${asks}. "--next ${id}" is that person's yes` };
  const since = steps.slice(steps.findLastIndex((s) => s.role === 'person' || s.asked) + 1);
  if (since.filter((s) => s.ok && s.next && s.step === id).length >= TIMES) return { at, stop: `"${at.title}" was done ${TIMES} times and is still not through. Look at the plan before you go on` };
  return { at };
}

/** Puts on record what a person did or answered, so whoever goes on starts from there, also after a step that broke off. */
export function byPerson(run, { answer, next }) {
  const last = standing(run.steps).at(-1);
  const to = whereTo(run);
  if (last?.running) throw new Error(`${last.worker} is still at work on this task`);
  if (answer !== undefined) {
    if (!answer.trim()) throw new Error('The answer is empty');
    if (next === undefined && !last?.ask) throw new Error(run.steps.some((s) => s.answer === answer) ? 'This answer is saved already. Go on with --on <id> alone' : 'No question is open in this task. After a step you did yourself: --next <step>, with --answer for what the next one should know');
    if (next === undefined) return note(run, { step: last.step, next: last.step, question: last.ask, answer });
  }
  const ids = [...run.flow.steps.map((s) => s.id), 'end'];
  if (!ids.includes(next)) throw new Error(`No step called ${next}. There are: ${ids.join(', ')}`);
  return note(run, { step: to.at?.id ?? 'end', next, ...(answer === undefined ? {} : { said: answer }) });
}

const words = (run, at, role) => `You are the ${role}. Read the project's instructions, then ${run.flow.roles[role].file}, which is your role, and ${run.flow.file}, which is how this work moves. Do only the step "${at.title}" of it. ${place(run)} Stay in this folder. Never push, never merge, never put anything live, and change no other branch.${reading(run.flow, at, role) ? ' You only read here: change no file and commit nothing.' : ' Commit there if you can; if that is refused, leave the files as they are.'}

The task:

${run.task}${run.steps.filter((s) => s.answer).map((s) => `\n\nThe person was asked: ${s.question}\nand decided: ${s.answer}`).join('')}${run.steps.filter((s) => s.asked && !s.only).map((s) => `\n\nThe person told the ${s.role}: ${s.asked}`).join('')}${told(run)}${at.asks.length ? `\n\nIn this step a person decides: ${at.asks.join('; ')}. Where that applies and nothing above settles it, ask before you act.` : ''}

Your last message is the handover for the next worker, who knows only that: what is done or found, with lines, what you ran and what it printed, and what is open. End it with one last line, exactly one of these:
${at.next.map((n) => `Next: ${n.to}${n.when ? `   (${n.when})` : ''}`).join('\n')}
Ask: <one question>   (only when a person has to decide before anyone can go on)
Write that line without the part in brackets.${said(run.steps)}`;
// What a person did since the last worker, so nobody goes by a review that is out of date.
const told = ({ flow, steps }) => steps.slice(steps.findLastIndex((s) => s.role !== 'person') + 1).filter((s) => s.next && !s.answer).map((s) => `\n\nA person was at the step "${flow.steps.find((x) => x.id === s.step)?.title ?? s.step}" and sent the work on to "${s.next}"${s.said ? `, saying: ${s.said}` : ''}.`).join('');
/** Whether a role only reads at a step. */
export const reading = (flow, at, role) => at.reads || !flow.roles[role].edits;

// The last line a worker wrote, as one of the ways this step has.
const way = (at) => (text) => {
  const line = text.split('\n').at(-1).replace(/[*_`#]/g, '').trim();
  const ask = /^ask: *(\S.*)$/i.exec(line)?.[1];
  const next = /^next: *([\p{L}\p{N} -]+?)\.?$/iu.exec(line)?.[1].toLowerCase().replace(/ +/g, '-');
  return ask ? { ask } : at.next.some((n) => n.to === next) ? { next } : { why: 'did not say which step comes next' };
};

/** The steps a person can still talk to: the newest one of each role whose agent keeps its session. */
export const talkable = ({ steps }) => steps.filter((s, i) => s.session && !s.running && !steps.slice(i + 1).some((t) => t.role === s.role && t.session)).reverse();

const ONLY = /^only an answer\.?$/i;
/** Says something to the agent of a step, which goes on in its own session and in the same folder. It answers, or it changes something, and
 *  then the work moves on from its step like after any other. `workers` are the ones that are here now. */
export async function talk(run, { words: text, to, workers, tell }) {
  if (!text.trim()) throw new Error('Say something first');
  const now = run.steps.at(-1);
  if (now?.running) throw new Error(`${now.worker} is at work. A message can't reach it before it ends. Wait for it, or stop it`);
  const can = talkable(run);
  const s = to === undefined ? can[0] : can.find((x) => String(x.n) === to);
  if (!s) throw new Error(`No agent of this task can be asked${to === undefined ? '. Its session is kept only for Claude Code and Codex, started our own way' : ` as step ${to}. There are: ${can.map((x) => `${x.n} (${x.role}, ${x.worker})`).join(', ') || 'none'}`}`);
  const worker = workers.find((w) => w.name === s.worker && w.run.resume);
  if (!worker || !/^\w[\w-]*$/.test(s.session)) throw new Error(`${s.worker} is not here any more, and only that account has this session`);
  const at = run.flow?.steps.find((x) => x.id === s.step);
  const reads = s.reads ?? s.role === 'reviewer';
  const after = run.steps.filter((x) => x.n > s.n);
  const prompt = `The person who gave this task says to you:

${text.trim()}

You are still the ${s.role}, in the same folder and with the same limits: never push, never merge, never put anything live.${reads ? ' You only read here: change no file and commit nothing.' : ''}${said(after)}

If this needs no change${reads ? ' and your verdict stays' : ''}, answer in a few plain sentences and end with one last line, exactly "Only an answer". Otherwise do it. Your last message is then the handover for the next worker, who knows only that, and ends with one last line, exactly one of these:
${at ? `${at.next.map((n) => `Next: ${n.to}${n.when ? `   (${n.when})` : ''}`).join('\n')}\nAsk: <one question>` : reads ? 'Verdict: ready\nVerdict: not ready' : 'Done'}`;
  const judge = (words, { changed }) => {
    const last = words.split('\n').at(-1).replace(/[*_`#]/g, '').trim();
    // What changed files was more than an answer, whatever it says.
    if (ONLY.test(last)) return changed ? { next: at?.next[0].to } : { only: true };
    if (at) return way(at)(words);
    const verdict = /^verdict: (ready|not ready)\.?$/i.exec(last)?.[1].toLowerCase();
    return !reads ? {} : verdict ? { verdict } : { why: 'did not say whether its verdict stays' };
  };
  tell({ worker, role: s.role, at });
  return step(run, worker, s.role, { mode: reads ? 'reviewer' : 'builder', text: prompt, judge, session: s.session, more: { step: s.step, reads: s.reads, asked: text.trim() } });
}

/** Goes on until a person is needed, a step fails or the end is reached. `pick(role, reads)` gives the worker, `tell` hears of each step. */
export async function follow(id, { pick, tell }) {
  for (;;) {
    const run = load(id);
    const to = whereTo(run);
    if (to.end || to.stop) return { run, ...to };
    const [role] = to.at.by;
    const reads = reading(run.flow, to.at, role);
    const worker = pick(role, reads);
    tell({ worker, role, at: to.at });
    const s = await step(run, worker, role, { mode: reads ? 'reviewer' : 'builder', text: words(run, to.at, role), judge: way(to.at), more: { step: to.at.id, reads } });
    tell({ worker, role, at: to.at, done: s });
    if (!s.ok) return { run: load(id), at: to.at, failed: s, reads };
  }
}
