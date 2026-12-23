import { Plugin } from "@opencode/plugin"
import { AGENT_GUARD, AGENT_ID, COMMUNICATION_TOOLS, applyClaudeMuteAgent } from "./agent.ts"
import { DIRECTIVE, parseToggle } from "./directive.ts"
import { createReplyTool, createSilentTool } from "./tools.ts"

export { AGENT_DESCRIPTION, AGENT_GUARD, AGENT_ID, AGENT_NAME, AGENT_PERMISSION_RULES, AGENT_SYSTEM_PROMPT, COMMUNICATION_TOOLS } from "./agent.ts"
export { DIRECTIVE, parseToggle } from "./directive.ts"
export { MAX_REPLY_CHARACTERS, createReplyTool, createSilentTool, parseReplyInput, parseSilentInput, replyInputSchema, silentInputSchema } from "./tools.ts"

/** Names the `claude mute` agent is allowed to reach. Everything else is removed from its requests. */
const ALLOWED_TOOL_NAMES: ReadonlySet<string> = new Set(COMMUNICATION_TOOLS)

export default Plugin.define({
  id: "claude-mute",
  async setup(ctx) {
    // Only the toggle for regular agents. The `claude mute` agent is always terse.
    let enabled = true

    await ctx.agent.transform((editor) => {
      editor.update(AGENT_ID, applyClaudeMuteAgent)
    })

    await ctx.tool.transform((editor) => {
      editor.add(createReplyTool())
      editor.add(createSilentTool())
    })

    await ctx.session.hook("prompt", (event) => {
      if (/\bstop\s+mute\b/i.test(event.prompt.text)) enabled = false
    })

    await ctx.session.hook("context", (event) => {
      if (event.agent === AGENT_ID) {
        // Hard allowlist: the request may offer exactly the two communication tools,
        // whatever else the registry or a permission change made visible.
        for (const name of Object.keys(event.tools)) {
          if (!ALLOWED_TOOL_NAMES.has(name)) delete event.tools[name]
        }
        event.system.push({ type: "text", text: AGENT_GUARD })
        return
      }

      // Regular agents keep their normal toolset. The two communication tools belong
      // to the `claude mute` agent only, so hide them from everyone else.
      for (const name of COMMUNICATION_TOOLS) delete event.tools[name]
      if (enabled) event.system.push({ type: "text", text: DIRECTIVE })
    })

    // Belt and braces: even if a tool slipped past the allowlist, refuse to run it for
    // the `claude mute` agent. Rejecting here fails only that call, with this message.
    await ctx.tool.hook("execute.before", (event) => {
      if (event.agent === AGENT_ID && !ALLOWED_TOOL_NAMES.has(event.tool)) {
        throw new Error(`Tool "${event.tool}" is disabled for the "${AGENT_ID}" agent. Use only reply or silent.`)
      }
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
