import { fileURLToPath } from "node:url"
import { Plugin, Skill } from "@opencode/plugin"
import { AbsolutePath } from "@opencode/schema"
import { buildSystemBlock } from "./system-prompt"
import { registerTools } from "./tools"

const SKILL_PATH = fileURLToPath(new URL("../skill/SKILL.md", import.meta.url))

export default Plugin.define({
  id: "claude-mute",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as { mode?: string; strict?: boolean }
    const mode = options.mode ?? "mute"
    const strict = options.strict !== false

    const systemBlock = buildSystemBlock(mode, strict)

    // Layer 1: pin the directive into every incoming prompt.
    await ctx.session.hook("prompt", (event) => {
      event.prompt.text = `${systemBlock.text}\n\n${event.prompt.text}`
    })

    // Layer 2: append the enforcement block on every agent-loop model call.
    await ctx.session.hook("context", (event) => {
      event.system.push({ type: "text", text: systemBlock.text })
    })

    // Layer 3: enforcement tools.
    await ctx.tool.transform((editor) => {
      registerTools(editor, { mode, strict })
    })

    // Layer 4: register the guard skill (discoverable + auto-invoked).
    await ctx.skill.transform((editor) => {
      editor.add({
        id: Skill.ID.make("claude-mute-guard"),
        name: Skill.Name.make("claude-mute guard"),
        description:
          "Enforce claude-mute compliance: audit the session for verbose or non-compliant output and re-pin the rule. Auto-invoke when the claude-mute plugin is active.",
        path: AbsolutePath.make(SKILL_PATH),
        content: systemBlock.text,
        autoinvoke: true,
      })
    })
  },
})
