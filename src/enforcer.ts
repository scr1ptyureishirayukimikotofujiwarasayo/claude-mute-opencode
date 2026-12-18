export type AuditResult = {
  compliant: boolean
  violations: string[]
  summary: string
}

// Heuristic scan used by the mute_audit tool. Verbose heuristics only; the real
// enforcement lives in the injected system block, not in these heuristics.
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

export function buildReminder(mode: string): string {
  if (mode === "anthropic")
    return "claude-mute (anthropic) active: keep output lean; if terse style would cause a refusal, relax to concise prose. No fluff."
  return `claude-mute (${mode}) still active. Re-pin: terse output, no filler, no narration, batch tools, stop thinking when decided.`
}
