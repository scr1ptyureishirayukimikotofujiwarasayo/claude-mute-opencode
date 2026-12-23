# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin that reduces output-token usage in two ways:

1. **The `claude mute` agent** — an additional agent with full access to the normal task tools (files, shell, search, web, MCP, and so on) that talks to the user only through two tools, `reply` and `silent`. Its system prompt demands minimal internal reasoning and terse user-facing text with no preamble or sign-off.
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

### Task tools stay available

The plugin does **not** restrict what `claude mute` can do. Permissions are left as they are — the default allow-all policy, plus any rules you configure — so `read`, `edit`, `write`, `patch`, `glob`, `grep`, `shell`, `webfetch`, `websearch`, `question`, `subagent`, `skill`, `execute`, `generate_image`, `external_directory`, MCP tools, and tools added later all remain visible and executable. Nothing filters them out of its requests, and no `execute.before` rule rejects them.

Only the way the agent *talks to the user* is restricted, to the two communication tools below.

### Communication tools

These two tools belong to `claude mute` only:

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

The tools are hidden from every other agent's requests, so a regular session sees the same toolset as before the plugin was installed. They also refuse to run for any other agent with `The "reply" tool is reserved for the "claude mute" agent and is disabled for agent "<id>".` If another agent still calls one, OpenCode rejects the call as unavailable for that request.

### Instructions

The agent's `system` prompt replaces the default prompt. It separates the two kinds of tools explicitly:

- **Talking to the user:** only `reply` or `silent`. Every user-visible word goes in `reply`'s `text`; `silent` is used when no answer is needed. Ordinary assistant prose is never a reply, and text outside `reply`/`silent` is not a valid reply.
- **Doing the work:** the task tools are fully available and expected. They are for doing the task, not for talking to the user; their output and the model's internal reasoning are not the reply.
- After `reply` or `silent` delivers the result, the turn ends at once; both are never called for one result.
- Replies are terse, with no preamble, greeting, acknowledgment, restatement, explanation, summary, heading, sign-off, or follow-up offer.
- Internal reasoning is minimal: decide, use the needed task tools, then `reply` or `silent`; no brainstorming, planning aloud, or rehearsing unsent text.
- Code answers contain only the code, diff, or command; identifiers, paths, commands, code, errors, numbers, and URLs stay verbatim.
- Security and data-loss warnings are always given, in the fewest unambiguous words; a necessary warning is never dropped to save tokens.

A short guard repeating the task-tool/communication split and the terseness rules is appended to every model request of the agent, so the rules still apply even if another plugin replaces its system prompt later. The guard is never added to other agents.

### Enforcement summary

| Layer | Applies to | Effect |
| --- | --- | --- |
| Agent definition | `claude mute` only | Sets the name, description, `mode: "all"`, colour, and system prompt. Leaves `permissions` and `model` untouched. |
| Two registered tools | `claude mute` only | `reply` and `silent` are the named channels for user-visible communication. Both check that the calling agent is `claude mute`. |
| `context` session hook | `claude mute` | Appends the guard. Does **not** add, remove, or filter any tool. |
| `context` session hook | Other agents | Removes `reply` and `silent`, leaving their task tools unchanged. Adds the regular mute directive only while mute mode is on. |

There is no permission rule, request filter, or `execute.before` hook that blocks task tools for `claude mute`.

## Controls for regular agents

- `/mute` — toggle.
- `/mute on` — enable.
- `/mute off`, `/unmute`, or `stop mute` — disable.

Enabled by default. Coding responses contain only code, diffs, or commands unless a short note is essential. Other responses use the fewest words possible. Security/data-loss warnings and explicit requests for detail use normal prose.

The toggle only affects the directive given to regular agents. The `claude mute` agent is always terse and restricted to `reply`/`silent` for user communication, whether mute mode is on or off.

## Notes and limits

- OpenCode's plugin API has no hook that rewrites or deletes an assistant message's native text before it reaches the user, and there is no permission action for "plain assistant text". A model that ignores its instructions can therefore still emit ordinary prose outside `reply`/`silent`. The communication-only rule for `claude mute` is enforced by its system prompt, the per-request guard, and the fact that `reply`/`silent` are the only tools intended for user-visible text — not by a hard runtime block on native prose.
- `reply` reports its text as the tool result content; that result is the visible message, and the agent is instructed to end its turn right after the call.
- `reply` is capped at 2000 characters (Unicode code points after trimming). Longer input fails with an error instead of being truncated.
- The plugin writes `name`, `description`, `mode`, `hidden`, `color`, and `system` for `claude mute`. It does not touch that agent's `permissions`, `model`, or other fields, so your configuration for them is preserved.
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
