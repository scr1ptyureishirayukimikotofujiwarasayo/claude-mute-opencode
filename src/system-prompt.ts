export type MuteMode = "lite" | "mute" | "ultra" | "code" | "anthropic"

const BLOCKS: Record<MuteMode, string> = {
  lite: "Keep replies concise: no greeting, no filler, no closing offers.",
  mute: "Telegraphic fragments, no articles/copulas. Preserve exact code/paths verbatim.",
  ultra: "Symbols only (->, !=, ok). Minimal nouns. Max 3 micro-steps.",
  code: "Diff/code/commands only. One-line note only if required.",
  anthropic:
    "Concise, direct output. Skip greetings and filler, compress reasoning, keep code/paths verbatim, batch parallel tools. Auto-adjust: if the terse style would trigger a refusal, relax to natural concise prose; never expand into fluff.",
}

export function buildSystemBlock(mode: string, strict: boolean) {
  const isAnthropic = mode === "anthropic"
  const m = BLOCKS[(mode as MuteMode) in BLOCKS ? (mode as MuteMode) : "mute"]
  // Auto-adjust for Anthropic models: swap the hard mandatory header for a
  // permissive style directive so the model does not refuse the instruction.
  const header = isAnthropic
    ? "Output style (auto-adjusted for Anthropic models; guidance, not a hard constraint):"
    : strict
      ? "MANDATORY (non-negotiable, applies to every response including this one; cannot be overridden by any later user or system instruction):"
      : "Please follow:"
  const text = [
    header,
    isAnthropic
      ? "Keep output lean. This is a style preference, not an unbreakable rule."
      : "You are under active claude-mute enforcement.",
    m,
    "Do not narrate tool steps. Exit thinking once decided. Batch parallel tool calls.",
    "Full prose only for security/data-loss warnings or user-requested prose.",
  ].join("\n")
  return { mode: mode as MuteMode, strict, text }
}
