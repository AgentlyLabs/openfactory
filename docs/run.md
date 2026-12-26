# Give a task to any agent

`run` hands one task to one agent of yours, apart from your own work, and keeps what the next one needs to go on.

```bash
npx --yes github:AgentlyLabs/openfactory run "Refuse an empty file, with a test"
npx --yes github:AgentlyLabs/openfactory run --on <id> --as reviewer --with codex
```

| Step | What happens |
|---|---|
| **Build** | The agent works in a Git worktree of its own, on the branch `openfactory-<id>`. OpenFactory doesn't touch your folder |
| **Hand over** | Its last message is kept as the handover: what is done, what it ran, what is open |
| **Go on** | It stopped halfway? `--on <id> --with <worker>` gives another one the same folder and the handover |
| **Review** | `--as reviewer` starts a fresh session that reads the change. If a file that Git doesn't ignore changed meanwhile, the review doesn't count. "Not ready" ends with exit code 1 |

OpenFactory itself never pushes or merges, and tells the agent not to. When the agent couldn't commit, the last line says where the work is.

## Follow a whole workflow

```bash
openfactory run "Let people export their notes" --workflow feature --with claude --review-with codex
```

It takes a page of `factory/workflows/` and goes from step to step. Each step gets a fresh agent, which reads its role and that page, does its one
step, and ends by saying where the work goes next: on, or back when a review found something.

- **It starts at the first step of a role that edits or reviews.** Agreeing on what you want is done before: that is your task, in quotes.
- **It stops where someone else comes in,** like merging and going live, which are the lead's in the software factory. You or the agent that called
  it do that step, and `--on <id> --next <step>` goes on after it. `--next end` closes the task. Add `--answer "..."` to say what
  the next one should know, like why it failed when it was live.
- **A question stops it too.** `--on <id> --answer "..."` replies. The one who asked goes on, and everyone after sees what you decided.
- **A step that uses something you decide about first,** an extension with `asks: yes`, waits for `--next <step>`, whoever does it. Any other `Asks`
  line is told to the agent, which then asks where it applies.
- **It follows the pages as they were last committed,** because the agents work in a copy that holds only that.
- **No step is done more than three times in a row** without a word from you. After that, someone has to look at the plan.
- The way is the one the page had when the task began. An agent that rewrites the page doesn't change it.
- A step with several roles is yours to start: the page doesn't say whether each of them does it, or any one.

## Talk to the agent of a step

```bash
openfactory run --on <id> --say "Why not a new table?"
```

The agent that did the newest step goes on in its own session, in the same folder, with the same permissions. `--to <n>` picks an earlier step: the newest one of each role can be asked.

- **A question gets an answer,** and the task stays where it stands.
- **A change moves on from that step,** like after any other. Where your workflow has a review next, it is reviewed again, and whoever goes on knows what you said.
- **Nothing reaches an agent while it works.** Wait until it ended, or stop it.
- It works with Claude Code and Codex, started the way we start them. A worker with its own `run` line keeps no session we know of.

## Choose an AI for each role

On the screen, on the Setup page of a factory, open a role and choose. From then on it is suggested when you give work, and `run` uses it for the steps of
that role. `--with` and `--review-with` still win. A task that has begun stays with who works on it.

The choice is yours alone, in `~/.openfactory/roles/`. The project doesn't hold it, so a teammate chooses their own.

Everything on this page also works from the screen: `openfactory`, then `n`. [Which keys](good-to-know.md#everything-from-one-screen)

## Your workers

Without a list, `run` takes the agents it finds here that we tried it with: Claude Code and Codex. A second sign-in is added on the screen (`a`, then `n`).
To add others, make `~/.openfactory/workers.json`:

```json
{
  "workers": [
    { "name": "claude", "agent": "claude-code" },
    { "name": "claude-work", "agent": "claude-code", "env": { "CLAUDE_CONFIG_DIR": "/home/me/.claude-work" } },
    { "name": "codex", "agent": "codex", "minutes": 30 },
    { "name": "mine", "command": "my-agent", "run": { "builder": ["--print", "{task}"], "reviewer": ["--print", "--read-only", "{task}"] } }
  ]
}
```

- **Any command line agent fits** if it takes the task as an argument, ends by itself and prints its last message. `{task}` is where the words go.
- **You sign in with each tool yourself.** The list refuses keys it recognises, and `run` never reads or keeps a sign-in.
- **You or your lead choose who goes on.** `run` doesn't move to another account by itself. Check what your plans allow before you use several.

## Before you use it

- **Only in a project you trust.** The agent runs the project's checks, which is its code, and Claude Code also runs the hooks in its settings.
- **What the agent may do is up to its own permissions.** Claude Code starts in auto mode and Codex in its sandbox, both without the MCP tools you
  connected for yourself. Not pushing and staying in its folder are told to it, and not enforced by us. Your own `run` line changes how it starts.
- The list is in your home folder, so a project can't add a worker.
- The logs hold what the agent printed, readable only by you. Keys we recognise are taken out of the handover, not out of the logs.
- On Windows it is untested.
- A worker stops after 60 minutes, or after its `minutes`. So does what it started, unless that cut itself loose.
- Everything about a task is in `~/.openfactory/runs/<id>/`: the task, each handover, each log, what Claude Code and Codex reported while they worked, and the worktree. The branch, and Git's copies of
  the files, are in your project's `.git`. Nothing cleans up for you: `git worktree remove` takes the worktree away when you are done.
- Codex in its sandbox can't commit in a worktree (seen on 2026-12-25), so its work waits there for you or the next worker to commit.
- Codex as the reader can't write a file at all, so tests that need a temporary folder fail there (seen on 2026-12-26). It says so in its review. The
  step before, done by whoever builds, is where the check ran.
