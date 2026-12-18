# opencode-claude-mute

An [OpenCode](https://opencode.ai) plugin with one aggressive token-saving mode. A context hook applies the directive on every agent-loop model call without changing user prompts.

## Install

```sh
opencode plugin add opencode-claude-mute
```

Or configure a local directory:

```jsonc
{
  "plugins": ["/path/to/claude-mute"]
}
```

## Controls

- `/mute` — toggle.
- `/mute on` — enable.
- `/mute off`, `/unmute`, or `stop mute` — disable.

Enabled by default. Coding responses contain only code, diffs, or commands unless a short note is essential. Other responses use the fewest words possible. Security/data-loss warnings and explicit requests for detail use normal prose.

## License

MIT
