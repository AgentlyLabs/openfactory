# Changelog

## 1.16.0

- **New: watch an agent work.** An open task shows what Claude Code or Codex reads, runs and changes, while it does it.
- **New: talk to the agent of a task** (`t`, or `run --on <id> --say "..."`), once it has stopped. It goes on in its own session. A question gets an answer and
  moves nothing. A change goes on along the workflow, so it is reviewed again. Nothing can reach an agent while it works, and the screen says so.
- **New: one page for your decision.** The way so far with who did each step, what happened, the files, and what the review said is open. `Enter` has your own agent
  do the step, `b` sends the work back, `d` shows the change line by line. OpenFactory still never merges.
- **New: choose which AI works for each role,** on the Setup page. It is suggested when you give work, and `run` uses it. `--with` and `--review-with` still win.
- When an agent stops because of its plan or an error, the task says the reason it gave.

## 1.15.0

- **New: the screen says when a newer version is out.** `u` installs it and opens the new one in its place. `openfactory update` does the same from the terminal.
  It reads the public list of versions through `git` and `npm`, and says nothing about you. `OPENFACTORY_NO_UPDATE_CHECK=1` turns the look off.

## 1.14.0

- **New: set up a factory in any folder, from the screen** (`n`). A folder that is not there yet becomes a new project. Then one of your accounts fits it to the
  project in a chat, right there.
- **New: hand any open point to a chat** (`c` on an open line): a rule that doesn't hold, a number past its limit, a question for you. You see the words first.
- **New: statistics for your accounts.** Tokens by day and by model, every account side by side, this week against the one before. On the accounts page, or as
  `openfactory usage`. Claude Code's come from its own records on this computer, only the counts are taken. Codex says its own.
- **Codex says its limits live now**, every five minutes, also before its first piece of work. That uses nothing of your plan.
- **New: `ctrl k` finds everything** by a few letters: chats, factories, tasks, accounts, and what waits for you.
- **New: allow what an agent asks for, in the chat.** When Claude Code wants to run something it may not, the chat shows exactly what. `y` allows that and nothing
  wider, in that chat only. `ctrl b` lets it work by itself, as it does when you give it work. Before, it could only stop there.
- **When a plan is almost used up, the chat asks** and offers the two accounts with the most room. One key moves the chat, with everything said so far. Nothing
  moves by itself.
- The Setup page shows the six building blocks with what is in them, and the team.
- An open task shows which files it changed. A new chat can start in another folder.

## 1.13.0

- **New: chats stay inside the screen** (`t`). Talk to Claude Code, Codex, Grok Build, OpenCode or Antigravity CLI, see what each one did and changed, and go on
  later. Change the model (`ctrl o` or `/model`) or the account (`ctrl s`) between two messages. Another account gets a copy of what was said.
- **New: an accounts page that tracks.** How much of each limit is used, when it starts again and how it went over time. Sign in again, or take an account away.
- **New look, with a menu at the side.** The arrows lead everywhere: left goes out, right goes in. Text fields have a real cursor.
- Delete a chat, or take a factory off the screen, with `x` twice. The project and its files stay, and `p` brings a factory back.
- New guide for Antigravity CLI. Grok Build and Antigravity follow their own docs, we have not signed in with them ourselves.
- `Esc` answers at once. It took half a second.

## 1.12.0

- **New: the whole way runs inside the screen.** Set up a factory, give work (`n`), follow each step, answer questions, send work on or back, stop it. Tasks are
  read every two seconds, and go on when the screen is closed. [Which keys](docs/good-to-know.md#everything-from-one-screen)
- **New: your accounts in one place** (`c`), as many as you like of each kind. For Claude Code and Codex: the plan, how much is left, when it starts again, and
  which one does the work. It needs no factory: `openfactory accounts`. Grok Build and Gemini CLI sign in and chat, OpenCode chats. Each agent signs in by itself; no password or key is ever read.
- **New: open a chat** (`t`) with the account and the model you choose.
- `setup --json` and `new --json` now set up, and say which files are new and how many rows hold. `--json` alone still only checks.
- Codex is found inside the ChatGPT app for Mac too.

## 1.11.0

- **New: every line on the screen opens.** Choose it with the arrows, press Enter, and it says what it is, why it matters and what to do. An open point of
  the setup, a number past its limit or a question for you can go to your own agent with one key, and you see the words first.
  [How](docs/good-to-know.md#open-a-line-and-hand-it-on)
- **New look inside.** Large numbers, this week against the one before, a mark where each limit is, and a count on each tab that wants a look.
- The arrows up and down now choose a line. `Esc` leads back, and to all factories.
- Fixed: in terminals with 256 colours the dark ground turned blue.

## 1.10.1

- The screen is calmer. The opening is the builder at the belt again, and inside there are only the facts: no characters, no boxes, and nothing said
  twice. What could not be read stands first on its page.

## 1.10.0

- **New: `openfactory run "..." --workflow feature` follows a whole workflow,** with a fresh agent for each step, back to building when a review finds
  something, until a person is needed. It never merges or goes live by itself. [How](docs/run.md#follow-a-whole-workflow)
- **A new software factory knows what it builds on, and starts with numbers.** Pages for the check, for where it runs and for the design rules, used
  by the workflows. Two first limits are counted from Git, with no job to write. [How](docs/good-to-know.md#watch-your-own-numbers)
- **The software factory goes all the way to live.** A feature and a bug end when they were seen working where people use them. New pages: stop harm
  now, and change something large in waves. A feature that takes days has rules of its own: a real try on the first day, one owner, no early dates.
- **New: work that isn't in Git counts too.** A team keeps a list of what it finished, and `pace` and the screen read it.
  [How](docs/good-to-know.md#count-work-that-isnt-in-git)
- `openfactory add seo` puts an SEO department next to your team: four roles, two workflows, and a standard of its own. New, and not yet
  tried on real pages.
- **New: extensions.** A page in `factory/extensions/` for each service, rule or check your work builds on, with the names of the secrets it needs
  and whether a person decides first. Roles say what they reach, steps say what they use, and the check holds them to it, whatever the work is.
  [How](docs/factory.md#an-extension)
- Fixed: a factory with Windows line endings was broken on every page, and a comment inside a list hid what came after it.
- **New: the crew.** Five small workers open the factory with you and stand on every page. What they do and say follows from what is true there: they
  worry when a number is past its limit, and sleep when nobody works.
- **New: departments.** `factory/departments/<name>/` holds another team with its own roles, workflows and standard, and may use what the main one has.
  [How](docs/factory.md#departments)
- **New: a factory can bring its own standard.** `"standard"` in `factory.json` picks from the nine rows and adds others, so a team that ships no code
  is held to what matters there. Without it nothing changes. [How](docs/factory.md#a-standard-of-its-own)
- **New: live factories find their own way onto the screen.** A project where Claude Code is open joins the list, from every account and every
  worktree. Running ones come first, the others stand under "Not running now". Press `x` twice to hide one.
- **New: a number can say it rests on too few cases,** with `"enough": false`. It is shown, and never counts as fine.
- **New: goals for big pieces of work.** A file in the folder you name as `goals` keeps what is live today, every real try, every change to the plan, every hold and
  every date. `openfactory goals` and the screen say what is off: a day without a real try, a hold past its end, a date given too early.
- The claim is the open standard for AI factories. The software factory is the first one.

## 1.9.0

- **New: a screen for all your factories.** `openfactory` in a terminal opens it: what shipped, how fast, who is at work and what waits for you, with
  the reasons when a factory needs a look. Enter adds the project you are in. An agent, which has no terminal, still gets the check.
- **New: `pace`** says what landed, how long it took and how much was repair, 7 days against the 7 before. From Git alone.
- To see what works in one project from a terminal, name the folder: `openfactory .`

## 1.8.0

- **New: your own team.** A setup now makes `factory/`: one page for each role, and one for each kind of work with its steps, who does each, when it
  goes where and where a person decides. Change them, add to them or take them out. [How](docs/factory.md).
- **The check reads it.** It finds steps that lead nowhere, roles that don't exist, an agent's own file that says something else, and any way
  through a workflow on which nobody else reads the change.
- **`setup` adds what a new role needs.** Run it again after adding one. It still changes no file that is there.
- `factory/` takes the place of `docs/roles.md` and `docs/workflows/` in new setups. A project that has those keeps them, and they still count.

## 1.7.0

- **New: rules of your own.** Under `expects` in `.openfactory.json`, a team adds what it expects on top of the standard. Each becomes a row of
  the check, marked as the team's own. [How](STANDARD.md#expecting-more-than-the-standard).
- **A factory is now a configuration.** The roles, the workflows and the nine rows for software live in
  [`factories/software/`](factories/software/factory.json) instead of in the code. A setup makes the same files as before.
- **Fixed in `run`:** a review could count although the reviewer had changed a file, when that happened in the same second Git last looked.
- **Fixed:** a very long text in the settings could make the audit hang, and comparing with an earlier result no longer calls a removed rule a fix.

## 1.6.0

- **New: `run` gives a task to an agent.** It works in a worktree of its own and leaves a handover. Another agent goes on where it stopped, or
  reviews the change in a fresh session. Works with Claude Code and Codex as they are, and with any command line agent you list.
  [How, and what to know first](docs/run.md).

## 1.5.0

- **A project with instructions of its own gets the three roles too,** unless it has agent files already. Its own rules win: where a person
  merges, a person keeps merging.
- **New in the audit:** it says when a reviewer in Claude Code has the tools to edit what it reviews. Worth a look; it fails nothing.

## 1.4.0

- **Three roles in every new setup:** lead, builder and reviewer. `docs/roles.md` says what each does and never does, for every agent. In Claude
  Code, files in `.claude/agents/` also take the editing tools from the lead and the reviewer. Both keep a shell, so there "edits nothing" is a
  rule, as all of it is in Codex. A project with instructions of its own keeps its files and gets none of these.
- **New check:** in Claude Code, `disallowedTools: Bash(git push*)` takes away the whole shell, not that one command. The audit now says so.

## 1.3.0

- **New: `openfactory watch`** compares your own numbers with your own limits, such as how long a check may take. Your job writes the numbers
  to a file, the limits stand in `.openfactory.json`, and it exits 1 when one needs a look. A number nobody measured, or an old one, never
  counts as fine. It runs nothing and sends nothing. [How to use it](docs/good-to-know.md#watch-your-own-numbers).

## 1.2.3

- A shorter README, which says first that this works with any model and any coding agent. The details moved to
  [Good to know](docs/good-to-know.md).
- A project started from an empty folder without a network also writes down what needs protecting.

## 1.2.2

- The way of working fits any kind of software: a project names what it protects under "Security", and changes to that get two reviewers. The
  list of areas that stood there before fitted some products and not others.
- The workflow pages say who merges, as `AGENTS.md` does.

## 1.2.1

- **`setup` and `new` put the building blocks in place themselves,** before the agent does anything: `AGENTS.md`, the file that points Claude
  Code to it, `.gitignore` and a CI job that runs the tests. Until now the agent wrote all of them, so one that stopped halfway left nothing.
- Four workflows come with it, one page each: build a feature, fix a bug, review a change, upkeep. They are yours to change and add to.
- They only make new files. `setup --plan` shows them and writes none.
- The way of working they bring: one agent leads, one task has one session, parts of a feature join at once, a second agent reviews, and **the
  agent merges by itself** once the check is green and the review has nothing open. People decide the risky things.

## 1.1.1

- Every command runs straight from this repository: `npx github:AgentlyLabs/openfactory`. It needs Git and Node, and no npm package.

## 1.1.0

- An answer with both a `yes` and a `skip` is now called broken. Before, it counted as a skip and showed the text of the yes.
- **The setup asks nothing.** One message sets the project up, from an empty folder too. What you want to build is a talk for afterwards: the agent
  that leads asks then. Add "show me the plan first" to see it before anything is written.
- **A command for what you need:** `new`, `setup` and `fix` hand the work to your agent. The plain audit and `check` stay as they were.
- **`report`** shows the score, what to do next and the work from your Git history, in the terminal or as one page (`--html`).
- A new description of what OpenFactory is for, and new pictures.
- The repo says [where it is going](ROADMAP.md), [how the standard changes](MAINTAINING.md) and how to [report a security problem](SECURITY.md).
- The repo has a [specification](SPEC.md), schemas, an example for each row and the measurements on their own page.

## 1.0.1

The sentence to paste names the npm package. An agent that could not open the GitHub page had searched for the name and found another
project.

## 1.0.0

First release: the standard with nine rows, the audit, the steps for all three starting points, and the check for CI.
