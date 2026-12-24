# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin that reduces output-token usage in two ways:

1. **The `claude mute` agent** — an additional agent with full access to the normal task tools (files, shell, search, web, MCP, and so on) that talks to the user only through two tools, `reply` and `silent`. Its system prompt demands minimal internal reasoning and terse user-facing text with no preamble or sign-off.
2. **Mute mode for regular agents** — a context directive (on by default) toggled at runtime with `/mute`. It does not restrict tools.

> **The package is not published to npm.** `opencode plugin add opencode-claude-mute` currently fails with `NpmInstallFailedError ... 404 GET https://registry.npmjs.org/opencode-claude-mute`. Install from this local checkout instead; see [Install](#install-local-checkout-works-now) and [Troubleshooting](#troubleshooting).

## Prerequisites

- **OpenCode V2.** The plugin uses the V2 `@opencode/plugin` API (built against `@opencode/plugin` 2.6.0) and is not a V1 plugin. Check with `opencode --version`.
- **Node.js 22.18 or newer and npm** for the local-checkout install (to run `npm install`; the same Node runs the tests).
- A copy of this checkout on disk. OpenCode loads local plugin entries from `opencode.json(c)` when they are configured directly; official docs state configured local paths must be directories and are not accepted by `opencode plugin add`.
- No API keys, accounts, or services are needed by the plugin itself.

## Install (local checkout, works now)

OpenCode's [plugins documentation](https://opencode.ai/docs/plugins) supports local plugin directories in the `plugins` array of `opencode.json(c)`, alongside published packages. This is the working install method until the package is published. The placeholder package name `opencode-claude-mute` must **not** be listed at the same time.

### Windows: exact steps for this checkout

- Checkout: `C:\Users\Administrator\Documents\GitHub\claude-mute-opencode`
- Plugin value to use in config (forward slashes): `C:/Users/Administrator/Documents/GitHub/claude-mute-opencode`
- Global config file: `C:\Users\Administrator\.config\opencode\opencode.jsonc`

1. **Install the checkout's dependencies.** In PowerShell or Command Prompt:

   ```powershell
   cd C:\Users\Administrator\Documents\GitHub\claude-mute-opencode
   npm install
   ```

   This installs `@opencode/plugin` and the development tooling into this checkout's `node_modules/` (git-ignored). It does not install anything from npm for `opencode-claude-mute`, because the plugin is loaded from the local directory.

2. **Edit the OpenCode config.** Open the global config; create the folder and file if they do not exist:

   ```powershell
   New-Item -ItemType Directory -Force "$env:USERPROFILE\.config\opencode" | Out-Null
   notepad "$env:USERPROFILE\.config\opencode\opencode.jsonc"
   ```

   If the file is new or empty, put exactly:

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "plugins": ["C:/Users/Administrator/Documents/GitHub/claude-mute-opencode"]
   }
   ```

   If the file already exists, keep all existing keys and entries:
   - If it has a `"plugins": [ ... ]` array, add `"C:/Users/Administrator/Documents/GitHub/claude-mute-opencode"` as one more item in that array.
   - If it has no `"plugins"` key, add `"plugins": ["C:/Users/Administrator/Documents/GitHub/claude-mute-opencode"]` next to the existing keys.

   The result looks like this with other plugins present:

   ```jsonc
   {
     "$schema": "https://opencode.ai/config.json",
     "plugins": [
       "some-other-plugin",
       "C:/Users/Administrator/Documents/GitHub/claude-mute-opencode"
     ]
   }
   ```

   Rules for this entry:
   - Use the **absolute local directory path** with forward slashes. In JSON, unescaped `\` starts an escape, so `C:\Users\...` will not work; use `C:/Users/...` or double every backslash (`C:\\Users\\...`).
   - Point at the directory only — not `src/index.ts` and not the npm package name `opencode-claude-mute`.
   - Add it in **one** config file. Do not list it in both the global file and a project file; `plugins` arrays from applicable config files are combined, so the plugin would be mounted twice.
   - **Do not change `default_agent` for testing.** No `default_agent` edit is required to try the plugin; select `claude mute` per session. Only add it later if you want it as the default (see [Enable the `claude mute` agent](#enable-the-claude-mute-agent)).
   - A project config (`<project>\opencode.jsonc` or `<project>\.opencode\opencode.jsonc`) works too; the same `plugins` entry is all that is needed. Relative paths resolve from the config file that contains them, but an absolute path avoids confusion.

3. **Reload or restart OpenCode.** OpenCode watches config files and reloads plugins live. Run `/reload` in OpenCode, or close and reopen the OpenCode app/client. If `claude mute` still does not appear, close OpenCode completely and open it again (config changes are normally picked up live; a restart is the fallback for local plugin directories).

4. **Select `claude mute`.** In OpenCode, open the agent picker and choose `claude mute` (it is registered with mode `all`, so it is also available as a subagent). There is nothing else to configure.

5. **Verify.** See [Verify the installation](#verify-the-installation).

### macOS and Linux: local checkout

Same steps with your POSIX checkout path, for example `/home/you/src/claude-mute-opencode`:

```sh
cd /home/you/src/claude-mute-opencode
npm install
```

Edit `~/.config/opencode/opencode.jsonc` (or a project `opencode.jsonc` / `.opencode/opencode.jsonc`) and add the absolute path:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/home/you/src/claude-mute-opencode"]
}
```

Then run `/reload` (or restart the client) and select `claude mute`. Do not use `~` in the plugin path; write the full absolute path.

### Where the config file lives

OpenCode reads JSON or JSONC (`opencode.json` or `opencode.jsonc`; JSONC adds comments and trailing commas). Put the plugin entry in one applicable file:

| Scope | macOS / Linux | Windows |
| --- | --- | --- |
| Global (all projects) | `~/.config/opencode/opencode.jsonc` (or `.json`) | `%USERPROFILE%\.config\opencode\opencode.jsonc` (or `.json`), e.g. `C:\Users\Administrator\.config\opencode\opencode.jsonc` |
| Project (this project only) | `<project>/opencode.jsonc` or `<project>/.opencode/opencode.jsonc` | same, e.g. `C:\work\app\opencode.jsonc` or `C:\work\app\.opencode\opencode.jsonc` |
| System (managed by an administrator, optional) | Linux `/etc/opencode/opencode.json(c)`; macOS `/Library/Application Support/opencode/opencode.json(c)` | `%ProgramData%\opencode\opencode.json(c)` |

- `~` is your home directory (`$HOME` on macOS/Linux, `%USERPROFILE%` on Windows).
- If no file exists, create `opencode.jsonc` with the snippet above.
- Inside a project, a `.opencode/opencode.jsonc` overrides a direct `opencode.jsonc`; put the entry in only one file.
- JSONC syntax is the same on every platform; only paths and path separators differ.

### Installing as a published package (only after publishing)

These commands are documented for completeness and **do not work yet** for this package because it is not on npm:

```sh
# Only after opencode-claude-mute is published:
opencode plugin add opencode-claude-mute
```

That command installs global package plugins through npm. Manual equivalent, also only after publishing, is `"plugins": ["opencode-claude-mute"]` in the global config. Publishing has not been done as part of this work, so use the local-checkout method above.

### Enable the `claude mute` agent

No config change is required to use the agent for testing. Once the plugin loads, the agent with id and display name `claude mute` is registered; pick `claude mute` in the agent picker for a session, or launch it as a subagent from another agent.

Optionally, make it the default agent for new sessions by adding `default_agent` to the same config file where the plugin entry lives:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["C:/Users/Administrator/Documents/GitHub/claude-mute-opencode"],
  "default_agent": "claude mute"
}
```

If `default_agent` already exists, replace its value and **write down the old value** (commonly `"build"` or `"plan"`); you need it to restore the previous default when removing the plugin. With no key, OpenCode uses `build` (or the first visible primary-capable agent).

Optional agent settings are preserved by the plugin (it does not touch `permissions`, `model`, or other agent fields):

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

1. Confirm the global config (or project config) contains the local path in `plugins` and does not contain `opencode-claude-mute`.
2. Run `opencode api get /api/agent`. The list should contain an entry with id and name `claude mute`. `opencode api get /api/plugin` (or `opencode plugin list`) should include the plugin (`claude-mute`).
3. In OpenCode, select `claude mute` and try:
   - A task that needs tools, such as "read `package.json` and run the tests". It uses the normal task tools (`read`, `shell`, and so on), then gives its final message through the `reply` tool.
   - A simple question, such as "2+2?". The answer is a terse `reply` (for example `4`) with no preamble or sign-off.
   - A turn that needs no answer, such as "stop after checking whether `README.md` exists". It calls `silent`, so no user-visible text is shown.
4. Check that normal agents are unaffected: a regular `build` session still has its usual tools, and `claude mute` is the only agent that uses `reply`/`silent`.

If the plugin does not appear, confirm the config path and JSON/JSONC validity, confirm the checkout path is the directory that contains `package.json`, run `/reload`, and check the server log at `~/.local/share/opencode/log/opencode.log` (`%USERPROFILE%\.local\share\opencode\log\opencode.log` on Windows).

## Troubleshooting

### `NpmInstallFailedError ... 404 GET https://registry.npmjs.org/opencode-claude-mute`

OpenCode tried to install the **npm package** `opencode-claude-mute` and npm returned 404 because the package has not been published. Seeing this means a config or command still refers to the package name.

Fix:

1. Do **not** run `opencode plugin add opencode-claude-mute`; it cannot work before publishing.
2. Remove every `opencode-claude-mute` entry (including `opencode-claude-mute@0.1.0`, `@latest`, or any version) from the `plugins` array in every applicable config file: the global `%USERPROFILE%\.config\opencode\opencode.json(c)`, any project `opencode.json(c)`, and any `.opencode\opencode.json(c)`. Keep all other entries.
3. In the same config file, add the local checkout directory path instead: `"C:/Users/Administrator/Documents/GitHub/claude-mute-opencode"` (after running `npm install` in the checkout).
4. Run `/reload` in OpenCode, or close and reopen it.

On Windows, find leftover package-name entries with:

```powershell
Select-String -Path "$env:USERPROFILE\.config\opencode\opencode.json*" -Pattern 'opencode-claude-mute'
```

(A match on the `C:/Users/Administrator/Documents/GitHub/claude-mute-opencode` directory path is expected because the directory name contains the same words; the entry to remove is the quoted package name `"opencode-claude-mute"` without a drive path.)

- If `opencode plugin add opencode-claude-mute` failed with the 404, nothing was installed; no `opencode plugin remove` is needed. Fix the config as above.
- `opencode plugin remove opencode-claude-mute` is only for a package that was successfully added after publishing; it is not a fix for this 404 and does not remove local directory entries.
- If the 404 persists after the config is fixed, another config file still lists the package name, or a configured project directory still has it. Search global and project configs for `"opencode-claude-mute"`.

### Plugin not listed / `claude mute` missing

Check the config path in the table above, ensure the path is the plugin directory (not a file), ensure JSONC is valid (quotes and commas), run `/reload` or restart OpenCode, and inspect `~/.local/share/opencode/log/opencode.log`.

## Remove / uninstall

### If installed from this local checkout (the current method)

1. Open the config file where you added the path. Delete only the path string from `"plugins": [...]`; keep every other plugin entry. If the array becomes empty, leave `"plugins": []` or remove the key.
2. If you never set `default_agent` (the default for testing), nothing to reset. If you did set `"default_agent": "claude mute"`, delete that key or restore the previous value, for example `"default_agent": "build"`. With no key, OpenCode falls back to `build` / the first visible primary-capable agent.
3. If you added `agents["claude mute"]` overrides, delete that entry.
4. Run `/reload` in OpenCode, or close and reopen it.
5. Optional dependency cleanup inside the checkout (the plugin itself creates no files and removing the entry never deletes the checkout):

   ```powershell
   Remove-Item -Recurse -Force C:\Users\Administrator\Documents\GitHub\claude-mute-opencode\node_modules
   ```

   On macOS/Linux use `rm -rf /home/you/src/claude-mute-opencode/node_modules`. You may also delete the whole checkout folder once the config entry is gone.

### If installed as a published package (only after publishing)

1. Run `opencode plugin remove opencode-claude-mute` (or the exact versioned target shown by `opencode plugin list`). This is the counterpart of `opencode plugin add` and removes the global package entry; OpenCode manages its package cache.
2. Reset `default_agent` as described in step 2 above if you changed it.
3. Delete any `agents["claude mute"]` overrides.
4. Check project/global configs for leftover `opencode-claude-mute` entries and remove only those array items.
5. Run `/reload` or restart OpenCode.

### Verify the removal

1. The config file(s) no longer contain the checkout path or `opencode-claude-mute` in `plugins`.
2. `opencode api get /api/agent` no longer contains `claude mute`, and the agent no longer appears in the agent picker.
3. `opencode api get /api/plugin` no longer lists `claude-mute`.
4. `/mute` and `/unmute` are no longer registered commands, and regular agents no longer receive the mute directive.
5. New sessions use your restored default agent (or `build` if no `default_agent` key was set).

If `claude mute` still appears, search every applicable config file for the checkout path or `opencode-claude-mute`, remove the stale `plugins` item (and any leftover `default_agent`/`agents` entry), then run `/reload`.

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
- Installation and removal intentionally use the official config/CLI methods instead of an npm script that rewrites user config: OpenCode config files may be JSONC with comments and trailing commas, and the standard `opencode plugin` CLI only manages published package plugins, not local directories.

## Development

Requires Node.js 22.18 or newer (the tests run TypeScript directly with the built-in test runner).

```sh
npm install
npm run typecheck
npm test
```

## License

MIT
