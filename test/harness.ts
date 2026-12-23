import { Agent } from "@opencode/plugin"
import plugin from "../src/index.ts"

export type HookCallback = (event: any) => unknown
export type TransformCallback = (editor: any) => void

export interface CommandDefinition {
  name: string
  description?: string
  execute: (input: any) => Promise<void> | void
}

export interface Harness {
  agentTransforms: TransformCallback[]
  toolTransforms: TransformCallback[]
  commandTransforms: TransformCallback[]
  hooks: Map<string, HookCallback[]>
  commands: CommandDefinition[]
  defaultAgentCalls: Array<string | undefined>
}

/**
 * Runs the real plugin `setup` against a minimal stand-in for the OpenCode plugin
 * context and records every registration it makes.
 */
export async function setupPlugin(): Promise<Harness> {
  const harness: Harness = {
    agentTransforms: [],
    toolTransforms: [],
    commandTransforms: [],
    hooks: new Map(),
    commands: [],
    defaultAgentCalls: [],
  }
  const registration = { dispose: async () => {} }
  const hook = async (name: string, callback: HookCallback) => {
    const list = harness.hooks.get(name) ?? []
    list.push(callback)
    harness.hooks.set(name, list)
    return registration
  }

  const context = {
    agent: {
      transform: async (callback: TransformCallback) => {
        harness.agentTransforms.push(callback)
        return registration
      },
    },
    tool: {
      transform: async (callback: TransformCallback) => {
        harness.toolTransforms.push(callback)
        return registration
      },
      hook,
    },
    session: { hook },
    command: {
      transform: async (callback: TransformCallback) => {
        harness.commandTransforms.push(callback)
        return registration
      },
    },
  }

  await plugin.setup(context as unknown as Parameters<typeof plugin.setup>[0])
  return harness
}

/** Applies the registered agent transforms to a fresh editor preloaded with `initial`. */
export function resolveAgents(harness: Harness, initial: Record<string, any> = {}): Map<string, any> {
  const agents = new Map<string, any>(Object.entries(initial))
  const editor = {
    list: () => [...agents.values()],
    get: (id: string) => agents.get(id),
    default: (id: string | undefined) => {
      harness.defaultAgentCalls.push(id)
    },
    update: (id: string, apply: (agent: any) => void) => {
      const current = agents.get(id) ?? Agent.Info.default(Agent.ID.make(id))
      if (!agents.has(id)) agents.set(id, current)
      apply(current)
      current.id = id
    },
    remove: (id: string) => {
      agents.delete(id)
    },
  }
  for (const transform of harness.agentTransforms) transform(editor)
  return agents
}

/** Applies the registered tool transforms and returns the tools they add. */
export function resolveTools(harness: Harness): any[] {
  const tools: any[] = []
  const editor = {
    list: () => tools,
    get: (id: string) => tools.find((tool) => tool.name === id),
    namespace: () => {},
    add: (tool: any) => {
      tools.push(tool)
    },
    update: () => {},
    remove: () => {},
  }
  for (const transform of harness.toolTransforms) transform(editor)
  return tools
}

/** Applies the registered command transforms and returns the commands they add. */
export function resolveCommands(harness: Harness): CommandDefinition[] {
  const editor = {
    add: (definition: CommandDefinition) => {
      harness.commands.push(definition)
    },
  }
  for (const transform of harness.commandTransforms) transform(editor)
  return harness.commands
}

const toolDefinition = (name: string) => ({ description: `${name} tool`, input: { type: "object", properties: {} } })

/** Emits a `context` session hook event for `agent` with the given visible tool names. */
export function emitContext(harness: Harness, agent: string, toolNames: string[]) {
  const event = {
    agent,
    sessionID: "ses_test",
    system: [] as Array<{ type: string; text: string }>,
    tools: Object.fromEntries(toolNames.map((name) => [name, toolDefinition(name)])) as Record<
      string,
      { description: string; input: object }
    >,
    messages: [],
    options: {},
  }
  for (const callback of harness.hooks.get("context") ?? []) callback(event)
  return event
}

/** Emits a `prompt` session hook event. */
export function emitPrompt(harness: Harness, text: string) {
  for (const callback of harness.hooks.get("prompt") ?? []) {
    callback({
      sessionID: "ses_test",
      messageID: "msg_test",
      prompt: { text },
      delivery: "steer",
    })
  }
}

/** Emits a tool `execute.before` event. Throws when a registered hook rejects the call. */
export function emitToolBefore(harness: Harness, agent: string, tool: string) {
  for (const callback of harness.hooks.get("execute.before") ?? []) {
    callback({
      tool,
      agent,
      sessionID: "ses_test",
      messageID: "msg_test",
      id: "call_test",
      codemode: false,
      input: {},
    })
  }
}
