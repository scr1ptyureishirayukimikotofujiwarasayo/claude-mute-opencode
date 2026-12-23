import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  AGENT_ID,
  COMMUNICATION_TOOLS,
  MAX_REPLY_CHARACTERS,
  parseReplyInput,
  parseSilentInput,
  replyInputSchema,
  silentInputSchema,
} from "../src/index.ts"
import { resolveTools, setupPlugin } from "./harness.ts"

const context = { agent: AGENT_ID } as never
const otherAgentContext = { agent: "build" } as never

async function registeredTools() {
  const harness = await setupPlugin()
  const tools = resolveTools(harness)
  const reply = tools.find((tool) => tool.name === "reply")
  const silent = tools.find((tool) => tool.name === "silent")
  assert.ok(reply, "reply tool must be registered")
  assert.ok(silent, "silent tool must be registered")
  return { harness, tools, reply, silent }
}

describe("tool registration", () => {
  it("registers exactly reply and silent, owned by the claude mute agent", async () => {
    const { harness, tools } = await registeredTools()

    assert.equal(harness.toolTransforms.length, 1)
    assert.deepEqual(tools.map((tool) => tool.name), [...COMMUNICATION_TOOLS])
    for (const tool of tools) {
      assert.equal(tool.options.permission, tool.name, `${tool.name} uses its name as the permission action`)
      assert.equal(tool.options.codemode, false, `${tool.name} is offered as a direct tool`)
      assert.equal(typeof tool.execute, "function")
      assert.match(tool.description, /"claude mute" agent/)
    }
    assert.match(tools[0].description, /Terse; no preamble or sign-off/i)
    assert.match(tools[0].description, /`text` may be empty/)
    assert.match(tools[1].description, /without showing the user any text/i)
    assert.match(tools[1].description, /no arguments/)
  })

  it("publishes strict input schemas", () => {
    assert.equal(replyInputSchema.type, "object")
    assert.equal(replyInputSchema.additionalProperties, false)
    assert.deepEqual(Object.keys(replyInputSchema.properties), ["text"])
    assert.equal(replyInputSchema.properties.text.type, "string")
    assert.equal(replyInputSchema.properties.text.maxLength, MAX_REPLY_CHARACTERS)
    assert.equal(MAX_REPLY_CHARACTERS, 2000)

    assert.deepEqual(silentInputSchema, { type: "object", properties: {}, additionalProperties: false })
  })

  it("refuses to run for any agent other than claude mute", async () => {
    const { reply, silent } = await registeredTools()
    await assert.rejects(
      () => reply.execute({ text: "hi" }, otherAgentContext),
      /The "reply" tool is reserved for the "claude mute" agent and is disabled for agent "build"/,
    )
    await assert.rejects(
      () => silent.execute({}, otherAgentContext),
      /The "silent" tool is reserved for the "claude mute" agent and is disabled for agent "build"/,
    )
  })
})

describe("reply tool", () => {
  it("returns the trimmed text as the user-visible content", async () => {
    const { reply } = await registeredTools()
    const result = await reply.execute({ text: "  done  " }, context)
    assert.deepEqual(result, {
      content: "done",
      metadata: { kind: "reply", characters: 4, visible: true },
    })
  })

  it("preserves inner whitespace and line breaks", async () => {
    const { reply } = await registeredTools()
    const result = await reply.execute({ text: "  a\n  b  " }, context)
    assert.equal(result.content, "a\n  b")
  })

  it("accepts a missing or empty text as a minimal empty reply", async () => {
    const { reply } = await registeredTools()
    const empty = { content: "", metadata: { kind: "reply", characters: 0, visible: false } }
    assert.deepEqual(await reply.execute({}, context), empty)
    assert.deepEqual(await reply.execute({ text: "" }, context), empty)
    assert.deepEqual(await reply.execute({ text: "   \n\t" }, context), empty)
    assert.deepEqual(parseReplyInput({}), { ok: true, text: "" })
  })

  it("allows exactly the maximum length, counted in characters rather than UTF-16 units", async () => {
    const { reply } = await registeredTools()
    const ascii = await reply.execute({ text: "x".repeat(MAX_REPLY_CHARACTERS) }, context)
    assert.equal(ascii.content.length, MAX_REPLY_CHARACTERS)

    const emoji = await reply.execute({ text: "😀".repeat(MAX_REPLY_CHARACTERS) }, context)
    assert.equal([...emoji.content].length, MAX_REPLY_CHARACTERS)
    assert.ok(emoji.content.length > MAX_REPLY_CHARACTERS, "UTF-16 length exceeds the character limit")
  })

  it("rejects overlong text with a useful error", async () => {
    const { reply } = await registeredTools()
    await assert.rejects(
      () => reply.execute({ text: "x".repeat(MAX_REPLY_CHARACTERS + 1) }, context),
      (error: Error) => {
        assert.match(error.message, new RegExp(`is ${MAX_REPLY_CHARACTERS + 1} characters`))
        assert.match(error.message, new RegExp(`limit is ${MAX_REPLY_CHARACTERS}`))
        assert.match(error.message, /Shorten it/)
        return true
      },
    )
  })

  it("rejects malformed input with a useful error", async () => {
    const { reply } = await registeredTools()
    const cases: Array<[unknown, RegExp]> = [
      [{ text: 42 }, /"text" must be a string; received a number/],
      [{ text: null }, /"text" must be a string; received null/],
      [{ text: ["a"] }, /"text" must be a string; received an array/],
      [{ text: "hi", extra: true }, /only the "text" field; unexpected field "extra"/],
      ["hi", /reply expects an object .*received a string/],
      [[], /reply expects an object .*received an array/],
      [null, /reply expects an object .*received null/],
      [undefined, /reply expects an object .*received nothing/],
    ]
    for (const [input, pattern] of cases) {
      await assert.rejects(() => reply.execute(input, context), pattern, JSON.stringify(input) ?? "undefined")
    }
  })

  it("does not echo long unknown field names back in full", async () => {
    const { reply } = await registeredTools()
    const longField = "z".repeat(200)
    await assert.rejects(
      () => reply.execute({ [longField]: 1 }, context),
      (error: Error) => {
        assert.match(error.message, /unexpected field "z{40}\.\.\."/)
        assert.ok(!error.message.includes(longField))
        return true
      },
    )
  })
})

describe("silent tool", () => {
  it("finishes with no user-visible content", async () => {
    const { silent } = await registeredTools()
    const expected = { content: "", metadata: { kind: "silent", visible: false } }
    assert.deepEqual(await silent.execute({}, context), expected)
    assert.deepEqual(await silent.execute(undefined, context), expected)
    assert.deepEqual(await silent.execute(null, context), expected)
    assert.deepEqual(parseSilentInput({}), { ok: true })
  })

  it("rejects arguments with a useful error", async () => {
    const { silent } = await registeredTools()
    await assert.rejects(
      () => silent.execute({ text: "hello" }, context),
      /silent takes no arguments; unexpected field "text"\. Call silent with \{\}\./,
    )
    await assert.rejects(
      () => silent.execute({ a: 1, b: 2 }, context),
      /silent takes no arguments; unexpected field "a"\. Call silent with \{\}\./,
    )
    await assert.rejects(() => silent.execute(["x"], context), /silent takes no arguments; received an array/)
    await assert.rejects(() => silent.execute("x", context), /silent takes no arguments; received a string/)
    await assert.rejects(() => silent.execute(1, context), /silent takes no arguments; received a number/)
  })
})
