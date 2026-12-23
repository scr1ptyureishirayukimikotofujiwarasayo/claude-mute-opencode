import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { Agent } from "@opencode/plugin"
import plugin, {
  AGENT_DESCRIPTION,
  AGENT_GUARD,
  AGENT_ID,
  AGENT_NAME,
  AGENT_SYSTEM_PROMPT,
  COMMUNICATION_TOOLS,
} from "../src/index.ts"
import { resolveAgents, setupPlugin } from "./harness.ts"

interface Rule {
  action: string
  resource: string
  effect: "allow" | "deny" | "ask"
}

function matches(pattern: string, value: string): boolean {
  if (pattern === "*") return true
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")
  return new RegExp(`^${escaped}$`).test(value)
}

/** Last matching rule wins, exactly like the OpenCode permission policy. */
function effectiveEffect(rules: readonly Rule[], action: string, resource: string): Rule["effect"] | undefined {
  let effect: Rule["effect"] | undefined
  for (const rule of rules) if (matches(rule.action, action) && matches(rule.resource, resource)) effect = rule.effect
  return effect
}

const TASK_ACTIONS = [
  "read",
  "edit",
  "write",
  "patch",
  "glob",
  "grep",
  "shell",
  "webfetch",
  "websearch",
  "question",
  "subagent",
  "skill",
  "execute",
  "generate_image",
  "external_directory",
  "mcp_server_tool",
  "some_future_tool",
]

describe("claude mute agent registration", () => {
  it("is the only agent the plugin adds", async () => {
    const harness = await setupPlugin()
    const build = structuredClone(Agent.Info.default(Agent.ID.make("build")))
    const agents = resolveAgents(harness, { build })

    assert.deepEqual([...agents.keys()].sort(), ["build", "claude mute"])
    assert.deepEqual(harness.defaultAgentCalls, [], "the default agent must stay untouched")
    assert.deepEqual(agents.get("build"), Agent.Info.default(Agent.ID.make("build")), "existing agents must not be modified")
  })

  it("registers the agent with the exact id and name and a usable mode", async () => {
    const harness = await setupPlugin()
    const agents = resolveAgents(harness)
    const agent = agents.get(AGENT_ID)

    assert.equal(AGENT_ID, "claude mute")
    assert.equal(AGENT_NAME, "claude mute")
    assert.ok(agent, "agent must be registered under the exact id")
    assert.equal(agent.id, "claude mute")
    assert.equal(agent.name, "claude mute", "display name must be exactly `claude mute`")
    assert.equal(agent.description, AGENT_DESCRIPTION)
    assert.equal(agent.mode, "all", "selectable as primary and callable as a subagent")
    assert.equal(agent.hidden, false)
    assert.equal(agent.system, AGENT_SYSTEM_PROMPT)
    assert.equal(harness.agentTransforms.length, 1)
  })

  it("communication tools are exactly reply and silent", () => {
    assert.deepEqual([...COMMUNICATION_TOOLS], ["reply", "silent"])
  })
})

describe("claude mute keeps its general tools", () => {
  it("leaves the default allow-all permission policy in place", async () => {
    const harness = await setupPlugin()
    const agent = resolveAgents(harness).get(AGENT_ID)
    const defaults = Agent.Info.default(Agent.ID.make(AGENT_ID))

    assert.deepEqual(agent.permissions, defaults.permissions, "the plugin must not overwrite permissions")
    assert.ok(
      !agent.permissions.some((rule: Rule) => rule.action === "*" && rule.effect === "deny"),
      "there must be no blanket deny rule",
    )
    assert.ok(
      !agent.permissions.some((rule: Rule) => TASK_ACTIONS.includes(rule.action) && rule.effect === "deny"),
      "no task tool action may be denied",
    )
  })

  it("resolves every task tool action to allow under the agent policy", async () => {
    const harness = await setupPlugin()
    const agent = resolveAgents(harness).get(AGENT_ID)

    for (const action of TASK_ACTIONS) {
      assert.equal(effectiveEffect(agent.permissions, action, "*"), "allow", action)
      assert.equal(effectiveEffect(agent.permissions, action, "some/resource"), "allow", action)
    }
    for (const action of COMMUNICATION_TOOLS) {
      assert.equal(effectiveEffect(agent.permissions, action, "*"), "allow", action)
    }
  })

  it("keeps user-configured permissions and model for an existing claude mute agent", async () => {
    const harness = await setupPlugin()
    const existing = structuredClone(Agent.Info.default(Agent.ID.make(AGENT_ID))) as any
    existing.model = { providerID: "anthropic", id: "claude-sonnet-5-5" }
    existing.permissions = [
      { action: "*", resource: "*", effect: "allow" },
      { action: "shell", resource: "git push *", effect: "deny" },
    ]
    const agents = resolveAgents(harness, { [AGENT_ID]: existing })
    const agent = agents.get(AGENT_ID)

    assert.deepEqual(agent.model, { providerID: "anthropic", id: "claude-sonnet-5-5" })
    assert.deepEqual(agent.permissions, [
      { action: "*", resource: "*", effect: "allow" },
      { action: "shell", resource: "git push *", effect: "deny" },
    ])
    assert.equal(agent.system, AGENT_SYSTEM_PROMPT)
  })
})

describe("claude mute instructions", () => {
  it("separate allowed task tools from user-visible communication", async () => {
    const harness = await setupPlugin()
    const prompt: string = resolveAgents(harness).get(AGENT_ID).system

    assert.match(prompt, /Talking to the user:/)
    assert.match(prompt, /Doing the work:/)
    assert.match(prompt, /talk to the user ONLY by calling `reply` or `silent`/i)
    assert.match(prompt, /Never write ordinary assistant prose as a reply/i)
    assert.match(prompt, /Text outside `reply`\/`silent` is not a valid reply/i)
    assert.match(prompt, /task tools are fully available and expected/i)
    for (const tool of ["read", "edit", "write", "patch", "glob", "grep", "shell", "skill", "subagent"]) {
      assert.ok(prompt.includes(`\`${tool}\``), `prompt lists ${tool} as a task tool`)
    }
    assert.match(prompt, /MCP tools/)
    assert.match(prompt, /not for talking to the user/i)
    assert.match(prompt, /not your reply/i)
  })

  it("demand minimal reasoning, terse replies, no preamble or sign-off", async () => {
    const harness = await setupPlugin()
    const prompt: string = resolveAgents(harness).get(AGENT_ID).system

    assert.match(prompt, /`reply` is the only channel to the user/i)
    assert.match(prompt, /`text` may be empty/i)
    assert.match(prompt, /prefer `silent` when there is nothing to say/i)
    assert.match(prompt, /end the turn at once/i)
    assert.match(prompt, /Terse: the fewest words or characters/i)
    assert.match(prompt, /No preamble/i)
    assert.match(prompt, /sign-off/i)
    assert.match(prompt, /Keep internal reasoning minimal/i)
    assert.match(prompt, /Do not brainstorm, plan aloud, or rehearse/i)
  })

  it("preserve code, path, and warning fidelity", async () => {
    const harness = await setupPlugin()
    const prompt: string = resolveAgents(harness).get(AGENT_ID).system

    assert.match(prompt, /only the code, diff, or command/i)
    assert.match(prompt, /Preserve identifiers, paths, commands, code, errors, numbers, and URLs verbatim/i)
    assert.match(prompt, /Security or data-loss warnings: always give them/i)
    assert.match(prompt, /Never drop a necessary warning to save tokens/i)
  })

  it("ship a guard that repeats the task-tool and communication split", () => {
    assert.match(AGENT_GUARD, /Talk to the user only through the reply and silent tools/i)
    assert.match(AGENT_GUARD, /never write ordinary assistant prose as a reply/i)
    assert.match(AGENT_GUARD, /Task tools \(files, shell, search, web, MCP, and the others offered\) are allowed and expected/i)
    assert.match(AGENT_GUARD, /not a way to talk to the user/i)
    assert.match(AGENT_GUARD, /Minimal internal reasoning/i)
    assert.match(AGENT_GUARD, /no preamble or sign-off/i)
    assert.match(AGENT_GUARD, /Keep code, paths, commands, errors, and necessary safety warnings exact and complete/i)
  })
})

describe("plugin identity", () => {
  it("keeps the claude-mute plugin id", () => {
    assert.equal(plugin.id, "claude-mute")
    assert.equal(typeof plugin.setup, "function")
  })
})
