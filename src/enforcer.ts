export type AuditResult = {
  compliant: boolean
  violations: string[]
  summary: string
}

// Heuristic scan used by the claude_mute_audit tool.
export function auditText(sample: string): AuditResult {
  const violations: string[] = []
  const lines = sample.split("\n")

  if (sample.length > 4000) violations.push("output exceeds 4000 chars")
  if (/^(sure|great|certainly|of course|absolutely|no problem)\b/i.test(sample.trim()))
    violations.push("greeting/acknowledgment opener")
  if (/let me know if|could you|would you like/i.test(sample))
    violations.push("closing offer / hedged language")
  if (lines.some((l) => l.trim().length > 240))
    violations.push("very long lines")

  const compliant = violations.length === 0
  return {
    compliant,
    violations,
    summary: compliant ? "output appears mute-compliant" : violations.join("; "),
  }
}

export function buildReminder(mode: string, enabled = true): string {
  if (!enabled) {
    return "claude-mute is currently disabled. Normal output verbosity applies."
  }
  if (mode === "anthropic") {
    return "claude-mute (anthropic) active: direct, concise output without greetings or filler; keep code and paths verbatim."
  }
  return `claude-mute (${mode}) active: compact output, no filler or tool narration, batch parallel tool calls, keep reasoning concise.`
}
