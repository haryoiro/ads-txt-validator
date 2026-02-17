import {
  Severity,
  VariableName,
  type Diagnostic,
  type ParseResult,
  type ValidationResult,
} from "./types.js";
import { KNOWN_TAG_IDS } from "./known-tag-ids.js";

const DOMAIN_PATTERN = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
const HEX_16_PATTERN = /^[0-9a-f]{16}$/;

const VALID_VARIABLE_NAMES = new Set(Object.values(VariableName) as string[]);

/** Simple Levenshtein distance for typo detection */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

const DOMAIN_VARIABLES = new Set([
  VariableName.SUBDOMAIN,
  VariableName.OWNERDOMAIN,
  VariableName.MANAGERDOMAIN,
  VariableName.INVENTORYPARTNERDOMAIN,
]);

// ISO 3166-1 alpha-3 country codes (used by MANAGERDOMAIN)
const ISO_3166_ALPHA3 = new Set([
  "AFG",
  "ALB",
  "DZA",
  "ASM",
  "AND",
  "AGO",
  "AIA",
  "ATA",
  "ATG",
  "ARG",
  "ARM",
  "ABW",
  "AUS",
  "AUT",
  "AZE",
  "BHS",
  "BHR",
  "BGD",
  "BRB",
  "BLR",
  "BEL",
  "BLZ",
  "BEN",
  "BMU",
  "BTN",
  "BOL",
  "BES",
  "BIH",
  "BWA",
  "BVT",
  "BRA",
  "IOT",
  "BRN",
  "BGR",
  "BFA",
  "BDI",
  "CPV",
  "KHM",
  "CMR",
  "CAN",
  "CYM",
  "CAF",
  "TCD",
  "CHL",
  "CHN",
  "CXR",
  "CCK",
  "COL",
  "COM",
  "COD",
  "COG",
  "COK",
  "CRI",
  "HRV",
  "CUB",
  "CUW",
  "CYP",
  "CZE",
  "CIV",
  "DNK",
  "DJI",
  "DMA",
  "DOM",
  "ECU",
  "EGY",
  "SLV",
  "GNQ",
  "ERI",
  "EST",
  "SWZ",
  "ETH",
  "FLK",
  "FRO",
  "FJI",
  "FIN",
  "FRA",
  "GUF",
  "PYF",
  "ATF",
  "GAB",
  "GMB",
  "GEO",
  "DEU",
  "GHA",
  "GIB",
  "GRC",
  "GRL",
  "GRD",
  "GLP",
  "GUM",
  "GTM",
  "GGY",
  "GIN",
  "GNB",
  "GUY",
  "HTI",
  "HMD",
  "VAT",
  "HND",
  "HKG",
  "HUN",
  "ISL",
  "IND",
  "IDN",
  "IRN",
  "IRQ",
  "IRL",
  "IMN",
  "ISR",
  "ITA",
  "JAM",
  "JPN",
  "JEY",
  "JOR",
  "KAZ",
  "KEN",
  "KIR",
  "PRK",
  "KOR",
  "KWT",
  "KGZ",
  "LAO",
  "LVA",
  "LBN",
  "LSO",
  "LBR",
  "LBY",
  "LIE",
  "LTU",
  "LUX",
  "MAC",
  "MDG",
  "MWI",
  "MYS",
  "MDV",
  "MLI",
  "MLT",
  "MHL",
  "MTQ",
  "MRT",
  "MUS",
  "MYT",
  "MEX",
  "FSM",
  "MDA",
  "MCO",
  "MNG",
  "MNE",
  "MSR",
  "MAR",
  "MOZ",
  "MMR",
  "NAM",
  "NRU",
  "NPL",
  "NLD",
  "NCL",
  "NZL",
  "NIC",
  "NER",
  "NGA",
  "NIU",
  "NFK",
  "MKD",
  "MNP",
  "NOR",
  "OMN",
  "PAK",
  "PLW",
  "PSE",
  "PAN",
  "PNG",
  "PRY",
  "PER",
  "PHL",
  "PCN",
  "POL",
  "PRT",
  "PRI",
  "QAT",
  "ROU",
  "RUS",
  "RWA",
  "REU",
  "BLM",
  "SHN",
  "KNA",
  "LCA",
  "MAF",
  "SPM",
  "VCT",
  "WSM",
  "SMR",
  "STP",
  "SAU",
  "SEN",
  "SRB",
  "SYC",
  "SLE",
  "SGP",
  "SXM",
  "SVK",
  "SVN",
  "SLB",
  "SOM",
  "ZAF",
  "SGS",
  "SSD",
  "ESP",
  "LKA",
  "SDN",
  "SUR",
  "SJM",
  "SWE",
  "CHE",
  "SYR",
  "TWN",
  "TJK",
  "TZA",
  "THA",
  "TLS",
  "TGO",
  "TKL",
  "TON",
  "TTO",
  "TUN",
  "TUR",
  "TKM",
  "TCA",
  "TUV",
  "UGA",
  "UKR",
  "ARE",
  "GBR",
  "UMI",
  "USA",
  "URY",
  "UZB",
  "VUT",
  "VEN",
  "VNM",
  "VGB",
  "VIR",
  "WLF",
  "ESH",
  "YEM",
  "ZMB",
  "ZWE",
  "ALA",
]);

/** Strip trailing dot (FQDN notation) for validation */
function normalizeDomain(value: string): string {
  return value.endsWith(".") ? value.slice(0, -1) : value;
}

function isValidDomain(value: string): boolean {
  const domain = normalizeDomain(value);
  if (!DOMAIN_PATTERN.test(domain)) return false;
  // RFC 1035: Total domain length must not exceed 253 characters
  if (domain.length > 253) return false;
  // RFC 1035: Each label must not exceed 63 characters
  for (const label of domain.split(".")) {
    if (label.length > 63) return false;
  }
  return true;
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
    } else if (/\s/.test(rec.publisherAccountId)) {
      diagnostics.push({
        severity: Severity.WARNING,
        line: rec.line,
        message: `Publisher account ID '${rec.publisherAccountId}' contains whitespace`,
        raw: rec.raw,
      });
    }

    // Account type
    const upperType = rec.accountType.toUpperCase();
    if (upperType !== "DIRECT" && upperType !== "RESELLER") {
      if (rec.accountType.trim() === "") {
        // D31: Clear message for empty account type
        diagnostics.push({
          severity: Severity.ERROR,
          line: rec.line,
          message: "Missing account type. Must be DIRECT or RESELLER",
          raw: rec.raw,
        });
      } else {
        // D33: Suggest correct value for typos
        const distDirect = levenshtein(upperType, "DIRECT");
        const distReseller = levenshtein(upperType, "RESELLER");
        const minDist = Math.min(distDirect, distReseller);
        const suggestion =
          minDist <= 2
            ? `. Did you mean '${distDirect <= distReseller ? "DIRECT" : "RESELLER"}'?`
            : "";
        diagnostics.push({
          severity: Severity.ERROR,
          line: rec.line,
          message: `Invalid account type: '${rec.accountType}'. Must be DIRECT or RESELLER${suggestion}`,
          raw: rec.raw,
        });
      }
    } else if (rec.accountType !== upperType) {
      diagnostics.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Account type '${rec.accountType}' should be uppercase: '${upperType}'`,
        raw: rec.raw,
      });
    }

    // D18: Trailing dot (FQDN) notice
    if (rec.domain.endsWith(".") && isValidDomain(rec.domain)) {
      diagnostics.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Domain '${rec.domain}' has a trailing dot (FQDN notation). Consider removing it`,
        raw: rec.raw,
      });
    }

    // Domain casing notice
    const domainNorm = normalizeDomain(rec.domain);
    if (domainNorm !== domainNorm.toLowerCase() && isValidDomain(rec.domain)) {
      diagnostics.push({
        severity: Severity.NOTICE,
        line: rec.line,
        message: `Domain '${rec.domain}' contains uppercase characters; domains are case-insensitive`,
        raw: rec.raw,
      });
    }

    // Certification Authority ID validation
    if (rec.certAuthorityId != null) {
      if (rec.certAuthorityId === "") {
        diagnostics.push({
          severity: Severity.WARNING,
          line: rec.line,
          message: "Empty certification authority ID (trailing comma with no value)",
          raw: rec.raw,
        });
      } else {
        // D37: Hex format check (TAG IDs are typically 16-char lowercase hex)
        const certLower = rec.certAuthorityId.toLowerCase();
        if (!HEX_16_PATTERN.test(certLower)) {
          diagnostics.push({
            severity: Severity.NOTICE,
            line: rec.line,
            message: `Certification authority ID '${rec.certAuthorityId}' is not a standard 16-character hex TAG ID`,
            raw: rec.raw,
          });
        } else if (rec.certAuthorityId !== certLower) {
          // D39: Uppercase hex notice
          diagnostics.push({
            severity: Severity.NOTICE,
            line: rec.line,
            message: `Certification authority ID '${rec.certAuthorityId}' contains uppercase characters; TAG IDs are typically lowercase`,
            raw: rec.raw,
          });
        }

        // Check known TAG ID mismatch
        const domainLower = normalizeDomain(rec.domain).toLowerCase();
        const knownId = KNOWN_TAG_IDS.get(domainLower);
        if (knownId != null && certLower !== knownId) {
          diagnostics.push({
            severity: Severity.WARNING,
            line: rec.line,
            message: `Certification authority ID '${rec.certAuthorityId}' does not match known ID for ${domainLower}: expected '${knownId}'`,
            raw: rec.raw,
          });
        }
      }
    }

    // Duplicate detection
    const key = `${normalizeDomain(rec.domain).toLowerCase()}|${rec.publisherAccountId}|${upperType}`;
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
  const managerDomainByGeo = new Map<string, number>(); // countryCode|"" → first line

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
      if (v.name === VariableName.MANAGERDOMAIN) {
        // MANAGERDOMAIN may have an optional ISO 3166-1 alpha-3 country code suffix
        const parts = v.value.split(/\s+/);
        const domain = parts[0];
        const countryCode = parts[1];
        if (!isValidDomain(domain)) {
          diagnostics.push({
            severity: Severity.ERROR,
            line: v.line,
            message: `Invalid domain value for ${v.name}: '${domain}'`,
            raw: v.raw,
          });
        }
        if (countryCode != null) {
          if (!ISO_3166_ALPHA3.has(countryCode.toUpperCase())) {
            diagnostics.push({
              severity: Severity.WARNING,
              line: v.line,
              message: `Invalid ISO 3166-1 alpha-3 country code for ${v.name}: '${countryCode}'`,
              raw: v.raw,
            });
          }
        }
        if (parts.length > 2) {
          diagnostics.push({
            severity: Severity.WARNING,
            line: v.line,
            message: `${v.name} has unexpected extra tokens: '${v.value}'`,
            raw: v.raw,
          });
        }
        // V16: Per-geography duplicate detection
        const geoKey = countryCode ? countryCode.toUpperCase() : "";
        const firstMgrLine = managerDomainByGeo.get(geoKey);
        if (firstMgrLine != null) {
          diagnostics.push({
            severity: Severity.WARNING,
            line: v.line,
            message: geoKey
              ? `Duplicate MANAGERDOMAIN for region '${geoKey}': already declared on line ${firstMgrLine}`
              : `Duplicate MANAGERDOMAIN (no region): already declared on line ${firstMgrLine}`,
            raw: v.raw,
          });
        } else {
          managerDomainByGeo.set(geoKey, v.line);
        }
      } else if (!isValidDomain(v.value)) {
        diagnostics.push({
          severity: Severity.ERROR,
          line: v.line,
          message: `Invalid domain value for ${v.name}: '${v.value}'`,
          raw: v.raw,
        });
      }
    }

    // V04: CONTACT value format check (email or URL)
    if (v.name === VariableName.CONTACT && v.value !== "") {
      const isUrl = /^https?:\/\/.+/.test(v.value);
      const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.value);
      if (!isUrl && !isEmail) {
        diagnostics.push({
          severity: Severity.NOTICE,
          line: v.line,
          message: `CONTACT value '${v.value}' does not appear to be a valid email address or URL`,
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

  // --- File-level recommendations ---
  const hasContact = parsed.variables.some((v) => v.name === VariableName.CONTACT);
  if (!hasContact && parsed.records.length > 0) {
    diagnostics.push({
      severity: Severity.NOTICE,
      line: 0,
      message: "No CONTACT variable found. Adding a CONTACT record is recommended",
    });
  }

  if (ownerDomainCount === 0 && parsed.records.length > 0) {
    diagnostics.push({
      severity: Severity.NOTICE,
      line: 0,
      message: "No OWNERDOMAIN variable found. Adding OWNERDOMAIN is recommended (ads.txt v1.1)",
    });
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
