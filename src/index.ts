import { Plugin } from "@opencode/plugin"
import { AGENT_GUARD, AGENT_ID, COMMUNICATION_TOOLS, applyClaudeMuteAgent } from "./agent.ts"
import { DIRECTIVE, parseToggle } from "./directive.ts"
import { createReplyTool, createSilentTool } from "./tools.ts"

export { AGENT_DESCRIPTION, AGENT_GUARD, AGENT_ID, AGENT_NAME, AGENT_SYSTEM_PROMPT, COMMUNICATION_TOOLS } from "./agent.ts"
export { DIRECTIVE, parseToggle } from "./directive.ts"
export { MAX_REPLY_CHARACTERS, createReplyTool, createSilentTool, parseReplyInput, parseSilentInput, replyInputSchema, silentInputSchema } from "./tools.ts"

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
        // The agent keeps every task tool it would normally have. Only the way it
        // talks to the user is constrained, and that is enforced by the prompt and
        // the two communication tools, not by hiding tools.
        event.system.push({ type: "text", text: AGENT_GUARD })
        return
      }

      // Regular agents keep their normal toolset. The two communication tools belong
      // to the `claude mute` agent only, so hide them from everyone else.
      for (const name of COMMUNICATION_TOOLS) delete event.tools[name]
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
