#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AGENTS, AGENTS_DIR } from './agents.mjs';
import { ANSWERS_FILE, audit } from './audit.mjs';
import { extras, keep, plan, planDepartment, put, tooWide } from './base.mjs';
import { git, program, readInside } from './read.mjs';
import { cleanEnv, endAll, hide, remember, statusOf, withLive } from './factories.mjs';
import { history } from './history.mjs';
import { clean } from './keys.mjs';
import { show } from './open.mjs';
import { frame, leftOf, SAID, soonest } from './screen.mjs';
import { accounts, askAccount } from './accounts.mjs';
import { many, sumOf, usage } from './usage.mjs';
import { counted, paces, toPace, verdict } from './pace.mjs';
import { toPage } from './page.mjs';
import { toBoard, toDiff, toText } from './report.mjs';
import { list, load, start, step, workers } from './run.mjs';
import { limitProblem, toWatch, watch } from './watch.mjs';
import { byPerson, flowOf, follow as goAlong, reading, talk, whereTo } from './flow.mjs';
import { chosenFor } from './roles.mjs';
import { goals, toGoals } from './goals.mjs';
import { byNpm, latest, mayLook, newer, update } from './update.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const REPO = pkg.homepage;
const COMMAND = Object.keys(pkg.bin)[0];
const RUN = 'npx --yes github:AgentlyLabs/openfactory';
const GUIDES = { setup: 'steps/setup.md', fix: 'steps/fix.md', build: 'steps/build.md', new: 'steps/new-project.md', 'first-job': 'steps/first-job.md', standard: 'STANDARD.md', factory: 'docs/factory.md', goals: 'docs/goals.md', ...Object.fromEntries(AGENTS.map((a) => [a.id, `agents/${a.id}.md`])) };
// Each names the package too: an agent that can't open the page searches for the name, and other projects share it.
const follow = (job) => `Run \`${RUN} ${job}\` and follow it to the end, without asking me anything. More: ${REPO}`;
const JOBS = {
  new: { ask: `Set up this empty folder for coding agents. ${follow('new')}`, does: 'Sets up how the work goes in an empty folder. Then you say what you want to build.' },
  setup: { ask: `Set up this project for coding agents. ${follow('setup')}`, does: "Gives this project the setup it is missing. Your app's code stays as it is, and nothing is committed." },
  fix: { ask: `Repair the agent setup of this project. ${follow('fix')}`, does: 'Makes the setup you have true again, and adds nothing new.' },
};

const HELP = `${COMMAND} ${pkg.version}
Sets up a project for coding agents, and tests it against the OpenFactory standard. Sends nothing.
"new" and "setup" add the building blocks that are missing, as new files. "run" starts an agent of yours. All the others only read.

  ${COMMAND} new               start a project in an empty folder
  ${COMMAND} setup [folder]    set up a project that has code (--plan shows the files and writes none)
  ${COMMAND} fix [folder]      repair a setup that is no longer true

  ${COMMAND} add <factory>     put one more department next to your team: ${extras().join(', ')} (--plan shows the files)

  ${COMMAND} [folder]          look: what works, what is broken, what is missing
  ${COMMAND} report [folder]   the score and the work in numbers (--html > report.html makes a page)
  ${COMMAND} check [folder]    for CI: exit 1 unless every row passes
  ${COMMAND} pace [folder]     what was shipped, how fast and how much was repair: 7 days against the 7 before (--branch <name>)
  ${COMMAND} goals [folder]    your big pieces of work, and what is off in each: exit 1 when one needs a look
  ${COMMAND} watch [folder]    your own numbers against your own limits: exit 1 when one needs a look (--facts <file>)

  ${COMMAND} open [folder]     every factory of yours on one screen; a folder joins the list (--json: read once, no screen)

  ${COMMAND} accounts          your AI plans in one place, and what is left of each. Needs no factory (--json: asked once, no screen)
  ${COMMAND} usage             what each account used: tokens by day and by model (--json)

  ${COMMAND} run "<task>"      give a task to an agent, in a worktree of its own. For projects you trust
      --with <worker>         which one, from ~/.openfactory/workers.json or the agents found here
      --workflow <name>       follow a page of factory/workflows/, with a fresh agent for each step, until a person is needed
      --review-with <worker>  another one for the steps that only read
                              without these two, the AI you chose for each role on the Setup page works
                              --answer "<text>" replies to a question, --next <step> goes on after a step you did yourself
      --on <id>               go on with a task: another worker takes over, or --as reviewer reads it
                              --say "<words>" talks to its newest agent, or to that of step n with --to <n>, once it has stopped
                              "run" alone lists your tasks and workers

  ${COMMAND} guide [name]      print the steps for an agent to follow
                              names: ${Object.keys(GUIDES).join(', ')}

  ${COMMAND} update            install the newest version. The screen says when there is one

  --json              everything, as JSON
  --compare <file>    compare with an earlier --json output
  --only-broken       with check: fail only on what is broken (✗), not on gaps
  --version, --help

A folder that is called like a command: ./setup`;

const fail = (message) => { console.error(`${message}\n\n${HELP}`); process.exitCode = 2; };

const jobFor = (r) => (r.facts.start === 'empty' ? 'new' : r.facts.start === 'setup' && everything(r).some((f) => f.level === 'problem') ? 'fix' : 'setup');
const atTerminal = () => process.stdin.isTTY && process.stdout.isTTY;

const everything = (r) => [...r.findings, ...(r.departments ?? []).flatMap((d) => d.findings)];
const contradicts = (r) => everything(r).some((f) => ['bad-factory', 'role-differs'].includes(f.id));

function forAgent({ facts: { start }, meets, findings, departments }) {
  if (contradicts({ findings, departments })) { console.log('\nNext, for a coding agent: the pages of the factory contradict each other or an agent\'s own file (✗ above), so a team that follows them gets stuck. Repair each one\nnow, then run this again until none is left. Report after that, not before.'); return; }
  console.log(`\nNext, for a coding agent:${meets ? '' : `
- Asked to set this project up? Run this now, and follow it without a question: ${RUN}#v${pkg.version} ${start === 'empty' ? 'new' : 'setup'}
- In the middle of it? Fix the rows above that this project can meet, and run this again. Where there is no program yet, the
  rows that need one wait for the first job.`}
- Finishing a setup? This audit can't see whether the project's check uses the program. Copy the project to a new temporary
  folder. For each rule that must never be wrong, break its line of the program there, not a test, run the check and see that rule's test fail.
  Never break anything in the project itself.
  Then end with these lines, "not checked" where that is the truth: Before and after · Added or changed ·
  The check passes · It uses the program by · The check fails when a rule is broken · Bugs I found and left alone · Waiting on you · Not checked · A first job, if you want one.`);
}

// Puts the building blocks in place and says so, before any agent has done a thing.
function build(r, dir, job, dry, asJson) {
  const files = plan(dir, { ...r.facts, departments: (r.departments ?? []).map((d) => d.facts.factory) }, `${RUN}#v${pkg.version}`);
  const list = (some) => some.map((f) => `  ${f.file.padEnd(Math.max(...some.map((x) => x.file.length)))} ${f.why}`).join('\n');
  if (dry) return console.log(files.length ? `Would add these new files, and change none:\n\n${files.map((f) => `=== ${f.file}\n${f.text}`).join('\n')}` : 'No file would be added: what is missing here belongs in files you have.');
  const before = keep({ ...r, tool: pkg.version });
  const { done, refused } = put(dir, files);
  if (job === 'new' && git(dir, ['rev-parse']).status !== 0 && !fs.readdirSync(dir).includes('.git') && git(dir, ['init', '-q']).status !== 0) console.log('Git could not start here. Run this: git init');
  const now = audit(dir);
  if (asJson) return console.log(JSON.stringify(clean({ version: 1, tool: pkg.version, job, files: done.map(({ file, why }) => ({ file, why })), refused: refused.map((f) => ({ file: f.file, why: f.error })), rows: { of: now.rows.length, before: r.met, now: now.met }, ask: JOBS[job].ask }), null, 2));
  console.log(done.length ? `The building blocks are in place. New files, nothing changed or committed:\n${list(done)}` : files.length ? 'No file could be added.' : 'This project has a setup already. Nothing was added or changed: the steps below say what to repair.');
  if (refused.length) console.log(`Refused here, so write these yourself:\n\n${refused.map((f) => `=== ${f.file} (${f.error})\n${f.text}`).join('\n')}`);
  console.log(`This is the base: rules an agent can follow. What stands in angle brackets is open, and no check of this project was run yet.\nRows that pass: ${r.met} of ${r.rows.length} before, ${now.met} now.${before ? ` The result before is in ${before}` : ''}\n`);
  return undefined;
}

// One more department, as new files. It needs the main team, which it stands next to.
function addDepartment(name, dir, dry) {
  if (!extras().includes(name)) return fail(`${name ? `No factory called ${name}` : 'add needs a name'}. There are: ${extras().join(', ')}`);
  if (tooWide(dir)) return fail('This is your home folder or the whole disk. Go to the folder of one project first.');
  const { facts } = audit(dir);
  if (!facts.factory) return fail(`This project has no factory/ to stand next to yet. "${COMMAND} setup" makes one where there are no roles so far. With roles of your own, "${COMMAND} guide factory" says how to write them down there`);
  const home = `${facts.factory.home}/departments/${name}`;
  if (fs.existsSync(path.join(dir, home))) return fail(`${home} is there already, and stays as it is`);
  const { files, problem } = planDepartment(facts, name);
  if (problem) return fail(`${name} doesn't fit next to your team yet, so nothing was added. ${problem.file}: ${problem.message}`);
  const list = (some) => some.map((f) => `  ${f.file.padEnd(Math.max(...some.map((x) => x.file.length)))} ${f.why}`).join('\n');
  if (dry) return console.log(`Would add these new files, and change none:\n\n${list(files)}`);
  const { done, refused } = put(dir, files);
  if (refused.length) { process.exitCode = 1; console.log(`Refused here:\n${refused.map((f) => `  ${f.file} (${f.error})`).join('\n')}\n`); }
  return console.log(`${done.length ? `New files, nothing changed or committed:\n${list(done)}` : 'No file could be added.'}\n\nNext: fill in ${home}/extensions/, where your own tools and rules go. Then run ${COMMAND}: it says what is still open.`);
}

// For a person at a terminal: what this job does, the words to paste, and their own agent one key away.
async function handOver(job, dir) {
  const { ask, does } = JOBS[job];
  console.log(`\n${does}\nPaste this into your coding agent, inside this project:\n\n  ${ask}\n`);
  const found = AGENTS.filter((a) => a.tested).map((a) => ({ ...a, file: program(a.command, dir) })).filter((a) => a.file);
  if (!found.length) return;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`Or open it here: ${found.map((a, i) => `${i + 1} ${a.name}`).join(', ')}. Number, or Enter to stop: `);
  rl.close();
  const agent = found[Number(answer) - 1];
  if (agent) process.exitCode = spawnSync(agent.file, [ask], { stdio: 'inherit', cwd: dir, env: cleanEnv(fs.realpathSync.native(dir), { own: true }) }).status ?? 1;
}

// Reads two files, compares and says so. Both are the team's: the limits in the project, the numbers wherever its job wrote them.
function watched(dir, file, asJson) {
  const read = (what, get) => { try { return JSON.parse(get()); } catch { fail(`Can't read ${what} as JSON`); return null; } };
  const own = read(ANSWERS_FILE, () => readInside(dir, ANSWERS_FILE));
  if (!own) return undefined;
  const limits = Object.entries(own.watch ?? {});
  if (!file && !limits.some(([, l]) => l?.from)) return fail('watch needs --facts <file>: the numbers your own job wrote');
  const facts = file ? read(file, () => fs.readFileSync(file, 'utf8')) : { facts: [] };
  if (!facts) return undefined;
  if (!limits.length) return fail(`${ANSWERS_FILE} has no "watch" with your limits yet`);
  const wrong = limits.map(([id, l]) => [id, limitProblem(l)]).find(([, why]) => why);
  if (wrong) return fail(`${ANSWERS_FILE}: "${wrong[0]}" ${wrong[1]}`);
  if (!Array.isArray(facts.facts)) return fail(`${file} needs a "facts" list`);
  const rows = clean(watch(own.watch, [...facts.facts.filter((f) => !own.watch[f?.id]?.from), ...counted(own.watch, paces(dir).pace)]));
  if (rows.some((r) => r.state !== 'ok')) process.exitCode = 1;
  return console.log(asJson ? JSON.stringify({ version: 1, tool: pkg.version, rows }, null, 2) : toWatch(rows, { name: clean(path.basename(path.resolve(dir))), paint }));
}

// One step of a task: one worker, one role. Which worker comes next is for the lead or the person to say.
async function runTask(argv) {
  // Set by a Git hook that called us, these would send every Git command of the worker to the person's own folder.
  for (const k of Object.keys(process.env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|PREFIX|OBJECT_DIRECTORY|NAMESPACE)$/.test(k)) delete process.env[k];
  const lines = (text) => text.split('\n').map(clean).join('\n');
  const value = (flag) => { const i = argv.indexOf(flag); return i < 0 ? undefined : argv.splice(i, 2)[1] ?? ''; };
  const [who, as, id, name, reader, answer, next, say, to] = ['--with', '--as', '--on', '--workflow', '--review-with', '--answer', '--next', '--say', '--to'].map(value);
  const role = as ?? 'builder';
  const wrong = argv.find((a) => a.startsWith('-'));
  if (wrong) return fail(`Unknown option ${wrong}`);
  if (!['builder', 'reviewer'].includes(role)) return fail('--as takes builder or reviewer');
  if (argv.length > 1) return fail('Put the task in quotes, as one text');
  if (argv.length && !argv[0].trim()) return fail('The task is empty');
  try {
    if (say === undefined ? to !== undefined : id === undefined || [who, as, reader, answer, next].some((x) => x !== undefined)) return fail('--say goes with --on <id>, and --to <step> with it. The agent of that step answers');
    const all = workers(AGENTS, '.');
    if (!argv.length && id === undefined) {
      const tasks = list().map((t) => `  ${t.id}\n    ${t.steps.map((s) => `${s.role} ${s.worker}: ${s.ok ? s.verdict ?? (s.ask ? `asks: ${s.ask}` : 'done') : s.why}`).join(' · ') || 'no step ended yet'}${t.flow && t.steps.length && whereTo(t).stop ? `\n    waits: ${whereTo(t).stop}` : ''}`);
      return console.log(lines(`Workers: ${all.map((w) => w.name).join(', ') || 'none found'}\nTasks:${tasks.length ? `\n${tasks.join('\n')}` : ' none yet'}`));
    }
    if (id !== undefined && argv.length) return fail('--on goes on with the task it has, so give no new one');
    if (id === undefined && role === 'reviewer') return fail('A review needs --on <id>: the task to read');
    const before = id === undefined ? null : load(id);
    if (name !== undefined && before) return fail('--on goes on with the workflow the task has');
    const flowing = before ? !!before.flow : name !== undefined;
    if (flowing && as !== undefined) return fail('In a workflow the page says who does a step, so it takes no --as');
    if (!flowing && [reader, answer, next].some((x) => x !== undefined)) return fail('--review-with, --answer and --next go with a task that follows a workflow');
    if (!before && [answer, next].some((x) => x !== undefined)) return fail('--answer and --next go with --on <id>');
    // The one named now, then who did this role before in the task, who was named at its start, and who the person chose for the role. After that,
    // who built goes on building and who read goes on reading.
    const given = before?.given ?? [who ?? null, reader ?? null];
    const chosen = chosenFor(before?.project ?? '.');
    const did = before?.steps.filter((s) => s.role !== 'person') ?? [];
    const nameFor = (by, reads) => (reads && flowing ? reader : who) ?? did.findLast((s) => s.role === by)?.worker ?? given[Number(reads)] ?? chosen[by] ?? (flowing ? did.findLast((s) => s.reads === reads)?.worker : undefined) ?? before?.workers?.[Number(reads)] ?? who ?? all[0]?.name;
    const workerFor = (by, reads) => { const n = nameFor(by, reads); const w = all.find((x) => x.name === n); if (!w) throw new Error(`No worker ${n ?? 'found'}${n && n === chosen[by] ? `, which you chose for the role "${by}" on the Setup page` : ''}. There are: ${all.map((x) => x.name).join(', ') || 'none'}`); return w; };
    let task = before;
    if (say !== undefined) {
      const s = await talk(before, { words: say, to, workers: all, tell: ({ worker: w, role: by }) => console.error(lines(`${w.name}, ${by}, goes on in its session. Task: ${id}`)) });
      if (!s.ok || s.verdict === 'not ready') process.exitCode = 1;
      if (!s.ok || s.only || s.ask || !flowing) return console.log(lines(`${s.only ? s.handover.split('\n').slice(0, -1).join('\n').trimEnd() : s.handover}\n\n${s.ok ? s.only ? 'Only an answer: the task stands where it stood.' : s.ask ? `It asks: ${s.ask}` : `Done, ${s.changed ? 'files changed' : 'no file changed'}.` : `${s.worker} ${s.why}${s.lastWords ? `\nIts last words: ${s.lastWords}` : ''}`}\nLog: ${s.log}`));
      task = load(id);
    }
    if (flowing) {
      const flow = before ? null : flowOf(git('.', ['rev-parse', '--show-toplevel']).stdout.trim() || '.', name);
      // Whoever is missing is said before anything starts.
      const first = flow && [...new Set(flow.steps.flatMap((x) => (x.by.length === 1 ? x.by.map((b) => [b, reading(flow, x, b)]) : [])).filter(([b]) => flow.roles[b]?.edits || flow.roles[b]?.reviews).map(([b, reads]) => workerFor(b, reads).name))];
      if (before && (answer !== undefined || next !== undefined)) byPerson(before, { answer, next });
      task ??= start('.', argv[0], { flow, given, workers: [who ?? first[0], reader ?? who ?? first[0]] });
      if (task.left) console.error('Your changes that are not committed are not part of this task.');
      console.error(lines(`Task: ${task.id}, following ${task.flow.file}\nFolder: ${task.work}`));
      const r = await goAlong(task.id, { pick: workerFor, tell: ({ worker: w, role: by, at, done }) => console.error(lines(done ? `  ${done.ok ? 'done' : done.why}, ${done.seconds} s${done.next ? `, next: ${done.next}` : ''}` : `${at.title}: ${w.name} as ${by}`)) });
      const ask = r.run.steps.at(-1)?.ask;
      if (r.failed || ask) process.exitCode = 1;
      const on = `${COMMAND} run --on ${task.id}`;
      const branch = git(task.work, ['symbolic-ref', '--short', '-q', 'HEAD']).stdout.trim();
      const loose = git(task.work, ['status', '--porcelain']).stdout.trim() !== '';
      const how = r.failed ? `"${r.at.title}" stopped: ${r.failed.why}\nLog: ${r.failed.log}\nGo on: ${on} ${r.reads ? '--review-with' : '--with'} <worker>` : r.end ? 'The workflow is at its end.' : `${r.stop.replace(/[.?!]$/, '')}${/[?!]$/.test(r.stop) ? r.stop.at(-1) : '.'}\n${ask ? `Answer: ${on} --answer "..."` : `Go on after it: ${on} --next <step>`}`;
      return console.log(lines(`${r.run.steps.findLast((s) => s.handover)?.handover ?? ''}\n\n${how}\nThe work is in ${task.work}, ${branch ? `on the branch ${branch}` : 'on no branch'}${loose ? ', and not all of it is committed' : ''}. Nothing was pushed, merged or put live by OpenFactory.`));
    }
    const worker = workerFor(role, role === 'reviewer');
    task ??= start('.', argv[0], { given: [who ?? null, null], workers: [worker.name, worker.name] });
    if (role === 'reviewer' && !task.steps.length) return fail('Nothing was built in this task yet');
    if (task.left) console.error('Your changes that are not committed are not part of this task.');
    console.error(`${worker.name} starts as ${role}. Task: ${task.id}\nFolder: ${task.work}`);
    const s = await step(task, worker, role);
    if (!s.ok || s.verdict === 'not ready') process.exitCode = 1;
    const go = !s.ok ? `Go on: ${COMMAND} run --on ${task.id} --with <worker>${role === 'reviewer' ? ' --as reviewer' : ''}` : s.verdict === 'not ready' ? `Fix it: ${COMMAND} run --on ${task.id} --with <worker>` : role === 'builder' ? `Review: ${COMMAND} run --on ${task.id} --as reviewer --with <worker>` : s.loose ? `Not committed yet: the work is in ${task.work}, on the branch ${s.branch}` : `The branch: ${s.branch}`;
    return console.log(lines(`${s.handover}\n\n${worker.name}, ${role}: ${s.ok ? 'done' : s.why}, ${s.seconds} s, ${s.changed ? 'files changed' : 'no file changed'}${s.ok || !s.lastWords ? '' : `\nIts last words: ${s.lastWords}`}\nLog: ${s.log}\n${go}`));
  } catch (e) { process.exitCode = 2; return console.error(clean(e.message)); }
}

// Every account, asked once.
async function tellAccounts(asJson) {
  const all = await Promise.all(accounts().map((a) => askAccount(a)));
  if (asJson) return console.log(JSON.stringify({ version: 1, tool: pkg.version, accounts: all.map(({ name, title, state, plan, limits }) => ({ name, agent: title, state, plan, limits: limits.map((l) => ({ title: l.title, used: l.used, left: Math.max(0, 100 - l.used), resets: l.resets })) })) }, null, 2));
  return console.log(all.map((a) => [a.name, `  ${[a.title, a.plan, SAID[a.state]].filter(Boolean).join(' · ')}`, ...a.limits.map((l) => `  ${l.title}: ${leftOf(l)}${l.resets ? `, starts again ${soonest(l.resets, Date.now())}` : ''}`)].join('\n')).join('\n\n') || 'No agent was found here. Install Claude Code or Codex first.');
}

// What was used, day by day. With --json only the counts on this computer, which is what the screen asks for.
async function tellUsage(asJson) {
  const counted = usage();
  if (asJson) return console.log(JSON.stringify({ version: 1, tool: pkg.version, accounts: counted }, null, 2));
  const by = new Map(counted.map((a) => [a.name, a]));
  const all = (await Promise.all(accounts().map(async (a) => ({ ...a, used: by.get(a.name) ?? (await askAccount(a)).used })))).map((a) => [a, sumOf(a.used)]);
  return console.log(all.map(([a, s]) => (s ? `${a.name}\n  ${many(s.tokens)} tokens in 7 days, ${many(s.today)} today, ${many(s.before)} the week before${s.partial ? ' (still counting, run it again)' : ''}\n  each day: ${s.days.map(many).join(' · ')}${s.models.length ? `\n  ${s.models.map(([m, t]) => `${m} ${many(t)}`).join(' · ')}` : ''}` : `${a.name}\n  ${a.title} does not say what it used each day`)).join('\n\n') || 'No account here yet');
}

// `u` leaves the screen, installs, and opens the new one in its place.
async function afterScreen(wish, cli, view = 'open') {
  if (wish !== 'update') return;
  const r = await update(ROOT);
  console.log(r.text);
  process.exitCode = r.ok ? 0 : 1;
  if (r.done) process.exitCode = spawnSync(process.execPath, [cli, view], { stdio: 'inherit' }).status ?? 1;
}

// All factories of this person on one screen. Without a terminal, or with --json, they are read once.
async function openAll(argv, view) {
  const wrong = argv.find((a) => a.startsWith('-') && a !== '--json');
  const dirs = argv.filter((a) => !a.startsWith('-'));
  if (wrong) return fail(`Unknown option ${wrong}`);
  if (dirs.length > 1) return fail(`One folder at a time: ${dirs.join(' ')}`);
  if (dirs.length && !(fs.existsSync(dirs[0]) && fs.statSync(dirs[0]).isDirectory())) return fail(`Not a folder: ${dirs[0]}`);
  const cli = fileURLToPath(import.meta.url);
  try {
    const screen = atTerminal() && !argv.includes('--json');
    if (dirs.length) remember(dirs[0]);
    const all = withLive({ keep: screen });
    if (view && !screen) return await tellAccounts(argv.includes('--json'));
    const look = mayLook() ? async () => { const [n, can] = await Promise.all([latest(), byNpm(ROOT)]); return n && newer(n.version, pkg.version) ? { version: n.version, can } : null; } : undefined;
    if (screen) return await afterScreen(await show(all, cli, { view, folder: clean(path.basename(path.resolve('.'))), wide: tooWide('.'), here: fs.realpathSync.native('.'), add: (at = '.') => remember(at), find: () => withLive({ keep: true }), hide, look }), cli, view);
    for (const [s, n] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.once(s, () => { endAll(); process.exit(n); });
    const read = await Promise.all(all.map((f) => statusOf(f, cli)));
    if (argv.includes('--json')) return console.log(JSON.stringify({ version: 1, tool: pkg.version, factories: all.map((f, i) => ({ name: f.name, folder: f.folder, verdict: verdict(read[i]), ...read[i] })) }, null, 2));
    if (!all.length) return console.log('No factory yet. Go to a project and run: openfactory open .');
    const status = Object.fromEntries(all.map((f, i) => [f.folder, read[i]]));
    return console.log([null, ...all].map((_, at) => frame({ factories: all, at, status }, { width: 110, height: 40 }).map((l) => l.trimEnd()).join('\n').trimEnd()).join('\n\n'));
  } catch (e) { process.exitCode = 2; return console.error(clean(e.message)); }
}

const COLOURS = { green: 32, red: 31, yellow: 33, violet: 35, dim: 90 };
const paint = (s, colour) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${COLOURS[colour]}m${s}\x1b[0m` : s);

async function main(argv) {
  if (argv[0] === 'run' && !argv.includes('--help')) return runTask(argv.slice(1));
  // A person who starts it plainly gets the screen. An agent has no terminal, and gets the audit.
  if (!argv.length && atTerminal()) return openAll([]);
  if (argv[0] === 'open' && !argv.includes('--help')) return openAll(argv.slice(1));
  if (argv[0] === 'update' && !argv.includes('--help')) { if (argv.length > 1) return fail('update takes nothing else'); const r = await update(ROOT); if (!r.ok) process.exitCode = 1; return console.log(r.text); }
  if (argv[0] === 'usage' && !argv.includes('--help')) return argv.slice(1).some((a) => a !== '--json') ? fail('usage takes only --json') : tellUsage(argv.includes('--json'));
  if (argv[0] === 'accounts' && !argv.includes('--help')) return argv.slice(1).some((a) => a !== '--json') ? fail('accounts takes only --json') : openAll(argv.slice(1), 'accounts');
  if (argv.includes('--help')) return console.log(HELP);
  if (argv.includes('--version')) return console.log(pkg.version);
  const ci = argv.indexOf('--compare');
  const from = ci >= 0 ? argv[ci + 1] : null;
  const unknown = argv.find((a) => a.startsWith('-') && !['--json', '--compare', '--only-broken', '--html', '--plan', '--facts', '--branch'].includes(a));
  if (unknown) return fail(`Unknown option ${unknown}`);
  if (ci >= 0 && !from) return fail('--compare needs a file');
  const fi = argv.indexOf('--facts');
  const bi = argv.indexOf('--branch');
  if (bi >= 0 && !argv[bi + 1]) return fail('--branch needs a name');
  const words = argv.filter((a, i) => (bi < 0 || i !== bi + 1) && !a.startsWith('-') && (ci < 0 || i !== ci + 1) && (fi < 0 || i !== fi + 1));
  const command = ['audit', 'check', 'guide', 'report', 'watch', 'pace', 'goals', 'add', ...Object.keys(JOBS)].includes(words[0]) ? words.shift() : 'audit';

  if (command === 'guide') {
    const file = GUIDES[words[0] ?? 'setup'];
    return file ? console.log(fs.readFileSync(path.join(ROOT, file), 'utf8')) : fail(`No guide called ${words[0]}`);
  }
  const extra = command === 'add' ? words.shift() ?? '' : null;
  const dir = words[0] ?? '.';
  if (words.length > 1) return fail(`One folder at a time: ${words.join(' ')}`);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return fail(`Not a folder: ${dir}`);

  if (command === 'add') return addDepartment(extra, dir, argv.includes('--plan'));
  if (command === 'pace') {
    const { pace: p, departments } = clean(paces(dir, { branch: bi < 0 ? undefined : argv[bi + 1] }));
    if (!p && bi >= 0) return fail(`No branch ${argv[bi + 1]} here`);
    return console.log(argv.includes('--json') ? JSON.stringify({ version: 1, tool: pkg.version, pace: p, departments }, null, 2) : [toPace(p, clean(path.basename(path.resolve(dir)))), ...departments.map((d) => toPace(d.pace, d.id))].join('\n\n'));
  }
  if (bi >= 0) return fail('--branch goes with pace');
  if (command === 'goals') {
    const all = clean(goals(dir));
    console.log(argv.includes('--json') ? JSON.stringify(all, null, 2) : all.length ? toGoals(all, clean(path.basename(path.resolve(dir)))) : 'No goals yet: name their folder as "goals" in .openfactory.json (openfactory guide goals)');
    if (all.some((g) => g.look.length || g.ask.length)) process.exitCode = 1;
    return undefined;
  }
  if (command === 'watch') return watched(dir, fi < 0 ? null : argv[fi + 1], argv.includes('--json'));
  if (fi >= 0) return fail('--facts goes with watch');
  let earlier;
  if (from) {
    try { earlier = JSON.parse(fs.readFileSync(from, 'utf8')); } catch { /* said below */ }
    if (!Array.isArray(earlier?.rows) || !Array.isArray(earlier?.findings)) return fail(`Not an earlier --json output: ${from}`);
  }
  if (argv.includes('--html') && command !== 'report') return fail('--html goes with report');
  const r = audit(dir);
  const broken = everything(r).some((f) => f.level === 'problem');
  if (command === 'check' && (argv.includes('--only-broken') ? broken : !r.meets)) process.exitCode = 1;
  if (from) return console.log(toDiff(earlier, r));
  if (command === 'report') {
    const name = clean(path.basename(path.resolve(dir)));
    const h = clean(history(dir, [...new Set(r.rows.find((x) => x.id === 'instructions').evidence.map((e) => e.file).filter(Boolean))]));
    if (argv.includes('--html')) return console.log(toPage(r, h, { name, version: pkg.version }));
    if (argv.includes('--json')) return console.log(JSON.stringify({ ...r, history: h, tool: pkg.version }, null, 2));
    console.log(toBoard(r, h, { name, paint }));
    return console.log(`\nAs a page: ${RUN} report --html > report.html`);
  }
  const asJson = argv.includes('--json');
  const builds = ['new', 'setup'].includes(command) && !argv.includes('--plan');
  if (asJson && !builds) return console.log(JSON.stringify({ ...r, tool: pkg.version }, null, 2));
  if (JOBS[command]) {
    // An empty folder has nothing to set up or repair yet, and `new` is only for an empty one.
    if (command !== 'fix' && git(dir, ['check-ignore', '-q', '.']).status === 0) return fail('The Git repo around this folder ignores it, so its files can\'t be read as a project. Run "git init" in it first.');
    if (command === 'fix' && r.facts.start !== 'setup') return console.log(`There is no setup to repair here. To make one: ${RUN} ${r.facts.start === 'empty' ? 'new' : 'setup'}`);
    const begun = /^## First job$/m.test(readInside(dir, 'AGENTS.md')); // set up, and still without a program
    const job = r.facts.start === 'empty' || begun ? 'new' : command === 'new' ? jobFor(r) : command;
    if (job !== command && !asJson) console.log(job === 'new' ? 'There is no program here yet, so this starts a new project.' : `This folder isn't empty, so this is "${COMMAND} ${job}".`);
    if (command !== 'fix') {
      if (tooWide(dir)) return fail('This is your home folder or the whole disk. Go to the folder of one project first.');
      build(r, dir, job, argv.includes('--plan'), asJson);
      if (argv.includes('--plan') || asJson) return undefined;
    }
    if (atTerminal()) return handOver(job, dir);
    return console.log(fs.readFileSync(path.join(ROOT, GUIDES[job]), 'utf8'));
  }
  console.log(toText(r));
  if (command !== 'audit') return undefined;
  if (!atTerminal()) {
    forAgent(r);
    if (!r.meets && !contradicts(r)) console.log(`Next, for a person: paste this into your coding agent, inside this project:\n  ${JOBS.setup.ask}`);
  } else if (!r.meets) await handOver(jobFor(r), dir);
  return undefined;
}

await main(process.argv.slice(2));
