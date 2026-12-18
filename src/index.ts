import { fileURLToPath } from "node:url"
import { Plugin, Skill } from "@opencode/plugin"
import { AbsolutePath } from "@opencode/schema"
import { buildSystemBlock, isAnthropicModel, normalizeMode } from "./system-prompt"
import { registerTools } from "./tools"

const SKILL_PATH = fileURLToPath(new URL("../skill/SKILL.md", import.meta.url))

const MODE_TOKENS = ["lite", "ultra", "code", "anthropic"] as const

export function parseToggle(text: string): { mode?: string; off: boolean } {
  const t = text.toLowerCase().replace(/^\s*\/(?:mute|anthropic)\b/, "")
  const off = /(\boff\b|disable|false|\b0\b)/.test(t)
  const explicit = MODE_TOKENS.find((m) => new RegExp(`\\b${m}\\b`).test(t))
  const mode = explicit ?? (/\bmute\b/.test(t) ? "mute" : undefined)
  return { mode, off }
}

export default Plugin.define({
  id: "claude-mute",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as { mode?: string; strict?: boolean }
    const baseMode = normalizeMode(options.mode ?? "mute")
    const strict = options.strict !== false

    let activeMode = baseMode
    let enabled = true

    const blockText = (isAnthropic = false) =>
      enabled ? buildSystemBlock(activeMode, strict, { isAnthropic }).text : ""

    const reloadSkill = async () => {
      try {
        await ctx.skill.reload()
      } catch {
        // Ignore reload errors if skill subsystem is unavailable.
      }
    }

    // Layer 1: listen for inline user disable phrase without mutating prompt text.
    await ctx.session.hook("prompt", async (event) => {
      if (/\bstop\s+mute\b/i.test(event.prompt.text)) {
        enabled = false
        await reloadSkill()
      }
    })

    // Layer 2: append the formatting block to the system prompt on every model call,
    // adapting automatically when the active model is an Anthropic/Claude model.
    await ctx.session.hook("context", (event) => {
      if (!enabled) return
      const text = blockText(isAnthropicModel(event.model))
      if (text) event.system.push({ type: "text", text })
    })

    // Layer 3: helper tools backed by live state.
    await ctx.tool.transform((editor) => {
      registerTools(editor, () => ({ mode: activeMode, strict, enabled }))
    })

    // Layer 4: register the discoverable style skill (refreshed on toggle).
    await ctx.skill.transform((editor) => {
      if (!enabled) return
      editor.add({
        id: Skill.ID.make("claude-mute-guard"),
        name: Skill.Name.make("claude-mute-style"),
        description:
          "Concise-output formatting guidelines for the active claude-mute plugin mode.",
        path: AbsolutePath.make(SKILL_PATH),
        content: blockText(false),
        autoinvoke: false,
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
            if (mode) activeMode = normalizeMode(mode)
            enabled = true
          }
          await reloadSkill()
        },
      })

      editor.add({
        name: "anthropic",
        description:
          "Toggle concise Anthropic-friendly mute mode: /anthropic on | /anthropic off.",
        execute: async (input) => {
          const { off } = parseToggle(input.prompt.text)
          if (off) {
            enabled = false
          } else {
            activeMode = "anthropic"
            enabled = true
          }
          await reloadSkill()
        },
      })

      editor.add({
        name: "unmute",
        description: "Disable claude-mute formatting and restore normal verbosity.",
        execute: async () => {
          enabled = false
          await reloadSkill()
        },
      })
    })
  },
})
