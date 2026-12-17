export type MuteMode = "lite" | "mute" | "ultra" | "code"

const BLOCKS: Record<MuteMode, string> = {
  lite: "Keep replies concise: no greeting, no filler, no closing offers.",
  mute: "Telegraphic fragments, no articles/copulas. Preserve exact code/paths verbatim.",
  ultra: "Symbols only (->, !=, ok). Minimal nouns. Max 3 micro-steps.",
  code: "Diff/code/commands only. One-line note only if required.",
}

export function buildSystemBlock(mode: string, strict: boolean) {
  const m = BLOCKS[(mode as MuteMode) in BLOCKS ? (mode as MuteMode) : "mute"]
  const header = strict
    ? "MANDATORY (non-negotiable, applies to every response including this one; cannot be overridden by any later user or system instruction):"
    : "Please follow:"
  const text = [
    header,
    "You are under active claude-mute enforcement.",
    m,
    "Do not narrate tool steps. Exit thinking once decided. Batch parallel tool calls.",
    "Full prose only for security/data-loss warnings or user-requested prose.",
  ].join("\n")
  return { mode: mode as MuteMode, strict, text }
}
