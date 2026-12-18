# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin that applies the [`claude-mute`](./skill/SKILL.md) concise-output formatting guidelines across all models (including Claude/Anthropic models) without mutating user prompts:

1. **Context hook** — appends a concise formatting directive to the system prompt on *every* agent-loop model call (survives compaction and model switching) and automatically adapts phrasing for Anthropic/Claude models via `event.model`.
2. **Prompt hook** — listens for inline `stop mute` without injecting system directives into user messages.
3. **Helper tools** — registers `claude_mute_audit`, `claude_mute_remind`, and `claude_mute_enforce` backed by live plugin state.
4. **Skill & slash commands** — registers the `claude-mute-guard` skill (refreshed on toggle) and `/mute`, `/anthropic`, `/unmute` commands.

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
        "mode": "mute",
        "strict": true
      }
    }
  ]
}
```

- `mode` — `"lite"`, `"mute"`, `"ultra"`, `"code"`, or `"anthropic"` (default `"mute"`).
- `strict` — when `true`, applies consistent per-reply adherence phrasing on non-Anthropic models (default `true`).

## Usage

See [USAGE.md](./USAGE.md) for mode reference, architecture, and user controls (`/unmute`, `/mute ...`).

## License

MIT
