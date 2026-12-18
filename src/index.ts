import { Plugin } from "@opencode/plugin"

const DIRECTIVE = `User-enabled claude-mute:
- Output only the requested result.
- Coding: code, diffs, or commands only; one-line note only when essential.
- Other answers: fewest words possible; terse fragments and symbols.
- No greetings, acknowledgments, restatements, explanations, summaries, headings, tool narration, or closing offers unless requested.
- Keep reasoning minimal; never rehearse output; stop once decided.
- Preserve code, paths, commands, errors, identifiers, numbers, and URLs verbatim.
- Use normal prose for security/data-loss warnings or explicit requests for detail.`

export function parseToggle(text: string): boolean | undefined {
  const value = text.toLowerCase()
  if (/\b(?:off|disable|false|0)\b/.test(value)) return false
  if (/\b(?:on|enable|true|1)\b/.test(value)) return true
  return undefined
}

export default Plugin.define({
  id: "claude-mute",
  async setup(ctx) {
    let enabled = true

    await ctx.session.hook("prompt", (event) => {
      if (/\bstop\s+mute\b/i.test(event.prompt.text)) enabled = false
    })

    await ctx.session.hook("context", (event) => {
      if (enabled) event.system.push({ type: "text", text: DIRECTIVE })
    })

    await ctx.command.transform((editor) => {
      editor.add({
        name: "mute",
        description: "Toggle aggressive token-saving output: /mute [on|off].",
        execute: async (input) => {
          enabled = parseToggle(input.prompt.text) ?? !enabled
        },
      })

      editor.add({
        name: "unmute",
        description: "Disable claude-mute and restore normal output.",
        execute: async () => {
          enabled = false
        },
      })
    })
  },
})
