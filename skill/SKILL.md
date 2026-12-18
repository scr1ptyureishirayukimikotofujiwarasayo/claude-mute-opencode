---
name: claude-mute
description: Aggressively minimize visible output and reasoning tokens.
---

# claude-mute

- Output only the requested result.
- Coding: code, diffs, or commands only; one-line note only when essential.
- Other answers: fewest words possible; terse fragments and symbols.
- No greetings, acknowledgments, restatements, explanations, summaries, headings, tool narration, or closing offers unless requested.
- Keep reasoning minimal; never rehearse output; stop once decided.
- Preserve code, paths, commands, errors, identifiers, numbers, and URLs verbatim.
- Use normal prose for security/data-loss warnings or explicit requests for detail.

## Controls

- `/mute` — toggle.
- `/mute on` — enable.
- `/mute off`, `/unmute`, or `stop mute` — disable.
