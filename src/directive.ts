/**
 * Directive applied to regular agents while claude-mute mode is on. The `claude mute`
 * agent does not use it: its own system prompt and guard are stricter and always on.
 */
export const DIRECTIVE = `User-enabled claude-mute:
- Output only the requested result.
- Coding: code, diffs, or commands only; one-line note only when essential.
- Other answers: fewest words possible; terse fragments and symbols.
- No greetings, acknowledgments, restatements, explanations, summaries, headings, tool narration, or closing offers unless requested.
- Keep reasoning minimal; never rehearse output; stop once decided.
- Preserve code, paths, commands, errors, identifiers, numbers, and URLs verbatim.
- Use normal prose for security/data-loss warnings or explicit requests for detail.`

/** Reads an explicit on/off word from `/mute <arg>`; `undefined` means toggle. */
export function parseToggle(text: string): boolean | undefined {
  const value = text.toLowerCase()
  if (/\b(?:off|disable|false|0)\b/.test(value)) return false
  if (/\b(?:on|enable|true|1)\b/.test(value)) return true
  return undefined
}
