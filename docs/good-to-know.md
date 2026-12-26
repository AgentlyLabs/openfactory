# Good to know

What is worth knowing before you rely on it, and what the README leaves out.

- Other projects are called OpenFactory too. This one is `AgentlyLabs/openfactory` on GitHub. Codex could not open the
  GitHub page on its first day and searched its way to another one, so the message to paste carries the whole command.
- The commands run from this repository and need Git. npm has it too, without Git and sometimes a version behind: `npx @agentlylabs/openfactory`.
- Its own tests pass on Linux, macOS and Windows, with Node 18 and 22. Whole setups with an agent were tried on a Mac only.
- You need Node 18 or newer. Without it, the agent does the same tests by reading.
- The audit can't see what lives in an account, like schedules. It asks, and you can
  [answer in a file](../STANDARD.md#answering-for-what-the-repo-cant-show). The report marks that as your word, and it expires.
- It finds evidence by names, headings and **English** wording, so it can be wrong both ways. Instructions in another language or in unusual words can fail a row
  that is really there: use the headings it names, or answer the row. [Tell us](https://github.com/AgentlyLabs/openfactory/issues)
  when it is.
- A row you skip with a reason counts as passed, and the report says so.
- A pass means the setup is there and nothing found in it is broken. It doesn't mean your tests are good, or that
  your program runs.
- In Claude Code there is also a plugin: `/plugin marketplace add AgentlyLabs/openfactory`, then
  `/plugin install openfactory@agentlylabs`, then `/openfactory:openfactory`.

## A badge

With [this workflow](../templates/openfactory.yml) in `.github/workflows/`, CI runs the check on every pull request and every push to `main`:

```markdown
[![OpenFactory](https://github.com/OWNER/REPO/actions/workflows/openfactory.yml/badge.svg)](https://github.com/AgentlyLabs/openfactory)
```

For programs there is `--json` ([schema](../schemas/report.schema.json)), and `--compare <file>` shows what changed since an earlier one.

## Safe to run, in full

- The audit only reads. `new` and `setup` add new files, and never change, replace or delete one. None of these runs your code or makes network
  calls. [`run`](run.md) starts an agent of yours, which does what you let it. (`npx` itself downloads the
  package, and npm follows a project's own `.npmrc`. In a project you don't trust, run it from another folder and name the project.)
- No dependencies and no install scripts. It hides the keys it recognises from everything it prints.
- The steps tell your agent to write only the setup's own files, to leave your app's code alone and to commit nothing, so `git status` and
  `git diff` together show all of it. Schedules, connected tools and your personal settings each need your own yes. **Nothing enforces this, and an agent can
  slip:** read `git status` and `git diff` before you commit.
- A committed setup file that disappears fails the audit, and so does a committed permission rule of Claude Code or Codex, until you
  commit that as meant.

[What holds each promise, and the test behind it](how-it-works.md#why-it-is-safe-to-run).

## How it compares

| | What it is for | Together with this |
|---|---|---|
| [AGENTS.md](https://agents.md) | One file with instructions that many agents read | OpenFactory tests whether the scripts, files and settings it names exist, and whether your agents read it |
| [Open Factory Spec](https://github.com/warpdotdev/open-factory-spec), by Warp | Describes a factory as code: its agents, machines, workflows and scoring | It says who does the work. This one gets the project ready for them. Not related to us, in spite of the names |
| Linters and tests | Whether the code is right | Whether the instructions tell an agent how to run them, and don't tell it to skip them |

## Watch your own numbers

You decide what to measure and what is too much. Put the limits in `.openfactory.json`:

```json
{
  "watch": {
    "check-time": { "title": "The check on a change takes", "max": 15, "unit": "min", "why": "agents wait instead of building" }
  }
}
```

Your own job writes what it measured to a file, here `facts.json`:

```json
{ "facts": [{ "id": "check-time", "value": 22, "at": "2026-12-24T09:00:00Z", "note": "8 checks today" }] }
```

`openfactory watch --facts facts.json` compares the two and exits 1 when a number needs a look. A number older than 24 hours counts as not
measured; `hours` changes that. It runs nothing and sends nothing.

**Three numbers need no job of yours.** With `"from"`, a limit is counted from Git: `to-land` (hours from the first commit to landed, typical),
`repairs` (percent of the changes that repaired something) and `taken-back`, each over 7 days. A new setup starts with a limit for the last two. They
are a first guess, so change them to what you expect. `to-land` needs merge commits, because a squashed or direct commit doesn't say when its work
began. From fewer than five changes nobody can judge, and it says so. In a repository with several projects, they count all of it.

## Count work that isn't in Git

A team that writes pages or answers customers keeps a list: `finished.jsonl` in its own folder, like `factory/departments/seo/finished.jsonl`. One
line for each finished piece:

```json
{"what": "Page about meeting notes", "started": "2026-12-01", "done": "2026-12-20"}
```

`done` is needed. `started` gives the time it took, `"repair": true` marks a repair, and `"undone": true` one that was taken back. `openfactory pace`
and the screen count it like changes in Git. A main team that ships no code can keep one in `factory/`, and is then counted from it instead of
Git. A line that can't be read is said, never skipped in silence.

## Keep a big piece of work honest

A file for each feature that takes days says when it was last tried, what changed in the plan and what is held back, and the screen shows what is
off. [How](goals.md)

## Everything from one screen

Type `openfactory`, and these keys do the rest:

| Key | What it does |
|---|---|
| `←` `→` | **Move.** Left goes out to the menu, right goes in. `↑` `↓` choose |
| `a` | **Accounts.** Every sign-in: the plan, how much is used, when it starts again. `n` adds one more, `s` goes to the statistics, Enter opens one to sign in again or take it away |
| `c` | **Chats.** All of them, the newest first |
| `t` | **New chat.** Say what you want, choose the account, with `tab` the model and the folder, press Enter. It goes on when you close the screen |
| `ctrl o`, `ctrl s`, `ctrl x` | **In a chat:** another model, another account, stop the answer. Letters are words there |
| `y`, `ctrl b` | **In a chat with Claude Code:** allow exactly what it asks for, in this chat only. Or let it work by itself, and take that back with the same key |
| `ctrl k` | **Find.** A few letters of any chat, factory, task or account. What waits for you stands first |
| `x` twice | **Take away.** Deletes the chosen chat for good (`ctrl d` twice inside one), or takes the chosen factory off the screen. The project stays |
| `n` on the start page | **New factory.** In any folder. One that is not there yet is made |
| `n` in a factory | **Give work.** Say what should be done, choose the workflow, who builds and who reviews. It runs by itself, also when you close the screen |
| `Enter` on a task | **Follow it.** Each step, who did it, how long it took, what was handed over, where a review sent it back, and which files changed. While Claude Code or Codex works, you see what it reads, runs and changes |
| `t` on a task | **Talk to its agent**, once that has stopped. It goes on in its own session. A question gets an answer and moves nothing, a change goes on along the workflow |
| `d` on a task | **See the change,** line by line |
| `Enter` on a role, on Setup | **Choose which AI works for it.** It is suggested whenever you give work |
| `c` on an open line | **Hand it to a chat.** The words for your agent stand on the page first, and you choose the account |
| `a`, `g`, `s` | **Decide.** Answer a question, send the work on or back, stop it |

In a project without a factory, the Setup page starts with "Set up a factory here". It adds the missing files and shows them. Then `c` has one of your accounts fit them to the project, in a chat on the screen.

**Merging stays with you.** At that step one page shows the way so far, the files, and what the review said is open. `Enter` has your own agent do the step, after you read the words it gets. `b` sends the work back. OpenFactory itself never merges or pushes, and doesn't say that tests pass: what was run stands in the words of the agents.

**About accounts**

- They need no factory. `openfactory accounts` opens this page in any folder, and `openfactory accounts --json` gives the same numbers to a script.
- Each agent signs in by itself, in a folder of its own under `~/.openfactory/accounts/`. OpenFactory never reads a password or a key.
- Claude Code and Codex are asked for their usage every five minutes while the screen is open, which costs nothing of your plan.
- **Statistics** stand under the accounts: tokens in the last seven days, by day and by model, each account next to the others. `openfactory usage` prints them.
  For Claude Code they are counted from the records it keeps on this computer, so work on another computer is not in them. Only the counts are taken, never
  what was said. They stay in `~/.openfactory/counts/`, with the names of those records. Tokens read again from the cache are in the number, as in Codex's own. The first count of a long history takes a minute or two.
- Grok Build and Antigravity CLI say how much of a limit is used, but not the tokens of each day. OpenCode and Gemini CLI don't. Grok Build and Gemini CLI can hold several sign-ins, OpenCode and Antigravity one
  on each computer. All four build and review only as [workers you describe](run.md#your-workers). We follow their docs. OpenCode was tried with a stand-in model, the others not yet.
- An account you add starts without the keys in your shell, because a key would win over its sign-in.
- You choose who does the work. An account with 95% used is not suggested first, and nothing moves to another one by itself. From there on a chat asks before each message, and `1` or `2` moves it to one with more room.
- Check what your plans allow before you use several accounts of one kind.
- To take one away, open it and choose that. Its own agent signs it out first, and the folder stays. The sign-ins you had before OpenFactory can't be taken away here.

## Open a line and hand it on

On the screen, `↑` and `↓` choose a line and `Enter` opens it: what it is, why it matters, and what you can do. `Esc` leads back.

- **An open point of the setup** has "Fix it", **a number past its limit** "Look into it", and **something that waits for you** "Talk it through".
- You see the words first. At their end, press the number beside it, and your own agent opens in the same terminal with exactly those. It works by its usual rules, so it asks
  you what it always asks. When you leave it, you are back on the page.
- Claude Code and Codex start this way when they are on your computer. With another agent, give it the words yourself.

## Your own numbers and agents on the screen

**Live factories find their own way onto the screen.** When Claude Code is open in a Git project on this computer, the project joins the list, with
each agent and its branch. It stands under "Not running now" when no agent is open there, or none has worked for half an hour. Two
factories in one repository both show an agent that is open in it. For this, the screen reads the small
files Claude Code keeps for its open sessions, in `~/.claude/sessions` and in the same place of your other accounts: the folder, the name and the
state, never what was said. Other agents show up when you start them with `openfactory run`, or through a command of yours, below.

Press `x` twice to hide a factory. Its project stays as it is, and deleting its file in `~/.openfactory/hidden/` brings it back.

`openfactory` keeps one small file for each factory in `~/.openfactory/factories/`. Two lines are yours to add:

```json
{
  "name": "notes-app",
  "folder": "/Users/you/notes-app",
  "branch": "origin/main",
  "status": ["node", "/Users/you/notes-status.mjs"]
}
```

- `branch`: where finished work lands, when that isn't the main branch.
- `status`: a command of yours that only reads and prints JSON. The screen runs it once a minute, in that folder. It is never read from the
  project, so a project can't start a program this way.

What it prints, each part optional:

```json
{
  "facts": [{ "id": "check-time", "value": 8, "at": "2026-12-25T12:00:00Z", "trend": [12, 9, 8], "over": "3 days" }],
  "working": [{ "who": "builder", "what": "add search", "since": "2026-12-25T11:48:00Z" }],
  "needs": [{ "who": "lead", "what": "Which name?", "why": "Two are free", "link": "https://example.com/42", "since": "2026-12-25T11:30:00Z" }]
}
```

`why` and `link` stand there when the line is opened. `"closed": true` says that only you can read the question where it was asked, so no agent is
offered. The limits for `facts` are the ones under `watch`, above. A fact with `"enough": false` rests on too few cases: it is shown, and never counts
as fine. Agents under `working` take the place of the ones the screen finds, so nobody is counted twice.
