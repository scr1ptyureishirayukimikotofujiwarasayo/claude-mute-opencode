import { fileURLToPath } from "node:url"
import { Plugin, Skill } from "@opencode/plugin"
import { AbsolutePath } from "@opencode/schema"
import { buildSystemBlock } from "./system-prompt"
import { registerTools } from "./tools"

const SKILL_PATH = fileURLToPath(new URL("../skill/SKILL.md", import.meta.url))

const MODE_TOKENS = ["lite", "ultra", "code", "anthropic"] as const

function parseToggle(text: string): { mode?: string; off: boolean } {
  const t = text.toLowerCase()
  const off = /(\boff\b|disable|false|\b0\b)/.test(t)
  const explicit = MODE_TOKENS.find((m) => new RegExp(`\\b${m}\\b`).test(t))
  const mode = explicit ?? (/\bmute\b/.test(t) ? "mute" : undefined)
  return { mode, off }
}

export default Plugin.define({
  id: "claude-mute",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as { mode?: string; strict?: boolean }
    const baseMode = options.mode ?? "mute"
    const strict = options.strict !== false

    let activeMode = baseMode
    let enabled = true
    const blockText = () => (enabled ? buildSystemBlock(activeMode, strict).text : "")

    // Layer 1: pin the directive into every incoming prompt.
    await ctx.session.hook("prompt", (event) => {
      const text = blockText()
      if (text) event.prompt.text = `${text}\n\n${event.prompt.text}`
    })

    // Layer 2: append the enforcement block on every agent-loop model call.
    await ctx.session.hook("context", (event) => {
      const text = blockText()
      if (text) event.system.push({ type: "text", text })
    })

    // Layer 3: enforcement tools.
    await ctx.tool.transform((editor) => {
      registerTools(editor, { mode: activeMode, strict })
    })

    // Layer 4: register the guard skill (discoverable + auto-invoked).
    await ctx.skill.transform((editor) => {
      editor.add({
        id: Skill.ID.make("claude-mute-guard"),
        name: Skill.Name.make("claude-mute guard"),
        description:
          "Enforce claude-mute compliance: audit the session for verbose or non-compliant output and re-pin the rule. Auto-invoke when the claude-mute plugin is active.",
        path: AbsolutePath.make(SKILL_PATH),
        content: blockText(),
        autoinvoke: true,
      })
    })

    // Layer 5: register all mode-toggle commands.
    await ctx.command.transform((editor) => {
      editor.add({
        name: "mute",
        description:
          "Toggle claude-mute modes: /mute [lite|mute|ultra|code|anthropic] on|off.",
        execute: async (input) => {
          const { mode, off } = parseToggle(input.prompt.text)
          if (off) {
            enabled = false
          } else {
            if (mode) activeMode = mode
            enabled = true
          }
        },
      })

      editor.add({
        name: "anthropic",
        description:
          "Toggle the Anthropic-only refusal-safe mute mode: /anthropic on | /anthropic off.",
        execute: async (input) => {
          const { off } = parseToggle(input.prompt.text)
          if (off) {
            enabled = false
          } else {
            activeMode = "anthropic"
            enabled = true
          }
        },
      })

      editor.add({
        name: "unmute",
        description: "Disable claude-mute enforcement and restore normal verbosity.",
        execute: async () => {
          enabled = false
        },
      })
    })
  },
})
