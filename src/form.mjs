// What a person fills in on the screen: a new task, an answer, where work goes next. A form is plain data, and ends as a command of ours.
const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const MOST = 6000;
// The command line would take words that begin with a dash for an option.
const words = (t) => t.trim().replace(/^(?:-+\s*)+/, '');
const text = (id, label, hint = '') => ({ id, label, hint, type: 'text', value: '' });
const choice = (id, label, options, at = 0) => ({ id, label, type: 'pick', options, at: Math.max(0, at) });
export const valueOf = (form, id) => { const f = form.fields.find((x) => x.id === id); return !f ? undefined : f.type === 'text' ? (['answer', 'say'].includes(id) ? f.value.trim() : words(f.value)) : f.options[f.at]?.value; };

const free = (r) => !r || r.free;
const pickOf = (names, room) => names.map((n) => ({ value: n, label: n, does: room[n]?.says ?? '' }));
/** One more account: which agent, and what the person calls it. */
export const newAccountForm = (kinds) => ({ kind: 'account', title: 'Add an account', send: 'Sign in', on: 0, blocked: !kinds.length, fields: [choice('agent', 'Which agent', kinds), text('name', 'What do you call it?', 'Like work, or claude-2.')],
  says: kinds.length ? ['The agent opens its own sign-in, right here. OpenFactory never sees your password or your keys.', 'Check what your plans allow before you use several of one kind.'] : ['No agent was found here that can hold several sign-ins. Install Claude Code or Codex first.'] });

// Only what that agent can be told as it opens.
const chatFields = (chats, who, folder) => { const c = chats[valueOf({ fields: [who] }, 'account')] ?? {}; return [...(c.words || c.ask ? [text('words', 'What do you want to do?', 'Enter starts it. Leave it empty to open the app of the agent itself.')] : []), who, ...(c.model ? [...(c.models?.length ? [choice('model', 'Which model', [{ value: null, label: 'As that account is set' }, ...c.models.map((m) => ({ value: m, label: m }))])] : []),
  text('named', c.models?.length ? 'Or another model, by its exact name' : 'Which model, by its exact name', 'You can leave this empty.')] : []), ...(folder === undefined ? [] : [{ ...text('folder', 'In which folder', 'The folder of a project.'), value: folder }])]; };
/** A chat with one agent: the account, the model and the first words. */
export function newChat({ names, room = {}, chats, account, folder, words: begun, ours }) {
  const first = Math.max(0, account ? names.indexOf(account) : names.findIndex((n) => free(room[n])));
  return { kind: 'chat', title: 'New chat', send: 'Start it', on: 0, blocked: !names.length, chats, folder, ours, typed: begun ? { words: begun } : {}, fields: chatFields(chats, choice('account', 'With which account', pickOf(names, room), first), folder).map((f) => (f.id === 'words' && begun ? { ...f, value: begun } : f)),
    says: names.length ? ['Claude Code and Codex answer right here. They can read, change and run things in this folder, with the permissions of that agent. Only in a project you trust. Without first words, or with another agent, its own app opens.'] : ['No agent was found here. Install Claude Code or Codex, or press a and add an account.'] };
}

/** A factory in any folder. A folder that is not there yet becomes a new project. */
export const newFactory = (folder) => ({ kind: 'factory', title: 'Set up a factory', send: 'Go on', on: 0, fields: [{ ...text('folder', 'In which folder?', 'The folder of your project. One that is not there yet is made.'), value: folder }],
  says: ['Next you see what it would add. Nothing is written into a project before you say so there.'] });

/** A new piece of work. `flows` are the workflows of the project, or `why` says why none can be followed. */
export function newTask({ flows, why, names, loose, room = {}, ai = {} }) {
  const flow = [...flows.map((f) => ({ value: f.id, label: f.name, does: f.does })), { value: null, label: 'One agent, without a workflow', does: 'it builds, and stops' }];
  // What was chosen for each role stands first, and then no name goes along.
  const set = Object.entries(ai).filter(([, w]) => names.includes(w));
  const who = [...(set.length ? [{ value: null, label: 'As you set it for each role', does: set.map(([r, w]) => `${r}: ${w}`).join(' · ') }] : []), ...pickOf(names, room)];
  const first = Math.max(0, names.findIndex((n) => free(room[n])));
  // Fresh eyes: another account or agent reads, where one has room.
  const second = names.findIndex((n, i) => i !== first && free(room[n]));
  const other = second < 0 ? first : second;
  return { kind: 'new', title: 'Give work', send: 'Start', on: 0, fields: [text('task', 'What should be done?', 'In your own words. The agent gets exactly this.'), choice('flow', 'How', flow, flow.findIndex((f) => f.value === 'feature')), choice('builder', 'Who builds', who, set.length ? 0 : first), choice('reader', 'Who reviews', who, set.length ? 0 : other)],
    says: [...(names.length ? [] : ['No agent was found here. Install Claude Code or Codex first, or list yours in workers.json.']), ...(why ? [`No workflow can be followed yet: ${why}.`] : []), ...(loose ? ['Your changes that are not committed are not part of it.'] : []),
      'It works by itself, in a copy of its own, with the permissions of that agent. Only for a project you trust. Nothing is merged without you.'], blocked: !names.length };
}
/** Which AI works for a role from now on. */
export const newRole = ({ role, name, names, now, room = {} }) => ({ kind: 'role', role, title: `Which AI works as ${name}?`, send: 'Keep it', on: 0, fields: [choice('who', name, [{ value: null, label: 'No fixed one', does: 'you choose when you give work' }, ...pickOf(names, room)], names.indexOf(now) + 1)], says: ['Only for this project, and only for you. A task that has begun stays with who works on it.'] });
/** The form behind a key on a task. */
export function formOf(of, t, names, room = {}) {
  const who = pickOf(names, room);
  // The same one goes on, unless it has nothing left.
  const same = names.indexOf(t.worker);
  const next = same >= 0 && free(room[t.worker]) ? same : names.findIndex((n) => n !== t.worker && free(room[n]));
  if (of.kind === 'answer') return { ...of, title: t.ask ?? 'Answer', send: 'Send the answer', on: 0, says: ['The one who asked goes on, and everyone after sees what you decided.'], fields: [text('answer', 'Your answer')] };
  if (of.kind === 'again') return { ...of, title: 'Go on', send: 'Go on', on: 0, says: ['It gets the same copy, and what was handed over so far.'], fields: [choice('who', 'Who goes on', who, next)], blocked: !names.length };
  if (of.kind === 'talk') { const all = t.talks.filter((s) => names.includes(s.worker)); return { ...of, title: 'Talk to an agent of this task', send: 'Send', on: 0, blocked: !all.length, fields: [text('say', 'What do you want to say?', 'A question, or something it should change.'), choice('to', 'To', all.map((s) => ({ value: String(s.n), label: `${s.title}: ${s.worker}`, does: `it did this step as the ${s.role}, and remembers it` })))],
    says: all.length ? ['It goes on in its own session, in the same copy. A question gets an answer, and the task stays where it stands. A change moves on from its step, so it is reviewed again where your workflow says so.'] : ['The account that did this is not here any more, and only that one has the session.'] }; }
  const ways = of.ways.map((id) => t.ways.find((w) => w.id === id)).filter(Boolean).map((w) => ({ value: w.id, label: w.title }));
  return { ...of, title: of.back ? 'Send it back' : 'Where does it go now?', send: 'Send it on', on: 0, says: [], fields: [choice('next', 'To', ways, ways.findIndex((w) => w.value === of.first)), text('say', 'What the next one should know', 'You can leave this empty.')] };
}

/** The command a filled form stands for, or the field that is still missing. */
export function commandOf(form) {
  const v = (id) => valueOf(form, id);
  if (form.kind === 'new') return !v('task') ? { missing: 'task' } : { args: ['run', v('task'), ...(v('flow') ? ['--workflow', v('flow'), ...(v('reader') ? ['--review-with', v('reader')] : [])] : []), ...(v('builder') ? ['--with', v('builder')] : [])] };
  if (form.kind === 'role') return { args: [form.role, v('who')] };
  if (form.kind === 'talk') return !v('say') ? { missing: 'say' } : { args: ['run', '--on', form.task, '--say', v('say'), '--to', v('to')] };
  if (form.kind === 'chat') return { args: [v('account'), v('named') || v('model') || null, v('words') || '', ...(form.folder === undefined ? [] : [v('folder')])] };
  if (form.kind === 'factory') return !v('folder') ? { missing: 'folder' } : { args: [v('folder')] };
  if (form.kind === 'account') return !v('name') ? { missing: 'name' } : { args: [v('agent'), v('name')] };
  if (form.kind === 'answer') return !v('answer') ? { missing: 'answer' } : { args: ['run', '--on', form.task, '--answer', v('answer')] };
  if (form.kind === 'again') return { args: ['run', '--on', form.task, ...(form.flow ? [form.reads ? '--review-with' : '--with', v('who')] : ['--with', v('who'), '--as', form.reads ? 'reviewer' : 'builder'])] };
  return { args: ['run', '--on', form.task, '--next', v('next'), ...(v('say') ? ['--answer', v('say')] : [])] };
}

const typedIn = (form) => Object.fromEntries(form.fields.filter((f) => f.type === 'text').map((f) => [f.id, f.value]));
const at = (fields) => ({ fields, on: fields.findIndex((f) => f.id === 'account') });
// Another account has other models. What was typed stays, also past one that has no field for it.
const turned = (form) => (form.kind === 'chat' && form.fields[form.on].id === 'account' ? { ...form, typed: { ...form.typed, ...typedIn(form) }, ...at(chatFields(form.chats, form.fields[form.on], form.folder).map((f) => (f.options ? f : { ...f, value: typedIn(form)[f.id] ?? form.typed?.[f.id] ?? f.value }))) } : form);

/** A form after a key. `quick` is a key that came too fast for a hand: pasted text, whose line breaks never send anything. Null closes the form. */
export function fill(form, char, key, { quick = false } = {}) {
  const last = form.fields.length; // the button stands after the fields
  const at = form.fields[form.on];
  const to = (n) => ({ ...form, missing: undefined, on: Math.max(0, Math.min(last, n)) });
  const set = (more) => ({ ...form, missing: undefined, fields: form.fields.map((f, i) => (i === form.on ? { ...f, ...more } : f)) });
  const add = (t) => { const value = at?.type === 'text' ? `${at.value.slice(0, caret)}${t}${at.value.slice(caret)}` : ''; return at?.type === 'text' && value.length <= MOST ? set({ value, caret: caret + t.length }) : form; };
  // Text is written where the cursor stands.
  const caret = at?.type === 'text' ? Math.min(at.caret ?? at.value.length, at.value.length) : 0;
  const before = at?.type === 'text' ? [...segments.segment(at.value.slice(0, caret))].at(-1)?.segment.length ?? 0 : 0;
  // A new chat: the words, and the account under them. Up and down choose the account while the words stay, tab goes to the model.
  if (form.kind === 'chat') {
    const who = form.fields.findIndex((f) => f.id === 'account');
    const stops = form.fields.map((_, i) => i).filter((i) => i !== who);
    const by = { up: -1, down: 1 }[key];
    if (by && !quick) { const f = form.fields[who]; if (!f.options.length) return form; const next = turned({ ...form, on: who, fields: form.fields.map((x, i) => (i === who ? { ...f, at: (f.at + by + f.options.length) % f.options.length } : x)) }); const back = next.fields.findIndex((x) => x.id === at?.id && x.id !== 'account'); return { ...next, on: back >= 0 ? back : next.fields.findIndex((x) => x.id !== 'account') < 0 ? next.on : next.fields.findIndex((x) => x.id !== 'account') }; }
    if (key === 'tab' && !quick) return stops.length ? to(stops[(stops.indexOf(form.on) + 1) % stops.length]) : form;
    if ((key === 'return' || key === 'enter') && !quick) return form.blocked ? form : { ...form, args: commandOf(form).args };
  }
  switch (key) {
    case 'escape': return null;
    case 'up': return to(form.on - 1);
    case 'tab': if (quick) return add(' '); // falls through
    case 'down': return to(form.on + 1);
    case 'return': case 'enter': {
      if (quick) return add(' ');
      if (form.on < last) return to(form.on + 1);
      if (form.blocked) return form;
      const { missing, args } = commandOf(form);
      return missing ? { ...form, missing, on: form.fields.findIndex((f) => f.id === missing) } : { ...form, args };
    }
    case 'left': case 'right': if (at?.type === 'text') return set({ caret: key === 'left' ? caret - before : caret + ([...segments.segment(at.value.slice(caret))][0]?.segment.length ?? 0) }); return at?.type === 'pick' && at.options.length ? turned(set({ at: (at.at + (key === 'left' ? -1 : 1) + at.options.length) % at.options.length })) : form;
    case 'backspace': return at?.type === 'text' ? set({ value: at.value.slice(0, caret - before) + at.value.slice(caret), caret: caret - before }) : form;
    case 'ctrl-u': return at?.type === 'text' ? set({ value: '', caret: 0 }) : form;
    case 'ctrl-w': return at?.type === 'text' ? set({ value: at.value.slice(0, caret).replace(/\S+\s*$/, '') + at.value.slice(caret), caret: at.value.slice(0, caret).replace(/\S+\s*$/, '').length }) : form;
    default: return char && !/[\x00-\x1f\x7f-\x9f]/.test(char) ? add(char) : form;
  }
}
