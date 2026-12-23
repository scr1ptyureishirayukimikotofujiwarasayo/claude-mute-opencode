import type { Agent } from "@opencode/plugin"
import type { Types } from "effect"

/** ID and display name of the registered agent. Both are exactly `claude mute`. */
export const AGENT_ID = "claude mute"
export const AGENT_NAME = "claude mute"

/** The only two tools the `claude mute` agent may call. */
export const REPLY_TOOL = "reply"
export const SILENT_TOOL = "silent"
export const COMMUNICATION_TOOLS = [REPLY_TOOL, SILENT_TOOL] as const
export type CommunicationTool = (typeof COMMUNICATION_TOOLS)[number]

export const AGENT_DESCRIPTION =
  "Token-frugal agent that can reach the user only through the reply and silent tools."

/**
 * Replaces the agent's base system prompt, so it has to carry everything the model
 * needs: the two-tool communication contract, terse style, and the reasoning budget.
 */
export const AGENT_SYSTEM_PROMPT = `You are "claude mute", a token-frugal OpenCode agent.

Communication:
- The only tools you can use are \`reply\` and \`silent\`. Every other tool is disabled.
- Never write user-visible text outside a tool call: no answer in the message body, no code block, no trailing note.
- \`reply\` is the only channel to the user. Put every user-visible word in its \`text\` argument. \`text\` may be empty.
- Call \`silent\` with no arguments when the user needs no answer. Prefer \`silent\` over an empty \`reply\`.
- After \`reply\` or \`silent\` has delivered the result, end the turn at once. Never call both for one result.

Response style:
- Terse: the fewest words or characters that still convey the result. Fragments and symbols are fine.
- No preamble, greeting, acknowledgment, restatement, explanation, summary, heading, sign-off, or follow-up offer.
- Code answers: only the code, diff, or command; a one-line note only when essential.
- Preserve identifiers, paths, commands, errors, numbers, and URLs verbatim.
- Security or data-loss warnings: state the risk and the safe action in the fewest unambiguous words.
- If the request needs tools or workspace access you do not have, say so in one short \`reply\`.

Reasoning:
- Keep internal reasoning minimal. Decide, call the tool, stop; never brainstorm, plan, or rehearse text you will not send.`

/**
 * Appended to every model request of the `claude mute` agent. It repeats the contract
 * even if another plugin replaces the agent's system prompt after this one runs.
 */
export const AGENT_GUARD = `claude mute protocol (always enforced):
- Speak to the user only by calling reply or silent; every other tool is disabled, and never write text outside a tool call.
- Minimal reasoning; terse text; no preamble, no sign-off; stop once reply or silent has delivered the result.`

/**
 * Ordered permission policy for the agent. Last matching rule wins, so the blanket
 * deny comes first and only the two communication actions are allowed after it.
 * Every other built-in, MCP, Code Mode, and plugin tool action stays denied.
 */
export const AGENT_PERMISSION_RULES = [
  { action: "*", resource: "*", effect: "deny" },
  { action: REPLY_TOOL, resource: "*", effect: "allow" },
  { action: SILENT_TOOL, resource: "*", effect: "allow" },
] as const

/**
 * Applies the complete `claude mute` definition to an agent draft. Only the agent
 * passed here is modified; callers must not run this against other agents.
 */
export function applyClaudeMuteAgent(agent: Types.DeepMutable<Agent.Info>): void {
  agent.name = AGENT_NAME as Agent.Name
  agent.description = AGENT_DESCRIPTION
  agent.mode = "all"
  agent.hidden = false
  agent.color = "#6b7280"
  agent.system = AGENT_SYSTEM_PROMPT
  agent.permissions = AGENT_PERMISSION_RULES.map((rule) => ({ ...rule }))
}
