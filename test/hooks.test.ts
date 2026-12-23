import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { AGENT_GUARD, AGENT_ID, DIRECTIVE, parseToggle } from "../src/index.ts"
import { emitContext, emitPrompt, emitToolBefore, resolveCommands, setupPlugin } from "./harness.ts"

const EVERY_TOOL = [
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
  "skill",
  "execute",
  "reply",
  "silent",
  "mcp_server_tool",
]

describe("context hook", () => {
  it("offers the claude mute agent exactly reply and silent", async () => {
    const harness = await setupPlugin()
    const event = emitContext(harness, AGENT_ID, EVERY_TOOL)

    assert.deepEqual(Object.keys(event.tools).sort(), ["reply", "silent"])
    assert.equal(event.system.length, 1)
    assert.equal(event.system[0].text, AGENT_GUARD)
    assert.ok(!event.system.some((part) => part.text === DIRECTIVE))
  })

  it("leaves other agents their tools and hides the communication tools from them", async () => {
    const harness = await setupPlugin()
    const event = emitContext(harness, "build", EVERY_TOOL)

    const expected = EVERY_TOOL.filter((name) => name !== "reply" && name !== "silent").sort()
    assert.deepEqual(Object.keys(event.tools).sort(), expected)
    assert.deepEqual(event.system, [{ type: "text", text: DIRECTIVE }])
    assert.ok(!event.system.some((part) => part.text === AGENT_GUARD))
  })

  it("only filters tools for the exact claude mute agent id", async () => {
    const harness = await setupPlugin()
    for (const agent of ["claude-mute", "Claude Mute", "claude mute 2", "general"]) {
      const event = emitContext(harness, agent, EVERY_TOOL)
      assert.ok(Object.keys(event.tools).includes("read"), `${agent} keeps its normal tools`)
      assert.ok(!Object.keys(event.tools).includes("reply"), `${agent} does not get reply`)
      assert.ok(!Object.keys(event.tools).includes("silent"), `${agent} does not get silent`)
    }
  })
})

describe("tool execution guard", () => {
  it("blocks any tool other than reply and silent for the claude mute agent", async () => {
    const harness = await setupPlugin()
    assert.doesNotThrow(() => emitToolBefore(harness, AGENT_ID, "reply"))
    assert.doesNotThrow(() => emitToolBefore(harness, AGENT_ID, "silent"))

    for (const tool of ["read", "edit", "write", "shell", "execute", "subagent", "question", "mcp_server_tool"]) {
      assert.throws(
        () => emitToolBefore(harness, AGENT_ID, tool),
        (error: Error) => {
          assert.match(error.message, new RegExp(`Tool "${tool}" is disabled for the "claude mute" agent`))
          assert.match(error.message, /Use only reply or silent/)
          return true
        },
        tool,
      )
    }
  })

  it("does not interfere with other agents", async () => {
    const harness = await setupPlugin()
    for (const tool of ["read", "edit", "write", "shell", "execute", "subagent"]) {
      assert.doesNotThrow(() => emitToolBefore(harness, "build", tool), tool)
    }
  })
})

describe("toggle controls", () => {
  it("are registered as /mute and /unmute", async () => {
    const harness = await setupPlugin()
    const commands = resolveCommands(harness)
    assert.deepEqual(commands.map((command) => command.name), ["mute", "unmute"])
    assert.match(commands[0].description ?? "", /Toggle aggressive token-saving output/)
    assert.match(commands[1].description ?? "", /restore normal output/)
  })

  it("turn the regular-agent directive off and on without touching the claude mute agent", async () => {
    const harness = await setupPlugin()
    const commands = resolveCommands(harness)
    const mute = commands.find((command) => command.name === "mute")!
    const unmute = commands.find((command) => command.name === "unmute")!
    const off = (text: string) => mute.execute({ prompt: { text } })

    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [{ type: "text", text: DIRECTIVE }])

    await off("off")
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [])
    assert.deepEqual(emitContext(harness, AGENT_ID, ["read"]).system, [{ type: "text", text: AGENT_GUARD }])

    await off("") // no argument toggles back on
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [{ type: "text", text: DIRECTIVE }])

    await off("") // toggles off again
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [])

    await off("on")
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [{ type: "text", text: DIRECTIVE }])

    await unmute.execute({ prompt: { text: "" } })
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [])

    await off("on")
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [{ type: "text", text: DIRECTIVE }])
  })

  it("still disables on a `stop mute` prompt", async () => {
    const harness = await setupPlugin()
    emitPrompt(harness, "please stop mute")
    assert.deepEqual(emitContext(harness, "build", ["read"]).system, [])
    assert.deepEqual(emitContext(harness, AGENT_ID, ["read"]).system, [{ type: "text", text: AGENT_GUARD }])
  })
})

describe("parseToggle", () => {
  it("reads explicit on and off words and returns undefined otherwise", () => {
    for (const value of ["on", "ON", "enable", "true", "1", "turn it on please"]) {
      assert.equal(parseToggle(value), true, value)
    }
    for (const value of ["off", "OFF", "disable", "false", "0", "turn it off"]) {
      assert.equal(parseToggle(value), false, value)
    }
    for (const value of ["", "toggle", "maybe", "unmute"]) {
      assert.equal(parseToggle(value), undefined, value)
    }
  })
})
