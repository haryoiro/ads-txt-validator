import {
  Severity,
  VariableName,
  type Diagnostic,
  type ParseResult,
  type ValidationResult,
} from "./types";

const DOMAIN_PATTERN = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

const VALID_VARIABLE_NAMES = new Set(Object.values(VariableName) as string[]);

const DOMAIN_VARIABLES = new Set([
  VariableName.SUBDOMAIN,
  VariableName.OWNERDOMAIN,
  VariableName.MANAGERDOMAIN,
  VariableName.INVENTORYPARTNERDOMAIN,
]);

function isValidDomain(value: string): boolean {
  return DOMAIN_PATTERN.test(value);
}

export function validate(parsed: ParseResult): ValidationResult {
  const diagnostics: Diagnostic[] = [];

  // --- Validate invalid lines ---
  for (const line of parsed.lines) {
    if (line.type === "invalid") {
      diagnostics.push({
        severity: Severity.ERROR,
        line: line.line,
        message: `Malformed line: ${line.reason}`,
        raw: line.raw,
      });
    }
  }

  // --- Validate data records ---
  const seen = new Map<string, number>();

  for (const rec of parsed.records) {
    // Domain validation
    if (!isValidDomain(rec.domain)) {
      diagnostics.push({
        severity: Severity.ERROR,
        line: rec.line,
        message: `Invalid domain: '${rec.domain}'`,
        raw: rec.raw,
      });
    }

    // Account ID
    if (rec.publisherAccountId === "") {
      diagnostics.push({
        severity: Severity.ERROR,
        line: rec.line,
        message: "Missing publisher account ID",
        raw: rec.raw,
      });
    }

    // Account type
    const upperType = rec.accountType.toUpperCase();
    if (upperType !== "DIRECT" && upperType !== "RESELLER") {
      diagnostics.push({
        severity: Severity.ERROR,
        line: rec.line,
        message: `Invalid account type: '${rec.accountType}'. Must be DIRECT or RESELLER`,
        raw: rec.raw,
      });
    } else if (rec.accountType !== upperType) {
      diagnostics.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Account type '${rec.accountType}' should be uppercase: '${upperType}'`,
        raw: rec.raw,
      });
    }

    // Domain casing notice
    if (rec.domain !== rec.domain.toLowerCase() && isValidDomain(rec.domain)) {
      diagnostics.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Domain '${rec.domain}' contains uppercase characters; domains are case-insensitive`,
        raw: rec.raw,
      });
    }

    // Duplicate detection
    const key = `${rec.domain.toLowerCase()}|${rec.publisherAccountId}|${upperType}`;
    const firstLine = seen.get(key);
    if (firstLine != null) {
      diagnostics.push({
        severity: Severity.WARNING,
        line: rec.line,
        message: `Duplicate record: matches line ${firstLine}`,
        raw: rec.raw,
      });
    } else {
      seen.set(key, rec.line);
    }
  }

  // --- Validate variables ---
  let ownerDomainCount = 0;

  for (const v of parsed.variables) {
    // Unknown variable
    if (!VALID_VARIABLE_NAMES.has(v.name)) {
      diagnostics.push({
        severity: Severity.WARNING,
        line: v.line,
        message: `Unknown variable: '${v.name}'`,
        raw: v.raw,
      });
    }

    // Empty value
    if (v.value === "") {
      diagnostics.push({
        severity: Severity.ERROR,
        line: v.line,
        message: `Empty value for variable '${v.name}'`,
        raw: v.raw,
      });
    }

    // Domain-type variable validation
    if (DOMAIN_VARIABLES.has(v.name as VariableName) && v.value !== "") {
      if (!isValidDomain(v.value)) {
        diagnostics.push({
          severity: Severity.ERROR,
          line: v.line,
          message: `Invalid domain value for ${v.name}: '${v.value}'`,
          raw: v.raw,
        });
      }
    }

    // OWNERDOMAIN uniqueness
    if (v.name === VariableName.OWNERDOMAIN) {
      ownerDomainCount++;
      if (ownerDomainCount > 1) {
        diagnostics.push({
          severity: Severity.WARNING,
          line: v.line,
          message: "OWNERDOMAIN should appear at most once",
          raw: v.raw,
        });
      }
    }
  }

  // --- Sort diagnostics by line number ---
  diagnostics.sort((a, b) => a.line - b.line);

  const errors = diagnostics.filter((d) => d.severity === Severity.ERROR);
  const warnings = diagnostics.filter((d) => d.severity === Severity.WARNING);
  const notices = diagnostics.filter((d) => d.severity === Severity.NOTICE);

  const summary = {
    totalLines: parsed.lines.length,
    dataRecords: parsed.records.length,
    variables: parsed.variables.length,
    comments: parsed.lines.filter((l) => l.type === "comment").length,
    blanks: parsed.lines.filter((l) => l.type === "blank").length,
    invalidLines: parsed.lines.filter((l) => l.type === "invalid").length,
  };

  return {
    valid: errors.length === 0,
    diagnostics,
    errors,
    warnings,
    notices,
    summary,
  };
}
