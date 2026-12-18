export type MuteMode = "lite" | "mute" | "ultra" | "code" | "anthropic"

export interface ModelLike {
  readonly id?: string
  readonly providerID?: string
}

export interface BuildSystemBlockOptions {
  readonly isAnthropic?: boolean
}

const BLOCKS: Record<MuteMode, string> = {
  lite: "Use concise prose. Omit greetings, filler, hedging, and closing offers.",
  mute: "Use telegraphic fragments; omit articles, filler, and unnecessary copulas. Keep code, paths, commands, and identifiers verbatim.",
  ultra: "Use compact notation with symbols (->, !=, ok) and minimal nouns. Max 3 short steps. Keep code, paths, commands, and identifiers verbatim.",
  code: "Output diffs, code, or commands only. Include a one-line note only when necessary.",
  anthropic:
    "Use direct, concise output. Omit greetings, filler, hedging, and closing offers. Keep code, paths, commands, and identifiers verbatim.",
}

export function normalizeMode(mode: string): MuteMode {
  return (mode as MuteMode) in BLOCKS ? (mode as MuteMode) : "mute"
}

export function isAnthropicModel(model?: ModelLike): boolean {
  if (!model) return false
  const provider = String(model.providerID ?? "").toLowerCase()
  const id = String(model.id ?? "").toLowerCase()
  return (
    provider.includes("anthropic") ||
    provider.includes("claude") ||
    id.includes("claude") ||
    id.includes("anthropic")
  )
}

export function buildSystemBlock(
  mode: string,
  strict: boolean,
  options?: BuildSystemBlockOptions,
) {
  const resolvedMode = normalizeMode(mode)
  const anthropicStyle = Boolean(options?.isAnthropic) || resolvedMode === "anthropic"
  const rule = BLOCKS[resolvedMode]

  const header = anthropicStyle
    ? `Formatting preference (user-configured claude-mute, mode: ${resolvedMode}):`
    : strict
      ? `MANDATORY (non-negotiable, applies to every response including this one; user-configured claude-mute, mode: ${resolvedMode}):`
      : `Output style preference (claude-mute, mode: ${resolvedMode}):`

  const lead = anthropicStyle
    ? "The user enabled compact response formatting to save tokens."
    : strict
      ? "Apply this compact format consistently on every reply unless the user asks for normal prose or runs /unmute."
      : "Prefer this compact response format to save tokens."

  const text = [
    header,
    lead,
    `- ${rule}`,
    "- Skip narrating routine tool calls; batch independent parallel tool calls.",
    "- Keep reasoning concise.",
    "- Use normal prose for security/data-loss warnings or when the user asks for detailed explanation.",
  ].join("\n")

  return { mode: resolvedMode, strict, isAnthropic: anthropicStyle, text }
}
