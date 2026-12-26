# Codex

How Codex does what [the standard](../STANDARD.md) asks. Checked against https://learn.chatgpt.com/docs on 2026-12-24.

| The standard asks for | In Codex |
|---|---|
| Instructions | `AGENTS.md`, from the top folder down to the one it works in. It stops adding files at 32 KiB in total, without telling anyone. |
| Rules for one part of the code | An `AGENTS.md` in that folder |
| Repeatable jobs | `.agents/skills/<name>/SKILL.md`, with `name` and `description`. The command line shows the model only the name, so the name must say the job. |
| Safe actions run, risky ones stop | A sandbox and an approval policy, in `.codex/config.toml`. Rules for single commands go in `.codex/rules/*.rules`, as `allow`, `prompt` or `forbidden`. |
| The team's tools | `[mcp_servers.<name>]` in `.codex/config.toml` |
| Roles kept apart | `factory/roles/` through `AGENTS.md`, or `.codex/agents/<role>.toml` with `name`, `description` and `developer_instructions`. Such a file can't narrow the sandbox: "edits nothing" is a rule there, not a block. |
| A second agent reviews | `@codex review` on a pull request, or automatic reviews from https://chatgpt.com/settings/code-review. It follows a `## Code Review Rules` section in `AGENTS.md`. |
| Upkeep on a schedule | Scheduled tasks in ChatGPT on the web or the desktop app. The command line can't make them. They don't show in the repo. |
| Work with the laptop closed | Codex in the cloud, from a connected GitHub repo |

**Good to know**
- `.codex/` in a project counts only after the person has marked the project as trusted, and each new or changed hook needs
  their review before it runs.
- Its sandbox can refuse `git init` (seen on 2026-12-24). Then the person runs that one command, and everything else goes on.
- Its sandbox lets no program open a port while network access is off, which is the default (seen on 2026-12-24: `listen EPERM`). A check that
  starts a server fails there, and that says nothing about the project. Put it under "Waiting on you": they can let that one command run outside the sandbox.
  Never make the check skip that part, and never switch network access on without their yes.

## What the audit reads

```json
{
  "id": "codex",
  "name": "Codex",
  "command": "codex",
  "tested": "0.178.0-alpha.5",
  "run": { "builder": ["exec", "--ignore-user-config", "--sandbox", "workspace-write", "{task}"], "reviewer": ["exec", "--ignore-user-config", "--sandbox", "read-only", "{task}"],
    "events": ["--json"],
    "resume": { "builder": ["exec", "--ignore-user-config", "--sandbox", "workspace-write", "resume", "{session}", "{task}"], "reviewer": ["exec", "--ignore-user-config", "--sandbox", "read-only", "resume", "{session}", "{task}"] } },
  "account": { "home": "CODEX_HOME", "usual": ".codex", "signIn": ["login"], "signOut": ["logout"], "keys": ["CODEX_API_KEY", "CODEX_ACCESS_TOKEN"], "state": ["login", "status"], "log": "sessions", "server": ["app-server"] },
  "chat": { "model": "--model", "models": [], "list": ["debug", "models"], "words": true,
    "ask": { "first": ["exec", "--sandbox", "workspace-write", "--skip-git-repo-check"], "next": ["exec", "--sandbox", "workspace-write", "resume", "{session}", "--skip-git-repo-check"], "last": ["--json", "-"] } },
  "places": ["/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex"],
  "docs": "https://learn.chatgpt.com/docs/",
  "uses": ["(^|/)\\.codex/(config\\.toml|hooks\\.json|rules/|agents/|hooks/)", "(^|/)AGENTS\\.override\\.md$"],
  "instructions": ["AGENTS.md"],
  "sharesAgentsMd": "native",
  "maxInstructionBytes": 32768,
  "skills": "(^|/)\\.agents/skills/[^/]+/SKILL\\.md$",
  "stops": [
    { "file": "(^|/)\\.codex/rules/.+\\.rules$", "text": "decision\\s*=\\s*\"(prompt|forbidden)\"" },
    { "file": "(^|/)\\.codex/config\\.toml$", "text": "^\\s*(approval_policy|sandbox_mode|default_permissions)\\s*=(?!\\s*[\"']\\s*(danger|never))" },
    { "file": "(^|/)\\.codex/hooks\\.json$", "text": "\"PreToolUse\"" }
  ],
  "keeps": [{ "file": "(^|/)\\.codex/rules/.+\\.rules$" }],
  "hooks": "(^|/)\\.codex/hooks\\.json$",
  "hookEvents": ["SessionStart", "SessionEnd", "UserPromptSubmit", "PreToolUse", "PermissionRequest", "PostToolUse", "PreCompact", "PostCompact", "PreModelRequest", "PostModelRequest", "SubagentStart", "SubagentStop", "Stop"],
  "tools": [{ "file": "(^|/)\\.codex/config\\.toml$", "key": "mcp_servers" }],
  "ci": "openai/codex-action|\\bcodex\\s+exec\\b|@openai/codex",
  "review": "@codex review|^#+ Code Review Rules"
}
```
