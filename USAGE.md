# Usage

`opencode-claude-mute` applies the [claude-mute](./skill/SKILL.md) concise-output formatting preferences on the active model. It runs automatically once loaded — no commands required.

## Install

Local path (works today):
```jsonc
// ~/.config/opencode/opencode.json
{
  "plugins": [
    {
      "package": "/path/to/claude-mute",
      "options": { "mode": "mute", "strict": true }
    }
  ]
}
```

npm (after `npm publish`):
```sh
opencode plugin add opencode-claude-mute
```

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `mode` | `"lite"` `"mute"` `"ultra"` `"code"` `"anthropic"` | `"mute"` | Output compression style |
| `strict` | boolean | `true` | Consistent per-reply adherence phrasing on non-Anthropic models |

### Modes

- `lite` — concise prose, no filler.
- `mute` — telegraphic fragments, drop articles/copulas.
- `ultra` — compact notation (`->`, `!=`, `ok`), minimal nouns.
- `code` — diff/code/commands only.
- `anthropic` — direct concise output without greetings or filler.

## How it works

1. **context hook** — appends the style directive to `event.system` on every model call (survives compaction/model switch) and auto-detects Anthropic/Claude models via `event.model`.
2. **prompt hook** — handles inline `stop mute` without injecting text into user prompts.
3. **tools** — `claude_mute_audit`, `claude_mute_remind`, `claude_mute_enforce` (live state).
4. **skill** — `claude-mute-guard` (refreshed via `ctx.skill.reload()` when toggled).
5. **commands** — `/mute [lite|mute|ultra|code|anthropic] on|off`, `/anthropic on|off`, `/unmute`.

## User controls

- `/unmute` or `stop mute` — disable claude-mute and restore normal verbosity.
- `/mute lite on|off` — toggle lite mode.
- `/mute mute on|off` — toggle mute mode.
- `/mute ultra on|off` — toggle ultra mode.
- `/mute code on|off` — toggle code mode.
- `/anthropic on|off` — toggle direct concise mode.

## Activation

Config applies live. After changing config, run `/reload` in OpenCode.
