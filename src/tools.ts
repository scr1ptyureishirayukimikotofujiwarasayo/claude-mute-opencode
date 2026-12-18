import { auditText, buildReminder } from "./enforcer"
import { buildSystemBlock } from "./system-prompt"

export type MuteState = {
  mode: string
  strict: boolean
  enabled: boolean
}

// The transform callback's editor has this shape; @opencode/plugin does not
// re-export ToolEditor from its main entry, so we type it structurally.
interface ToolEditor {
  namespace(namespace: { name: string; description: string }): void
  add(tool: {
    name: string
    description: string
    input: { type: "object"; properties: Record<string, unknown>; required?: string[]; additionalProperties: boolean }
    options: { namespace: string; codemode: boolean }
    execute: (input: unknown, context?: unknown) => Promise<{ content: string }>
  }): void
}

export function registerTools(editor: ToolEditor, getState: () => MuteState) {
  editor.namespace({
    name: "claude_mute",
    description: "Helpers for inspecting and checking concise-output formatting preferences.",
  })

  editor.add({
    name: "audit",
    description:
      "Check a text sample against concise-output style heuristics and return any verbosity findings.",
    input: {
      type: "object",
      properties: { sample: { type: "string" } },
      required: ["sample"],
      additionalProperties: false,
    },
    options: { namespace: "claude_mute", codemode: true },
    execute: async (input: unknown) => {
      const sample = (input as { sample?: string }).sample ?? ""
      return { content: JSON.stringify(auditText(sample)) }
    },
  })

  editor.add({
    name: "remind",
    description:
      "Return the current claude-mute mode, enabled status, and concise-output style summary.",
    input: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    options: { namespace: "claude_mute", codemode: true },
    execute: async () => {
      const state = getState()
      return {
        content: `${buildReminder(state.mode, state.enabled)}\nenabled=${state.enabled} strict=${state.strict}`,
      }
    },
  })

  editor.add({
    name: "enforce",
    description:
      "Return the active claude-mute concise-output formatting guidelines for the current mode.",
    input: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    options: { namespace: "claude_mute", codemode: true },
    execute: async () => {
      const state = getState()
      if (!state.enabled) {
        return { content: "claude-mute is currently disabled." }
      }
      return { content: buildSystemBlock(state.mode, state.strict).text }
    },
  })
}
