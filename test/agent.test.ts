import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { Agent } from "@opencode/plugin"
import plugin, {
  AGENT_DESCRIPTION,
  AGENT_GUARD,
  AGENT_ID,
  AGENT_NAME,
  AGENT_PERMISSION_RULES,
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

describe("claude mute instructions", () => {
  it("demand minimal reasoning, terse replies, no preamble or sign-off", async () => {
    const harness = await setupPlugin()
    const agent = resolveAgents(harness).get(AGENT_ID)
    const prompt: string = agent.system

    assert.match(prompt, /only tools you can use are `reply` and `silent`/i)
    assert.match(prompt, /Every other tool is disabled/i)
    assert.match(prompt, /Never write user-visible text outside a tool call/i)
    assert.match(prompt, /`reply` is the only channel to the user/i)
    assert.match(prompt, /`text` may be empty/i)
    assert.match(prompt, /Prefer `silent` over an empty `reply`/i)
    assert.match(prompt, /end the turn at once/i)
    assert.match(prompt, /Terse: the fewest words or characters/i)
    assert.match(prompt, /No preamble/i)
    assert.match(prompt, /sign-off/i)
    assert.match(prompt, /Keep internal reasoning minimal/i)
    assert.match(prompt, /never brainstorm, plan, or rehearse/i)
  })

  it("ship a guard that repeats the two-tool and terseness contract", () => {
    assert.match(AGENT_GUARD, /only by calling reply or silent/i)
    assert.match(AGENT_GUARD, /every other tool is disabled/i)
    assert.match(AGENT_GUARD, /never write text outside a tool call/i)
    assert.match(AGENT_GUARD, /Minimal reasoning/i)
    assert.match(AGENT_GUARD, /no preamble, no sign-off/i)
    assert.match(AGENT_GUARD, /stop once reply or silent has delivered the result/i)
  })
})

describe("claude mute permissions", () => {
  it("deny every action first and allow only reply and silent after it", async () => {
    const harness = await setupPlugin()
    const agent = resolveAgents(harness).get(AGENT_ID)

    assert.deepEqual(agent.permissions, [
      { action: "*", resource: "*", effect: "deny" },
      { action: "reply", resource: "*", effect: "allow" },
      { action: "silent", resource: "*", effect: "allow" },
    ])
    assert.deepEqual(agent.permissions, AGENT_PERMISSION_RULES.map((rule) => ({ ...rule })))

    const allowed = agent.permissions.filter((rule: Rule) => rule.effect !== "deny").map((rule: Rule) => rule.action)
    assert.deepEqual(allowed, ["reply", "silent"], "the only allow rules must name the two communication tools")
  })

  it("block all other actions under the real base policy", async () => {
    const harness = await setupPlugin()
    const agent = resolveAgents(harness).get(AGENT_ID)
    const policy: Rule[] = [...Agent.Info.default(Agent.ID.make(AGENT_ID)).permissions, ...agent.permissions]

    for (const action of ["reply", "silent"]) {
      assert.equal(effectiveEffect(policy, action, "*"), "allow", action)
    }

    const blocked = [
      "read",
      "edit",
      "write",
      "patch",
      "glob",
      "grep",
      "shell",
      "bash",
      "webfetch",
      "websearch",
      "question",
      "subagent",
      "task",
      "skill",
      "execute",
      "external_directory",
      "generate_image",
      "lsp",
      "todo",
      "mcp_server_tool",
      "some_future_tool",
    ]
    for (const action of blocked) {
      assert.equal(effectiveEffect(policy, action, "*"), "deny", action)
      assert.equal(effectiveEffect(policy, action, "some/resource"), "deny", action)
    }
    assert.equal(effectiveEffect(policy, "read", ".env"), "deny")
  })
})

describe("plugin identity", () => {
  it("keeps the claude-mute plugin id", () => {
    assert.equal(plugin.id, "claude-mute")
    assert.equal(typeof plugin.setup, "function")
  })
})
