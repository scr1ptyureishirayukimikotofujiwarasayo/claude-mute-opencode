---
name: claude-mute
description: Concise, token-saving response formatting guidelines for the active model.
---

# claude-mute

The user enabled **claude-mute** response formatting to reduce token usage while preserving technical accuracy.

- Keep visible output and reasoning concise.
- Omit greetings, acknowledgments, hedging, filler, and closing offers.
- Use terse telegraphic fragments when in `mute` mode; keep code, paths, commands, and identifiers verbatim.
- Skip narrating routine tool steps and batch independent parallel tool calls.
- Switch to normal prose for security or data-loss warnings, or whenever the user asks for a detailed explanation.

## Controls

- `/unmute` or `stop mute` — disable claude-mute and restore normal verbosity.
- `/mute [lite|mute|ultra|code|anthropic] on|off` — switch modes or toggle formatting.
- `/anthropic on|off` — switch to direct concise prose mode.
