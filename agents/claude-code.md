# Claude Code

How Claude Code does what [the standard](../STANDARD.md) asks. Checked against https://code.claude.com/docs on 2026-12-24.

| The standard asks for | In Claude Code |
|---|---|
| Instructions | `CLAUDE.md`. It reads `AGENTS.md` by itself only when there is no `CLAUDE.md`, so when both exist, `CLAUDE.md` needs a line with `@AGENTS.md`. |
| Rules for one part of the code | `.claude/rules/<topic>.md` with `paths:` in the frontmatter |
| Repeatable jobs | `.claude/skills/<name>/SKILL.md`, with a `description` that says when to use it |
| Safe actions run, risky ones stop | `permissions.allow`, `ask` and `deny` in `.claude/settings.json`. Auto mode decides the rest, and works only from the person's own `~/.claude/settings.json`: in a project file it is ignored. |
| The team's tools | `.mcp.json`, with `${VARIABLE}` in place of any key. The person signs in with `/mcp`. |
| Roles kept apart | `.claude/agents/<role>.md`. `disallowedTools` takes whole tools away: `Bash(git push*)` there removes all of Bash. Start the lead with `claude --agent lead`. |
| A second agent reviews | `/code-review` before a pull request, on any plan. On Team and Enterprise plans an owner can switch on Code Review for the repo. |
| Upkeep on a schedule | `/schedule`, or https://claude.ai/code/routines. Neither shows in the repo. |
| Work with the laptop closed | A cloud session at https://claude.ai/code, started from a fresh clone |

**Good to know**
- It asks the person before writing in `.claude/` and to a few files like `.mcp.json`, and project settings can't turn that
  off. Nobody there to click? Go on with everything else, and put the file's text under "Waiting on you". *"Yes, and allow Claude to edit files in this project's .claude folder for
  this session"* answers it once.
- Hooks point to scripts with `"$CLAUDE_PROJECT_DIR"/.claude/hooks/...`, so they run from any folder.
- Changing `~/.claude/settings.json` affects every project on that machine. Say so, and do it only on a yes to that.

## What the audit reads

```json
{
  "id": "claude-code",
  "name": "Claude Code",
  "command": "claude",
  "tested": "2.1.358",
  "run": { "builder": ["-p", "{task}", "--permission-mode", "auto", "--strict-mcp-config"], "reviewer": ["-p", "{task}", "--permission-mode", "auto", "--strict-mcp-config", "--disallowedTools", "Edit,Write,NotebookEdit"],
    "events": ["--output-format", "stream-json", "--verbose"],
    "resume": { "builder": ["-p", "{task}", "--resume", "{session}", "--permission-mode", "auto", "--strict-mcp-config"], "reviewer": ["-p", "{task}", "--resume", "{session}", "--permission-mode", "auto", "--strict-mcp-config", "--disallowedTools", "Edit,Write,NotebookEdit"] } },
  "account": { "home": "CLAUDE_CONFIG_DIR", "usual": ".claude", "counts": "projects", "signIn": ["auth", "login"], "signOut": ["auth", "logout"], "keys": ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN"], "state": ["auth", "status", "--json"], "usage": ["-p", "/usage", "--output-format", "json", "--strict-mcp-config", "--no-session-persistence"] },
  "chat": { "model": "--model", "models": ["opus", "sonnet", "haiku", "fable"], "words": true,
    "ask": { "first": ["-p", "--session-id", "{session}"], "next": ["-p", "--resume", "{session}"], "last": ["--output-format", "stream-json", "--verbose", "--include-partial-messages", "--permission-mode", "acceptEdits"], "allow": "--allowedTools", "alone": ["--permission-mode", "auto"] } },
  "docs": "https://code.claude.com/docs/en/",
  "uses": ["(^|/)CLAUDE(\\.local)?\\.md$", "(^|/)\\.claude/(settings(\\.local)?\\.json|(rules|skills|agents|commands|hooks)/)"],
  "instructions": ["CLAUDE.md", ".claude/CLAUDE.md"],
  "sharesAgentsMd": "import",
  "rules": "(^|/)\\.claude/rules/.+\\.md$",
  "skills": "(^|/)\\.claude/skills/[^/]+/SKILL\\.md$",
  "commands": "(^|/)\\.claude/commands/.+\\.md$",
  "subagents": "(^|/)\\.claude/agents/.+\\.md$",
  "skillFields": ["name", "description", "when_to_use", "argument-hint", "arguments", "disable-model-invocation", "user-invocable", "allowed-tools", "disallowed-tools", "model", "effort", "context", "agent", "background", "hooks", "paths", "shell", "metadata", "license", "compatibility"],
  "subagentFields": ["name", "description", "tools", "disallowedTools", "model", "permissionMode", "maxTurns", "autoCompactWindow", "skills", "mcpServers", "hooks", "memory", "background", "omitClaudeMd", "effort", "isolation", "color", "initialPrompt", "experimental"],
  "roleFile": { "path": ".claude/agents/{role}.md", "blocks": ["Edit", "Write", "NotebookEdit"] },
  "readOnlyWhen": { "permissionMode": "plan" },
  "subagentRequires": ["name", "description"],
  "wholeToolOnly": "disallowedTools",
  "editTools": ["Edit", "Write"],
  "maxDescription": 1536,
  "settings": "(^|/)\\.claude/settings(\\.local)?\\.json$",
  "personalSettings": "\\.local\\.json$",
  "ignoredSettings": [{ "path": "permissions.defaultMode", "values": ["auto", "bypassPermissions"], "worksFrom": "~/.claude/settings.json" }],
  "allowList": "permissions.allow",
  "keeps": [{ "file": "(^|/)\\.claude/settings\\.json$", "key": "permissions" }],
  "allowsAll": "^Bash(\\(\\*?\\))?$",
  "stops": [{ "file": "(^|/)\\.claude/settings\\.json$", "text": "\"(deny|ask)\"\\s*:\\s*\\[\\s*\"|\"PreToolUse\"" }],
  "hooks": "(^|/)\\.claude/settings(\\.local)?\\.json$",
  "hookEvents": ["SessionStart", "Setup", "InstructionsLoaded", "UserPromptSubmit", "UserPromptExpansion", "PreSkillShellCommand", "MessageDisplay", "PreToolUse", "PermissionRequest", "PostToolUse", "PostToolUseFailure", "PostToolBatch", "PermissionDenied", "Notification", "SubagentStart", "SubagentStop", "TaskCreated", "TaskCompleted", "Stop", "StopFailure", "Interrupt", "TeammateIdle", "ConfigChange", "CwdChanged", "DirectoryAdded", "FileChanged", "WorktreeCreate", "WorktreeRemove", "PreCompact", "PostCompact", "PreModelSwitch", "PostModelSwitch", "SessionEnd", "Elicitation", "ElicitationResult"],
  "tools": [{ "file": "(^|/)\\.mcp\\.json$", "key": "mcpServers" }],
  "ci": "claude-code-action|\\bclaude\\s+(-p|--print)\\b|@anthropic-ai/claude-code",
  "review": "(?<![\\w./-])/(code-)?review(?![\\w/-])",
  "reviewRules": ["REVIEW.md"]
}
```
