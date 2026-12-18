# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin that enforces the [`claude-mute`](./skill/SKILL.md) skill on the active model. It combines four enforcement layers so a model cannot silently ignore the skill:

1. **Prompt hook** — injects the skill markdown and a directive to follow it into every incoming user prompt before admission.
2. **Context hook** — appends an enforcement block to the system prompt on *every* agent-loop model call, so the rule survives context compaction and model switching.
3. **Enforcement tools** — registers `claude_mute_audit`, `claude_mute_remind`, and `claude_mute_enforce` to self-audit and re-pin compliance.
4. **Guard skill** — registers `claude-mute-guard` (`autoinvoke: true`) that scans the session for violations and re-pins the rule.

## Install

```sh
# global
opencode plugin add opencode-claude-mute

# or project-local
# in opencode.jsonc:
{
  "plugins": ["opencode-claude-mute"]
}
```

## Options

Configure via the object form in `opencode.jsonc`:

```jsonc
{
  "plugins": [
    {
      "package": "opencode-claude-mute",
      "options": {
        "mode": "ultra",
        "strict": true
      }
    }
  ]
}
```

- `mode` — `"lite"`, `"mute"`, `"ultra"`, `"code"`, or `"anthropic"` (default `"mute"`).
- `strict` — when `true`, prepends a hard, non-negotiable directive block (default `true`).

## Usage

See [USAGE.md](./USAGE.md) for mode reference, enforcement layers, and user overrides (`/unmute`, `/mute ...`).

## License

MIT
