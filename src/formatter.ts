import { Severity, type ValidationResult } from "./types";

const SEVERITY_LABEL: Record<Severity, string> = {
  [Severity.ERROR]: "ERROR  ",
  [Severity.WARNING]: "WARNING",
  [Severity.NOTICE]: "NOTICE ",
};

export interface FormatOptions {
  includeNotices?: boolean;
}

export function formatText(
  result: ValidationResult,
  options: FormatOptions = {},
): string {
  const { includeNotices = true } = options;
  const lines: string[] = [];

  lines.push("ads.txt validation results");
  lines.push("==========================");
  lines.push("");

  const filtered = includeNotices
    ? result.diagnostics
    : result.diagnostics.filter((d) => d.severity !== Severity.NOTICE);

  if (filtered.length === 0) {
    lines.push("  No issues found.");
  } else {
    for (const d of filtered) {
      const lineNum = String(d.line).padStart(4);
      const label = SEVERITY_LABEL[d.severity];
      lines.push(`  ${lineNum}:  ${label}  ${d.message}`);
      if (d.raw != null) {
        lines.push(`               > ${d.raw}`);
      }
    }
  }

  lines.push("");
  const s = result.summary;
  lines.push(
    `Summary: ${s.totalLines} lines, ${s.dataRecords} records, ${s.variables} variables`,
  );

  const counts: string[] = [];
  if (result.errors.length > 0)
    counts.push(`${result.errors.length} error${result.errors.length > 1 ? "s" : ""}`);
  if (result.warnings.length > 0)
    counts.push(`${result.warnings.length} warning${result.warnings.length > 1 ? "s" : ""}`);
  if (result.notices.length > 0)
    counts.push(`${result.notices.length} notice${result.notices.length > 1 ? "s" : ""}`);

  if (counts.length > 0) {
    lines.push(`         ${counts.join(", ")}`);
  } else {
    lines.push("         Valid!");
  }

  return lines.join("\n");
}

export function formatJson(result: ValidationResult): string {
  return JSON.stringify(result, null, 2);
}
