import type { Info as ToolInfo } from "@opencode/plugin/promise/tool"
import { AGENT_ID, REPLY_TOOL, SILENT_TOOL } from "./agent.ts"

/** Upper bound for one `reply`. Keeps the only user-visible channel short by construction. */
export const MAX_REPLY_CHARACTERS = 2000

/**
 * JSON Schema for `reply`. `text` is optional: omitting it or passing an empty
 * string is a valid, empty response. Unknown fields are rejected.
 */
export const replyInputSchema = {
  type: "object",
  properties: {
    text: {
      type: "string",
      description: "Final user-visible answer. Terse. Omit or leave empty when there is nothing to say.",
      maxLength: MAX_REPLY_CHARACTERS,
    },
  },
  additionalProperties: false,
}

/** JSON Schema for `silent`, which accepts no arguments. */
export const silentInputSchema = {
  type: "object",
  properties: {},
  additionalProperties: false,
}

export type ReplyValidation =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly message: string }

export type SilentValidation = { readonly ok: true } | { readonly ok: false; readonly message: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Short, safe description of an input value for error messages (never echoes content). */
export function describeValue(value: unknown): string {
  if (value === null) return "null"
  if (Array.isArray(value)) return "an array"
  if (typeof value === "undefined") return "nothing"
  return `a ${typeof value}`
}

function quoteField(name: string): string {
  const capped = name.length > 40 ? `${name.slice(0, 40)}...` : name
  return JSON.stringify(capped)
}

function countCharacters(text: string): number {
  return Array.from(text).length
}

/** Validates and normalizes the input of `reply`. Empty and whitespace-only text is allowed. */
export function parseReplyInput(input: unknown): ReplyValidation {
  if (!isRecord(input)) {
    return {
      ok: false,
      message: `reply expects an object such as {"text": "answer"}; received ${describeValue(input)}.`,
    }
  }

  for (const key of Object.keys(input)) {
    if (key !== "text") {
      return { ok: false, message: `reply accepts only the "text" field; unexpected field ${quoteField(key)}.` }
    }
  }

  const raw = input.text
  if (raw === undefined) return { ok: true, text: "" }
  if (typeof raw !== "string") {
    return { ok: false, message: `reply "text" must be a string; received ${describeValue(raw)}.` }
  }

  const text = raw.trim()
  const length = countCharacters(text)
  if (length > MAX_REPLY_CHARACTERS) {
    return {
      ok: false,
      message: `reply text is ${length} characters; the limit is ${MAX_REPLY_CHARACTERS}. Shorten it to what the user needs.`,
    }
  }
  return { ok: true, text }
}

/** Validates the input of `silent`. Missing arguments and `{}` are accepted; anything else is an error. */
export function parseSilentInput(input: unknown): SilentValidation {
  if (input === undefined || input === null) return { ok: true }
  if (!isRecord(input)) {
    return {
      ok: false,
      message: `silent takes no arguments; received ${describeValue(input)}. Call silent with {}.`,
    }
  }
  const keys = Object.keys(input)
  if (keys.length > 0) {
    return {
      ok: false,
      message: `silent takes no arguments; unexpected field ${quoteField(keys[0])}. Call silent with {}.`,
    }
  }
  return { ok: true }
}

/** Both tools exist only for the `claude mute` agent, even if a request ever exposes them elsewhere. */
function assertCommunicationToolOwner(tool: string, agent: string): void {
  if (agent === AGENT_ID) return
  throw new Error(`The "${tool}" tool is reserved for the "${AGENT_ID}" agent and is disabled for agent "${agent}".`)
}

/**
 * `reply` is the agent's only user-visible channel. Its result content is the text the
 * user sees; validation failures throw so OpenCode reports a tool error the model can fix.
 */
export function createReplyTool(): ToolInfo {
  return {
    name: REPLY_TOOL,
    description:
      'Send the user your final answer. Only the "claude mute" agent uses this tool: put every user-visible word in `text` and write nothing outside this call. Terse; no preamble or sign-off; at most 2000 characters. `text` may be empty, but prefer `silent` when there is nothing to say.',
    input: replyInputSchema,
    options: { permission: REPLY_TOOL, codemode: false },
    execute: async (input, context) => {
      assertCommunicationToolOwner(REPLY_TOOL, context.agent)
      const parsed = parseReplyInput(input)
      if (!parsed.ok) throw new Error(parsed.message)
      return {
        content: parsed.text,
        metadata: {
          kind: "reply",
          characters: countCharacters(parsed.text),
          visible: parsed.text.length > 0,
        },
      }
    },
  }
}

/**
 * `silent` ends the turn without user-visible text. It takes no arguments, returns
 * empty content, and marks the result as hidden from the user.
 */
export function createSilentTool(): ToolInfo {
  return {
    name: SILENT_TOOL,
    description:
      'Finish this turn without showing the user any text. Only the "claude mute" agent uses this tool. Call it with no arguments when the result needs no reply, then end the turn.',
    input: silentInputSchema,
    options: { permission: SILENT_TOOL, codemode: false },
    execute: async (input, context) => {
      assertCommunicationToolOwner(SILENT_TOOL, context.agent)
      const parsed = parseSilentInput(input)
      if (!parsed.ok) throw new Error(parsed.message)
      return {
        content: "",
        metadata: { kind: "silent", visible: false },
      }
    },
  }
}
