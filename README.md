# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin that reduces output-token usage in two ways:

1. **The `claude mute` agent** — an additional agent that may talk to the user only through two tools, `reply` and `silent`. Every other tool is denied for it, and its system prompt demands minimal reasoning and terse text with no preamble or sign-off.
2. **Mute mode for regular agents** — a context directive (on by default) toggled at runtime with `/mute`. It does not restrict tools.

## Install

```sh
opencode plugin add opencode-claude-mute
```

Or load a local checkout by adding it to `plugins`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/claude-mute-opencode"]
}
```

## The `claude mute` agent

The plugin registers one agent. Its id and display name are both exactly `claude mute`, and its mode is `all`, so it can be selected as a primary agent or launched as a subagent.

```jsonc title="opencode.jsonc"
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/claude-mute-opencode"],
  "default_agent": "claude mute"
}
```

A complete copy is in [`examples/opencode.jsonc`](examples/opencode.jsonc). Existing agents (`build`, `plan`, `general`, `explore`, and your own) keep their permissions and tools; the plugin never edits them.

### Communication tools

Only these two tools are available to the agent:

| Tool | Input | Result |
| --- | --- | --- |
| `reply` | `{ "text"?: string }` — optional, at most 2000 characters after trimming. Unknown fields are rejected. | `content` is the trimmed `text`; `metadata` is `{ kind: "reply", characters, visible }`. Omitting `text` or passing `""` sends an empty reply. |
| `silent` | `{}` — no arguments. Anything else is rejected. | `content` is `""`; `metadata` is `{ kind: "silent", visible: false }`. The user sees no text. |

Tool input schemas:

```json
{
  "type": "object",
  "properties": {
    "text": {
      "type": "string",
      "description": "Final user-visible answer. Terse. Omit or leave empty when there is nothing to say.",
      "maxLength": 2000
    }
  },
  "additionalProperties": false
}
```

```json
{ "type": "object", "properties": {}, "additionalProperties": false }
```

Invalid input throws a tool error whose message tells the model how to fix the call, without echoing the content back. Examples:

- `reply "text" must be a string; received a number.`
- `reply accepts only the "text" field; unexpected field "extra".`
- `reply text is 2001 characters; the limit is 2000. Shorten it to what the user needs.`
- `silent takes no arguments; unexpected field "text". Call silent with {}.`

The tools are hidden from every other agent, so a regular session sees the same toolset as before the plugin was installed. If another agent still calls `reply` or `silent`, OpenCode rejects the call as unavailable for that request.

### Instructions

The agent's `system` prompt replaces the default prompt and states, among other rules:

- The only tools it can use are `reply` and `silent`; every other tool is disabled.
- It never writes user-visible text outside a tool call.
- `reply` is the only channel to the user; `silent` is preferred when no answer is needed; after either delivers the result it ends the turn at once.
- Replies are terse, with no preamble, greeting, acknowledgment, restatement, explanation, summary, heading, sign-off, or follow-up offer.
- Internal reasoning is minimal: decide, call the tool, stop.
- Code, paths, commands, errors, numbers, and URLs stay verbatim; security and data-loss warnings stay unambiguous.

A short guard repeating the two-tool and terseness contract is appended to every model request of the agent, so the rules still apply even if another plugin replaces its system prompt later. The guard is never added to other agents.

### Permissions and enforcement

Agent permissions are ordered rules where the last match wins. The plugin gives `claude mute` exactly this policy:

```jsonc
"permissions": [
  { "action": "*", "resource": "*", "effect": "deny" },
  { "action": "reply", "resource": "*", "effect": "allow" },
  { "action": "silent", "resource": "*", "effect": "allow" }
]
```

Because OpenCode appends agent rules after the base and global rules, every other action — `read`, `edit`, `write`, `patch`, `glob`, `grep`, `shell`, `webfetch`, `websearch`, `question`, `subagent`, `skill`, `execute`, `external_directory`, `generate_image`, MCP actions, and any tool added later — resolves to `deny` and is not offered to the agent. `reply` and `silent` stay allowed because their allow rules come after the blanket deny.

Three layers keep the allowlist exact:

1. **Agent permissions** remove every other tool from the agent's request snapshot.
2. **Context hook** deletes every tool except `reply` and `silent` from the model request for the agent, and deletes `reply` and `silent` from the model request of every other agent.
3. **`execute.before` tool hook** refuses any other tool call made by the agent with `Tool "<name>" is disabled for the "claude mute" agent. Use only reply or silent.`
4. **Tool ownership check** makes `reply` and `silent` themselves refuse to run for any other agent.

Normal agents are not restricted by any of these layers: their permissions are untouched and their tools are not filtered beyond hiding the two communication tools.

## Controls for regular agents

- `/mute` — toggle.
- `/mute on` — enable.
- `/mute off`, `/unmute`, or `stop mute` — disable.

Enabled by default. Coding responses contain only code, diffs, or commands unless a short note is essential. Other responses use the fewest words possible. Security/data-loss warnings and explicit requests for detail use normal prose.

The toggle only affects the directive given to regular agents. The `claude mute` agent is always terse and restricted, whether mute mode is on or off.

## Notes and limits

- `reply` reports its text as the tool result content. That result is the visible message; the agent is instructed to end its turn right after the call. OpenCode does not let a plugin delete stray assistant text, so a model that ignores the instruction could still emit prose. The tool allowlist and the instruction guard make that unlikely but cannot make it impossible.
- `claude mute` has no workspace, shell, or web tools. It answers from the conversation and model knowledge, and says so through `reply` when a task needs those tools.
- `reply` is capped at 2000 characters (Unicode code points after trimming). Longer input fails with an error instead of being truncated.
- The plugin writes `name`, `description`, `mode`, `hidden`, `color`, `system`, and `permissions` for `claude mute` and replaces that agent's permission list with the policy above. Other agent fields, such as a `model` you set under `agents["claude mute"]` in configuration, are left as they are.
- Other plugins that register tools named `reply` or `silent` will conflict with these names.

## Development

Requires Node.js 22.18 or newer (the tests run TypeScript directly with the built-in test runner).

```sh
npm install
npm run typecheck
npm test
```

## License

MIT
