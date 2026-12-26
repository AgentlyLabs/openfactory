# How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/how-it-works-dark.webp">
  <img src="../assets/how-it-works-light.webp" width="100%" alt="The audit lists the files of your project with git, reads them as text, judges nine rows and reports. It never runs your code, never uses the network and never writes.">
</picture>

OpenFactory has two parts, and it matters which one does what:

| | The audit | The setup |
|---|---|---|
| **Who does it** | A small program, `openfactory` | Your own coding agent, following [the steps](../steps/setup.md) |
| **What it can know** | What stands in files: a command exists, a setting is ignored, a rule is gone | Whether it is any good: it runs the app, breaks a rule, asks you |
| **May it change things** | Never | Told to, only after your yes, and only the files it named |
| **Same input, same result** | Yes, on the same day and git state | No, it is an agent |

Keeping them apart is the main decision here. Facts come from a program that can be tested. Judgment comes from an agent that has to show what it saw.

## The audit

1. **List.** `git ls-files` gives the files, so ignored and generated ones are left out. A link that leads out of the project is never followed, and is named when it is a setup file.
2. **Read.** Files are read as text, up to 2 MB each. Known forms of keys are hidden before anything is printed.
3. **Judge.** Nine rows turn what was read into findings. Each has a level, a stable `id` and the file and line where there is one.
4. **Report.** Text for people and agents, JSON for programs, an exit code for CI.

### What each agent reads is data

Agents differ: one reads `CLAUDE.md`, another `AGENTS.md`; one ignores a setting that another needs. All of that lives in
[one file per agent](../agents/) with a JSON block that the audit loads. **A new agent is a new file, and hardly ever new code.** So the rows stay the same for every
agent, and nobody has to read the program to correct a fact.

### What a verdict means

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/verdicts-dark.webp">
  <img src="../assets/verdicts-light.webp" width="100%" alt="How a row gets its verdict: broken things fail and no answer hides them; proved things pass; answered things pass or skip on the team's word; the rest fails or asks.">
</picture>

Some of a good setup doesn't live in the repo, such as a schedule in someone's account. The audit could ignore that or believe everything. Instead it asks,
writes down what was said and when, and **counts it apart**: "8 of 9 rows pass, 3 of them on the team's word". After 180 days the answer no longer counts.

### Why false alarms come first

One untrue warning costs more trust than ten true ones earn. So the audit calls something **broken** only when it read the broken thing, and only warns when it isn't sure. Something it can't find
counts as **missing** and fails the row, also when it is there in unusual words or in another language than English: use the headings it looks for, or answer the row. Each false alarm we find becomes a
test with the smallest project that shows it. When a reader is wrong a second time, we change how it reads and add no exception.

## The setup

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/setup-dark.webp">
  <img src="../assets/setup-light.webp" width="100%" alt="You paste one message. Your agent audits, builds the setup, breaks each rule in a copy to see the check fail, audits again and reports. Then you say what to build.">
</picture>

**The step that matters most is the breaking.** A check that always passes looks exactly like a check that works. So the agent copies the project, changes one line of the
*program* so that it gets a rule wrong, and looks whether the check goes red. If it stays green, no test holds that rule.

These are instructions to an agent, and agents don't always follow them. [What we measured](measurements.md) says where they didn't.

## Why it is safe to run

You run this because of a link, on a project you care about. What holds each promise:

| Promise | How | Test |
|---|---|---|
| Runs none of your code | Apart from `run`, an agent, a chat or a sign-in you start from the screen, the agents that say how much of your plan is used, and a status command you wrote down in your home folder for `open`, it starts one program, `git` (and for `open` also `ps`, to see which agents are alive, and `git` and `npm` to look for a newer version, from outside every project), found outside your project, with the hooks, helper programs and remotes from your git settings switched off | `nothing is fetched, and no program of the project is started` |
| Sends nothing | There is no network code in the source. The screen asks `git` and `npm` for the public list of versions, and says nothing about you; `OPENFACTORY_NO_UPDATE_CHECK=1` turns that off | `the package runs nothing on install and depends on nothing` |
| The audit writes nothing | Only `new` and `setup` make files in a project. `run` and `open` keep their notes in your home folder, and `run` its work in a worktree there. No code renames anything, and only a chat or the note of a hidden project is ever deleted, when a person asks | `the package runs nothing on install and depends on nothing` |
| A setup changes no file of yours | It opens each file as a new one, which fails when one is there, and follows no link out of the project | `the building blocks never replace a file or leave the project` |
| Stays in the folder | Every path is resolved before it is read | `nothing outside the project is read, and nothing endless` |
| Shows no keys it recognises | Values are hidden in every output, JSON too | `a key is never printed, wherever it stands` |
| Can't trick your terminal | Control codes are taken out | `no terminal codes reach the screen` |
| Brings nothing along | No dependencies, no install scripts | `the package runs nothing on install and depends on nothing` |

In a terminal, an audit that fails offers to open your coding agent, and so do `new`, `setup` and `fix`. That happens only when you pick one.
[`run`](run.md) starts the agent you name, and says what it may do. The screen starts one only when you open a line and press its number: your
own agent, in this terminal, with the words you see there and by its usual rules.

One thing is outside its reach: `npx` itself follows a project's `.npmrc`. In a project you don't trust, run it from another folder and add the path.

## The source

Under 5,300 lines of plain JavaScript, with no build step.

| File | Holds |
|---|---|
| [`src/cli.mjs`](../src/cli.mjs) | The commands and exit codes |
| [`src/audit.mjs`](../src/audit.mjs) | The rows: what counts as evidence and as a finding |
| [`src/read.mjs`](../src/read.mjs) | Files and git, and everything that keeps reading safe |
| [`src/ci.mjs`](../src/ci.mjs) | What a CI job really runs |
| [`src/keys.mjs`](../src/keys.mjs) | Finding and hiding keys |
| [`src/report.mjs`](../src/report.mjs) | The report as text, and before against after |
| [`src/history.mjs`](../src/history.mjs) | Counts from the Git history, for `report` |
| [`src/page.mjs`](../src/page.mjs) | The report as one HTML page |
| [`src/factories.mjs`](../src/factories.mjs) | The list of your factories, and how each one is doing |
| [`src/flow.mjs`](../src/flow.mjs) | Takes a task along the steps of a workflow, until a person is needed |
| [`src/events.mjs`](../src/events.mjs) | What an agent reports while it works, in one form for all of them |
| [`src/roles.mjs`](../src/roles.mjs) | Which AI you chose for each role |
| [`src/pace.mjs`](../src/pace.mjs) | What was shipped and how fast, this week against the one before, and the verdict on a factory |
| [`src/goals.mjs`](../src/goals.mjs) | Big pieces of work, and what is off in each |
| [`src/open.mjs`](../src/open.mjs) | The keys and the loop of `open` |
| [`src/screen.mjs`](../src/screen.mjs) | Its screens |
| [`src/tasks.mjs`](../src/tasks.mjs) | A task as the screen shows it: where it stands, its way so far, and what you can do |
| [`src/find.mjs`](../src/find.mjs) | `ctrl k`: everything on the screen by its name |
| [`src/form.mjs`](../src/form.mjs) | What you fill in on the screen, and the command it becomes |
| [`src/chats.mjs`](../src/chats.mjs) | Chats inside the screen: what you say, and what the agent reports back |
| [`src/talk.mjs`](../src/talk.mjs) | How a chat looks |
| [`src/accounts.mjs`](../src/accounts.mjs) | Your accounts: what each has left, and one more sign-in |
| [`src/usage.mjs`](../src/usage.mjs) | What each account used, by day and by model |
| [`src/update.mjs`](../src/update.mjs) | Says when a newer version is out, and installs it when you ask |
| [`src/lines.mjs`](../src/lines.mjs) | The lines of a page that open: why each matters, and the words an agent gets |
| [`src/draw.mjs`](../src/draw.mjs) | Colours, panels, charts and small pictures for a terminal |
| [`src/agents.mjs`](../src/agents.mjs) | Loads `agents/*.md` |
| [`factories/software/`](../factories/software/factory.json) | The pillars set up for software: its roles, workflows, their texts and the nine rows, held to [STANDARD.md](../STANDARD.md) by a test. The default |
| [`src/factory.mjs`](../src/factory.mjs) | Reads a factory, yours or the default, and finds what contradicts itself in it |
| [`src/standard.mjs`](../src/standard.mjs) | Loads the default factory |

The exact rules are in [the specification](../SPEC.md).
