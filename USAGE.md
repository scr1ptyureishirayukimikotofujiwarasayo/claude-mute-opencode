# Usage

`opencode-claude-mute` enforces the [claude-mute](./skill/SKILL.md) skill on the active model. It runs automatically once loaded — no commands required.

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
| `strict` | boolean | `true` | Prepend non-negotiable `MANDATORY` header |

### Modes

- `lite` — concise sentences, no filler.
- `mute` — telegraphic fragments, drop articles/copulas.
- `ultra` — symbols only (`->`, `!=`, `ok`), minimal nouns.
- `code` — diff/code/commands only.
- `anthropic` — Anthropic-only: concise output, refusal-safe auto-adjustment (softens terse rules instead of refusing).

## Enforcement layers

1. **prompt hook** — pins directive into every incoming prompt.
2. **context hook** — appends block to every agent-loop model call (survives compaction/model switch).
3. **tools** — `claude_mute_audit`, `claude_mute_remind`, `claude_mute_enforce`.
4. **guard skill** — `claude-mute-guard` (`autoinvoke: true`).
5. **commands** — real slash commands: `/anthropic on|off`, `/mute [lite|mute|ultra|code|anthropic] on|off`, `/unmute`.

## User overrides (from the skill)

- `/unmute` or `stop mute` — release the model from mute.
- `/mute lite on|off` — toggle lite mode.
- `/mute mute on|off` — toggle mute mode.
- `/mute ultra on|off` — toggle ultra mode.
- `/mute code on|off` — toggle code mode.
- `/anthropic on|off` — toggle the Anthropic-only refusal-safe mode.

## Activation

Config applies live. After changing config, run `/reload` in OpenCode.
