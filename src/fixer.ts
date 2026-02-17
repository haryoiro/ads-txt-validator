import {
  Severity,
  VariableName,
  type Diagnostic,
  type ParseResult,
} from "./types";

const DOMAIN_PATTERN = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
const VALID_VARIABLE_NAMES = new Set(Object.values(VariableName) as string[]);
const DOMAIN_VARIABLES = new Set([
  VariableName.SUBDOMAIN,
  VariableName.OWNERDOMAIN,
  VariableName.MANAGERDOMAIN,
  VariableName.INVENTORYPARTNERDOMAIN,
]);

export interface FixResult {
  output: string;
  fixes: Diagnostic[];
  errors: Diagnostic[];
}

function normalizeDomain(value: string): string {
  return value.endsWith(".") ? value.slice(0, -1) : value;
}

function isValidDomain(value: string): boolean {
  const domain = normalizeDomain(value);
  if (!DOMAIN_PATTERN.test(domain)) return false;
  if (domain.length > 253) return false;
  for (const label of domain.split(".")) {
    if (label.length > 63) return false;
  }
  return true;
}

interface NormalizedRecord {
  domain: string;
  accountId: string;
  accountType: string;
  certAuthorityId?: string;
  line: number;
}

export function fix(parsed: ParseResult): FixResult {
  const fixes: Diagnostic[] = [];
  const errors: Diagnostic[] = [];

  // === Phase 1: Normalize records, collect errors, determine which lines to keep ===

  // Set of line numbers to remove from output
  const removeLines = new Set<number>();

  // -- Variables: validate and mark bad ones for removal --
  let ownerDomainCount = 0;

  for (const v of parsed.variables) {
    if (v.value === "") {
      errors.push({
        severity: Severity.ERROR,
        line: v.line,
        message: `Empty value for variable '${v.name}' (cannot fix)`,
        raw: v.raw,
      });
      removeLines.add(v.line);
      continue;
    }

    if (!VALID_VARIABLE_NAMES.has(v.name)) {
      errors.push({
        severity: Severity.ERROR,
        line: v.line,
        message: `Unknown variable '${v.name}' (cannot fix)`,
        raw: v.raw,
      });
      removeLines.add(v.line);
      continue;
    }

    if (DOMAIN_VARIABLES.has(v.name as VariableName)) {
      // MANAGERDOMAIN may have an optional country code suffix
      const domainValue = v.name === VariableName.MANAGERDOMAIN
        ? v.value.split(/\s+/)[0]
        : v.value;
      if (!isValidDomain(domainValue)) {
        errors.push({
          severity: Severity.ERROR,
          line: v.line,
          message: `Invalid domain value for ${v.name}: '${domainValue}' (cannot fix)`,
          raw: v.raw,
        });
        removeLines.add(v.line);
        continue;
      }
    }

    if (v.name === VariableName.OWNERDOMAIN) {
      ownerDomainCount++;
      if (ownerDomainCount > 1) {
        fixes.push({
          severity: Severity.WARNING,
          line: v.line,
          message: "Removed duplicate OWNERDOMAIN",
          raw: v.raw,
        });
        removeLines.add(v.line);
        continue;
      }
    }
  }

  // -- Data records: normalize, then sort to pick winners, mark losers for removal --
  const normalizedRecords: NormalizedRecord[] = [];

  for (const rec of parsed.records) {
    const { domain, publisherAccountId: accountId, accountType: rawType } = rec;

    if (!isValidDomain(domain)) {
      errors.push({
        severity: Severity.ERROR,
        line: rec.line,
        message: `Invalid domain: '${domain}' (cannot fix)`,
        raw: rec.raw,
      });
      removeLines.add(rec.line);
      continue;
    }

    if (accountId === "") {
      errors.push({
        severity: Severity.ERROR,
        line: rec.line,
        message: "Missing publisher account ID (cannot fix)",
        raw: rec.raw,
      });
      removeLines.add(rec.line);
      continue;
    }

    const upperType = rawType.toUpperCase();
    if (upperType !== "DIRECT" && upperType !== "RESELLER") {
      errors.push({
        severity: Severity.ERROR,
        line: rec.line,
        message: `Invalid account type: '${rawType}' (cannot fix)`,
        raw: rec.raw,
      });
      removeLines.add(rec.line);
      continue;
    }

    const fixedDomain = normalizeDomain(domain).toLowerCase();

    if (fixedDomain !== domain) {
      fixes.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Fixed domain casing: '${domain}' → '${fixedDomain}'`,
      });
    }
    if (upperType !== rawType) {
      fixes.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Fixed account type casing: '${rawType}' → '${upperType}'`,
      });
    }

    normalizedRecords.push({
      domain: fixedDomain,
      accountId,
      accountType: upperType,
      certAuthorityId: rec.certAuthorityId,
      line: rec.line,
    });
  }

  // -- Invalid lines: error and remove --
  for (const line of parsed.lines) {
    if (line.type === "invalid") {
      errors.push({
        severity: Severity.ERROR,
        line: line.line,
        message: `Malformed line (cannot fix): ${line.reason}`,
        raw: line.raw,
      });
      removeLines.add(line.line);
    }
  }

  // === Phase 2: Sort to determine which duplicate to keep ===
  // Key is case-insensitive for all fields. certAuthorityId付きを優先して残す。

  function dedupKey(r: NormalizedRecord): string {
    return `${r.domain}|${r.accountId.toLowerCase()}|${r.accountType}`;
  }

  const sorted = [...normalizedRecords].sort((a, b) => {
    const k = dedupKey(a).localeCompare(dedupKey(b));
    if (k !== 0) return k;
    // certAuthorityId present first (winner of dedup)
    const aHas = a.certAuthorityId != null ? 0 : 1;
    const bHas = b.certAuthorityId != null ? 0 : 1;
    return aHas - bHas;
  });

  // Map: dedupKey → the winning record (first seen after sort = certAuthorityId付き優先)
  const winners = new Map<string, NormalizedRecord>();
  const seen = new Set<string>();

  for (const rec of sorted) {
    const key = dedupKey(rec);
    if (seen.has(key)) {
      fixes.push({
        severity: Severity.WARNING,
        line: rec.line,
        message: `Removed duplicate record: ${rec.domain}, ${rec.accountId}, ${rec.accountType}`,
      });
      removeLines.add(rec.line);
      continue;
    }
    seen.add(key);
    winners.set(key, rec);
  }

  // === Phase 3: Build output — walk original lines in order ===

  // For each surviving record, use the winner's content (may differ from original
  // if a duplicate with certAuthorityId replaced a bare one)
  const fixedRecordContent = new Map<string, string>();
  for (const rec of normalizedRecords) {
    if (removeLines.has(rec.line)) continue;
    const winner = winners.get(dedupKey(rec))!;
    const parts = [winner.domain, winner.accountId, winner.accountType];
    if (winner.certAuthorityId != null) {
      parts.push(winner.certAuthorityId);
    }
    fixedRecordContent.set(String(rec.line), parts.join(", "));
  }

  const outputLines: string[] = [];

  for (const line of parsed.lines) {
    // Skip blank lines
    if (line.type === "blank") continue;

    // Skip removed lines
    if (removeLines.has(line.line)) continue;

    switch (line.type) {
      case "comment":
        outputLines.push(line.raw);
        break;
      case "variable":
        outputLines.push(`${line.name}=${line.value}`);
        break;
      case "data":
        outputLines.push(fixedRecordContent.get(String(line.line)) ?? line.raw);
        break;
    }
  }

  return {
    output: outputLines.length > 0 ? outputLines.join("\n") + "\n" : "",
    fixes,
    errors,
  };
}
