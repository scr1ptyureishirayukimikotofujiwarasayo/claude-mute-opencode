# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin that reduces output-token usage in two ways:

1. **The `claude mute` agent** — an additional agent with full access to the normal task tools (files, shell, search, web, MCP, and so on) that talks to the user only through two tools, `reply` and `silent`. Its system prompt demands minimal internal reasoning and terse user-facing text with no preamble or sign-off.
2. **Mute mode for regular agents** — a context directive (on by default) toggled at runtime with `/mute`. It does not restrict tools.

## Prerequisites

- **OpenCode V2.** The plugin uses the V2 `@opencode/plugin` API (built against `@opencode/plugin` 2.6.0) and is not a V1 plugin. Check with `opencode --version`.
- **Installing as a package:** only the `opencode` CLI. It downloads the plugin and registers it for you.
- **Installing from this checkout:** Node.js 22.18 or newer and npm (to run `npm install`; the same Node runs the tests), plus Git or a downloaded ZIP to obtain the folder.
- No API keys, accounts, or services are needed by the plugin itself.

## Install

Use one method. Adding the plugin in more than one config file installs it more than once, so if you already added it, skip to the next section.

### Option A — published package (recommended)

```sh
opencode plugin add opencode-claude-mute
```

This is the standard OpenCode package-plugin install. It adds the plugin to your global config (OpenCode manages the config edit and package cache). A bare name stays on the installed version; use `opencode plugin add opencode-claude-mute@latest` if you want it to follow the latest release, or `opencode-claude-mute@0.1.0` to pin an exact version.

Equivalent manual edit of the global config file (only if you prefer not to use the CLI):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["opencode-claude-mute"]
}
```

### Option B — local checkout

1. Get this repository onto disk and note its absolute path, for example `C:\Users\you\Documents\GitHub\claude-mute-opencode` or `/home/you/src/claude-mute-opencode`.
2. Install its dependencies. `npm install` installs the runtime dependency (`@opencode/plugin`) and the development tooling (TypeScript and Node types) into `node_modules/`, which is git-ignored:

   ```sh
   cd /absolute/path/to/claude-mute-opencode
   npm install
   ```

3. Add the **absolute directory path** (not `src/index.ts`) to `plugins` in your global or project config. On Windows, use forward slashes or doubled backslashes so the JSON stays valid:

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "plugins": ["C:/Users/you/Documents/GitHub/claude-mute-opencode"]
   }
   ```

   On macOS and Linux use the POSIX path, for example `"/home/you/src/claude-mute-opencode"`. Relative paths resolve from the config file that contains them, but an absolute path avoids confusion. A path to a single file is skipped; it must be the plugin directory.

4. Do not also list `opencode-claude-mute` by package name. Use either Option A or Option B, not both.

A complete project/global example, including the optional default agent, is in [`examples/opencode.jsonc`](examples/opencode.jsonc).

### Where the config file lives

OpenCode reads JSON or JSONC (`opencode.json` or `opencode.jsonc`; JSONC adds comments and trailing commas). Put the plugin entry in one applicable file:

| Scope | macOS / Linux | Windows |
| --- | --- | --- |
| Global (all projects, where `opencode plugin add` writes) | `~/.config/opencode/opencode.jsonc` (or `.json`) | `%USERPROFILE%\.config\opencode\opencode.jsonc` (or `.json`), e.g. `C:\Users\you\.config\opencode\opencode.jsonc` |
| Project (this project only) | `<project>/opencode.jsonc` or `<project>/.opencode/opencode.jsonc` | same, e.g. `C:\work\app\opencode.jsonc` |
| System (managed by an administrator, optional) | Linux `/etc/opencode/opencode.json(c)`; macOS `/Library/Application Support/opencode/opencode.json(c)` | `%ProgramData%\opencode\opencode.json(c)` |

- `~` is your home directory (`$HOME` on macOS/Linux, `%USERPROFILE%` on Windows).
- If no file exists, create `opencode.jsonc` with the snippet above.
- Inside a project, a `.opencode/opencode.jsonc` overrides a direct `opencode.jsonc`; do not put the entry in both.
- `plugins` arrays from different applicable config files are combined (lowest precedence first), so adding the plugin once is enough.
- JSONC syntax is the same on every platform; only file paths and path separators differ.

### Enable the `claude mute` agent

No extra configuration is required: once the plugin loads, the agent with id and display name `claude mute` is registered and selectable. Reload OpenCode after changing config: config and plugins are watched and reload live; run `/reload` in OpenCode if the new plugin or agent does not appear, or restart the client.

Use it either way:

- **Per session:** pick `claude mute` in the agent picker, or launch it as a subagent from another agent.
- **As the default for new sessions:** add `default_agent` to the same config file:

  ```jsonc
  {
    "$schema": "https://opencode.ai/config.json",
    "plugins": ["opencode-claude-mute"],
    "default_agent": "claude mute"
  }
  ```

  If `default_agent` already exists, replace its value and **write down the old value** (commonly `"build"` or `"plan"`); you need it to restore the previous default when removing the plugin.

Optional, and preserved by the plugin: set a model or other fields for the agent in the same config file. The plugin does not touch `permissions`, `model`, or other agent fields.

```jsonc
{
  "agents": {
    "claude mute": {
      // Any model you have configured in OpenCode.
      "model": "anthropic/claude-sonnet-5-5"
    }
  }
}
```

### Verify the installation

1. Run `opencode plugin list`. It should include an entry for `opencode-claude-mute` (the plugin id is `claude-mute`) or, for a local checkout, the directory you added. `opencode api get /api/plugin` returns the same information as JSON.
2. Run `opencode api get /api/agent`. The list should contain an entry with id and name `claude mute`.
3. In OpenCode, select `claude mute` and try:
   - A task that needs tools, such as "read `package.json` and run the tests". It uses the normal task tools (`read`, `shell`, and so on), then gives its final message through the `reply` tool.
   - A simple question, such as "2+2?". The answer is a terse `reply` (for example `4`) with no preamble or sign-off.
   - A turn that needs no answer, such as "stop after checking whether `README.md` exists". It calls `silent`, so no user-visible text is shown.
4. Check that normal agents are unaffected: a regular `build` session still has its usual tools, and `claude mute` is the only agent that uses `reply`/`silent`.

If the plugin does not appear, check that the config file is in the location above and is valid JSON/JSONC, that a local path is the plugin directory itself, then run `/reload`. OpenCode's server log is at `~/.local/share/opencode/log/opencode.log` (`%USERPROFILE%\.local\share\opencode\log\opencode.log` on Windows).

## Remove / uninstall

Follow the section that matches how you installed it. None of these steps delete this repository or unrelated configuration, and the plugin creates no generated files, database rows, or data directories. `/mute` state lives only in memory and disappears when the plugin unloads.

### If installed with `opencode plugin add` (global package)

1. Remove the package plugin:

   ```sh
   opencode plugin remove opencode-claude-mute
   ```

   If `opencode plugin list` shows it with a version or tag (for example `opencode-claude-mute@0.1.0`), pass that exact target to `remove`. This deletes the plugin's entry from the global config and OpenCode stops loading and updating it. It does not edit project configs. OpenCode manages the installed package in its own plugin cache, so there is no separate dependency folder for you to delete.
2. Restore the default agent if you changed it. `opencode plugin remove` does not edit `default_agent`. In the config file where you added `"default_agent": "claude mute"`, either delete that line or set it back to the previous agent, for example:

   ```jsonc
   "default_agent": "build"
   ```

   With no `default_agent` key, OpenCode uses `build` (or the first visible primary-capable agent). If you did not add the key, nothing to do.
3. If you added `agents["claude mute"]` overrides (model, permissions, and so on), delete that entry from the config; it is inert once the plugin is gone.
4. Check that no project or global config still lists `opencode-claude-mute` in `plugins`. Delete only that array item if present; leave every other plugin entry in place.
5. Run `/reload` in OpenCode (or restart the client).

### If installed from a local checkout

1. Open the config file where you added the checkout path. Delete only that path string from the `plugins` array; keep all other entries. If the array becomes empty you may leave `"plugins": []` or remove the field.
2. Restore `default_agent` as described in step 2 above if you set it to `claude mute`, and delete any `agents["claude mute"]` overrides.
3. Run `/reload` in OpenCode (or restart the client). Remove the folder from disk only if you no longer want the source.
4. Optional cleanup of the checkout's dependencies and generated tooling:

   ```sh
   cd /absolute/path/to/claude-mute-opencode
   rm -rf node_modules        # PowerShell: Remove-Item -Recurse -Force node_modules
   ```

   Deleting `node_modules` or the whole checkout removes the dependency folder that `npm install` created. The repository itself is never removed by OpenCode or by the plugin.

### Verify the removal

1. `opencode plugin list` no longer shows `opencode-claude-mute` or the checkout path, and `opencode api get /api/plugin` does not list `claude-mute`.
2. `opencode api get /api/agent` no longer contains `claude mute`, and the agent no longer appears in the agent picker.
3. `/mute` and `/unmute` are no longer registered commands, and regular agents no longer receive the mute directive (they return to their normal output style).
4. New sessions use your restored default agent, not a missing `claude mute` entry.

If `claude mute` still appears, search every applicable config file above for `opencode-claude-mute` and the checkout path, remove the stale `plugins` item (and any leftover `default_agent`/`agents` entry), then run `/reload`.

## The `claude mute` agent

The plugin registers one agent. Its id and display name are both exactly `claude mute`, and its mode is `all`, so it can be selected as a primary agent or launched as a subagent. Existing agents (`build`, `plan`, `general`, `explore`, and your own) keep their permissions and tools; the plugin never edits them.

### Task tools stay available

The plugin does **not** restrict what `claude mute` can do. Permissions are left as they are — the default allow-all policy, plus any rules you configure — so `read`, `edit`, `write`, `patch`, `glob`, `grep`, `shell`, `webfetch`, `websearch`, `question`, `subagent`, `skill`, `execute`, `generate_image`, `external_directory`, MCP tools, and tools added later all remain visible and executable. Nothing filters them out of its requests, and no `execute.before` rule rejects them.

Only the way the agent *talks to the user* is restricted, to the two communication tools below. It retains its task tools and uses `reply`/`silent` for communication.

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
- Installation and removal intentionally use the official `opencode plugin` CLI and documented config snippets instead of an npm script that rewrites user config: OpenCode config files may be JSONC with comments, trailing commas, and platform-specific paths, and the CLI already edits them safely.

## Development

Requires Node.js 22.18 or newer (the tests run TypeScript directly with the built-in test runner).

```sh
npm install
npm run typecheck
npm test
```

## License

MIT
