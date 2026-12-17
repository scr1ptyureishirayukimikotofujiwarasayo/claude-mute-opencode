import { auditText, buildReminder } from "./enforcer"

type Options = { mode: string; strict: boolean }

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

export function registerTools(editor: ToolEditor, options: Options) {
  editor.namespace({
    name: "claude_mute",
    description: "Tools that enforce the claude-mute output-compression skill.",
  })

  editor.add({
    name: "audit",
    description:
      "Audit a text sample for claude-mute compliance. Returns violations so the model can self-correct verbosity immediately.",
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
      "Return the current claude-mute mode and a re-pin directive. Call whenever unsure whether the rule is active.",
    input: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    options: { namespace: "claude_mute", codemode: true },
    execute: async () => ({
      content: `${buildReminder(options.mode)}\nstrict=${options.strict}`,
    }),
  })

  editor.add({
    name: "enforce",
    description:
      "Return the full mandatory enforcement block to re-inject into the model's own output posture. Call to force re-compliance.",
    input: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    options: { namespace: "claude_mute", codemode: true },
    execute: async () => ({
      content:
        "Re-assert claude-mute now: compress all subsequent output and reasoning. No filler, no narration, batch tools, stop thinking when decided.",
    }),
  })
}
