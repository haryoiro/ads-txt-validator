import { describe, expect, test } from "bun:test";
import { parse } from "../src/parser";
import { validate } from "../src/validator";
import { Severity } from "../src/types";

function v(input: string) {
  return validate(parse(input));
}

describe("validator", () => {
  test("valid file has no errors", () => {
    const result = v(
      "google.com, pub-123, DIRECT, f08c47fec0942fa0\nCONTACT=admin@example.com",
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test("invalid account type is an error", () => {
    const result = v("google.com, pub-123, PUBLISHER");
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid account type");
  });

  test("invalid domain is an error", () => {
    const result = v("not_valid, pub-123, DIRECT");
    expect(result.valid).toBe(false);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  test("empty publisher account ID is an error", () => {
    const result = v("google.com, , DIRECT");
    expect(result.valid).toBe(false);
    expect(result.errors[0].message).toContain("Missing publisher account ID");
  });

  test("malformed line is an error", () => {
    const result = v("not-a-valid-line");
    expect(result.valid).toBe(false);
    expect(result.errors[0].message).toContain("Malformed line");
  });

  test("duplicate records produce a warning", () => {
    const result = v(
      "google.com, pub-123, DIRECT\ngoogle.com, pub-123, DIRECT",
    );
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("Duplicate record");
  });

  test("unknown variable produces a warning", () => {
    const result = v("UNKNOWNVAR=something");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("Unknown variable");
  });

  test("OWNERDOMAIN appearing twice produces a warning", () => {
    const result = v("OWNERDOMAIN=a.com\nOWNERDOMAIN=b.com");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("OWNERDOMAIN");
  });

  test("lowercase account type produces a notice", () => {
    const result = v("google.com, pub-123, direct");
    expect(result.notices.some((n) => n.message.includes("should be uppercase"))).toBe(true);
  });

  test("uppercase domain produces a notice", () => {
    const result = v("Google.com, pub-123, DIRECT");
    expect(result.notices.some((n) => n.message.includes("uppercase characters"))).toBe(true);
  });

  test("empty variable value is an error", () => {
    const result = v("CONTACT=");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Empty value");
  });

  test("invalid domain in SUBDOMAIN variable is an error", () => {
    const result = v("SUBDOMAIN=not a valid domain");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain value");
  });

  test("summary counts are correct", () => {
    const result = v(
      "# comment\n\ngoogle.com, pub-1, DIRECT\nCONTACT=test@example.com",
    );
    expect(result.summary.totalLines).toBe(4);
    expect(result.summary.dataRecords).toBe(1);
    expect(result.summary.variables).toBe(1);
    expect(result.summary.comments).toBe(1);
    expect(result.summary.blanks).toBe(1);
  });

  test("errors fixture file has expected issues", async () => {
    const content = await Bun.file("tests/fixtures/errors.txt").text();
    const result = validate(parse(content));
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  // --- V15: MANAGERDOMAIN with country code ---
  test("MANAGERDOMAIN with valid country code is accepted", () => {
    const result = v("MANAGERDOMAIN=manager.com USA");
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  test("MANAGERDOMAIN without country code is accepted", () => {
    const result = v("MANAGERDOMAIN=manager.com");
    expect(result.errors).toHaveLength(0);
  });

  test("MANAGERDOMAIN with invalid country code produces warning", () => {
    const result = v("MANAGERDOMAIN=manager.com XXX");
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("country code");
  });

  test("MANAGERDOMAIN with invalid domain produces error", () => {
    const result = v("MANAGERDOMAIN=invalid USA");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  // --- D04/D05: Domain edge cases ---
  test("domain starting with hyphen is invalid", () => {
    const result = v("-invalid.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  test("domain ending with hyphen is invalid", () => {
    const result = v("invalid-.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  test("domain with only numeric TLD is invalid", () => {
    const result = v("example.123, pub-1, DIRECT");
    expect(result.errors).toHaveLength(1);
  });

  test("domain with single-char TLD is invalid", () => {
    const result = v("example.a, pub-1, DIRECT");
    expect(result.errors).toHaveLength(1);
  });

  test("valid hyphenated domain is accepted", () => {
    const result = v("ad-tech.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  test("punycode domain is accepted", () => {
    const result = v("xn--n3h.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  // --- D22/D29: Account type mixed case ---
  test("mixed case account type produces notice", () => {
    const result = v("google.com, pub-123, Direct");
    expect(result.notices.some((n) => n.message.includes("should be uppercase"))).toBe(true);
  });

  // --- D41: Case-insensitive duplicate detection ---
  test("duplicates are detected case-insensitively on domain", () => {
    const result = v(
      "Google.com, pub-123, DIRECT\ngoogle.com, pub-123, DIRECT",
    );
    expect(result.warnings.some((w) => w.message.includes("Duplicate"))).toBe(
      true,
    );
  });

  // --- D43: Duplicates with different certAuthorityId ---
  test("records with same domain/id/type but different certAuth are duplicates", () => {
    const result = v(
      "google.com, pub-1, DIRECT, aaa\ngoogle.com, pub-1, DIRECT, bbb",
    );
    expect(result.warnings.some((w) => w.message.includes("Duplicate"))).toBe(
      true,
    );
  });

  // --- V03: Multiple CONTACT is allowed ---
  test("multiple CONTACT records are allowed", () => {
    const result = v("CONTACT=a@example.com\nCONTACT=b@example.com");
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  // --- V02: CONTACT with URL ---
  test("CONTACT with URL value is accepted", () => {
    const result = v("CONTACT=https://example.com/contact");
    expect(result.errors).toHaveLength(0);
  });

  // --- V18/V19: INVENTORYPARTNERDOMAIN ---
  test("valid INVENTORYPARTNERDOMAIN is accepted", () => {
    const result = v("INVENTORYPARTNERDOMAIN=partner.com");
    expect(result.errors).toHaveLength(0);
  });

  test("multiple INVENTORYPARTNERDOMAIN is allowed", () => {
    const result = v(
      "INVENTORYPARTNERDOMAIN=a.com\nINVENTORYPARTNERDOMAIN=b.com",
    );
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  // --- D36: Empty certAuthorityId (trailing comma) ---
  test("trailing comma with no certAuthorityId produces warning", () => {
    const result = v("google.com, pub-123, DIRECT,");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("Empty certification authority ID");
  });

  // --- G01: Known TAG ID mismatch ---
  test("correct TAG ID for known domain produces no warning", () => {
    const result = v("google.com, pub-123, DIRECT, f08c47fec0942fa0");
    expect(result.warnings).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  test("wrong TAG ID for known domain produces warning", () => {
    const result = v("google.com, pub-123, DIRECT, wrongid1234567890");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("does not match known ID");
    expect(result.warnings[0].message).toContain("f08c47fec0942fa0");
  });

  test("TAG ID check is case-sensitive on domain", () => {
    // Domain is lowercased for lookup
    const result = v("Google.com, pub-123, DIRECT, f08c47fec0942fa0");
    // Should match (domain normalized to lowercase for lookup), only notice for uppercase
    expect(result.warnings).toHaveLength(0);
  });

  test("unknown domain with any certAuthorityId is accepted", () => {
    const result = v("unknown-exchange.com, pub-1, DIRECT, abcdef1234567890");
    expect(result.warnings).toHaveLength(0);
  });

  test("known TAG ID check for appnexus.com", () => {
    const result = v("appnexus.com, 1234, RESELLER, f5ab79cb980f11d1");
    expect(result.warnings).toHaveLength(0);
  });

  test("wrong TAG ID for appnexus.com produces warning", () => {
    const result = v("appnexus.com, 1234, RESELLER, 0000000000000000");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("f5ab79cb980f11d1");
  });

  // --- D16: Domain length over 253 characters ---
  test("domain over 253 characters is invalid", () => {
    // Build a domain that exceeds 253 characters: 4 labels of 62 chars + ".com" = 62*4 + 3 dots + 4 = 255
    const longDomain = ("a".repeat(62) + ".").repeat(4) + "com";
    expect(longDomain.length).toBeGreaterThan(253);
    const result = v(`${longDomain}, pub-1, DIRECT`);
    expect(result.errors.some((e) => e.message.includes("Invalid domain"))).toBe(true);
  });

  // --- D17: Label over 63 characters ---
  test("domain label over 63 characters is invalid", () => {
    const longLabel = "a".repeat(64) + ".com";
    const result = v(`${longLabel}, pub-1, DIRECT`);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  test("domain with 63-char label is valid", () => {
    const label63 = "a".repeat(63) + ".com";
    const result = v(`${label63}, pub-1, DIRECT`);
    expect(result.errors).toHaveLength(0);
  });

  // --- D23: Account ID with whitespace ---
  test("account ID with space produces warning", () => {
    const result = v("google.com, pub 123, DIRECT");
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("whitespace");
  });

  // --- V12: Missing OWNERDOMAIN recommendation ---
  test("missing OWNERDOMAIN produces notice", () => {
    const result = v("google.com, pub-123, DIRECT");
    expect(result.notices.some((n) => n.message.includes("OWNERDOMAIN"))).toBe(true);
  });

  test("OWNERDOMAIN present produces no missing notice", () => {
    const result = v("OWNERDOMAIN=example.com\ngoogle.com, pub-123, DIRECT");
    expect(result.notices.some((n) => n.message.includes("No OWNERDOMAIN"))).toBe(false);
  });

  // --- G05: Missing CONTACT recommendation ---
  test("missing CONTACT produces notice", () => {
    const result = v("google.com, pub-123, DIRECT");
    expect(result.notices.some((n) => n.message.includes("CONTACT"))).toBe(true);
  });

  test("CONTACT present produces no missing notice", () => {
    const result = v("CONTACT=admin@example.com\ngoogle.com, pub-123, DIRECT");
    expect(result.notices.some((n) => n.message.includes("No CONTACT"))).toBe(false);
  });

  // --- Empty file should not produce recommendations ---
  test("empty file produces no recommendations", () => {
    const result = v("");
    expect(result.notices).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  // --- D02: Subdomain ---
  test("subdomain domain is accepted", () => {
    const result = v("sub.google.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  // --- D03: Deep subdomain ---
  test("deep subdomain is accepted", () => {
    const result = v("a.b.c.d.example.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  // --- D07: Consecutive hyphens ---
  test("consecutive hyphens in domain are valid", () => {
    const result = v("ex--ample.com, pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  // --- D11: Very long TLD ---
  test("long TLD domain is accepted", () => {
    const result = v("example.abcdefghijklmnopqrstuvwxyz, pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  // --- D12: IDN (non-ASCII) is rejected ---
  test("IDN domain with non-ASCII characters is rejected", () => {
    const result = v("例え.jp, pub-1, DIRECT");
    expect(result.errors.some((e) => e.message.includes("Invalid domain"))).toBe(true);
  });

  // --- D14: IP address is rejected ---
  test("IP address as domain is rejected", () => {
    const result = v("192.168.1.1, pub-1, DIRECT");
    expect(result.errors.some((e) => e.message.includes("Invalid domain"))).toBe(true);
  });

  // --- D18: Trailing dot (FQDN) ---
  test("domain with trailing dot is accepted with notice", () => {
    const result = v("google.com., pub-1, DIRECT");
    expect(result.errors).toHaveLength(0);
    expect(result.notices.some((n) => n.message.includes("trailing dot"))).toBe(true);
  });

  // --- D19: Domain with surrounding whitespace ---
  test("domain with surrounding spaces is trimmed by parser", () => {
    // Parser trims fields, so this should work fine
    const result = v(" google.com , pub-1 , DIRECT ");
    expect(result.errors).toHaveLength(0);
  });

  // --- D21: Numeric-only account ID ---
  test("numeric-only account ID is valid", () => {
    const result = v("google.com, 1234567890, DIRECT");
    expect(result.errors).toHaveLength(0);
  });

  // --- D31: Empty account type ---
  test("empty account type gives clear error message", () => {
    const result = v("google.com, pub-1, ");
    expect(result.errors.some((e) => e.message.includes("Missing account type"))).toBe(true);
  });

  // --- D32: Account type with surrounding spaces ---
  test("account type with surrounding spaces is trimmed", () => {
    const result = v("google.com, pub-1,  DIRECT ");
    // Parser trims fields so this should work
    expect(result.errors).toHaveLength(0);
  });

  // --- D33: Account type typo suggestion ---
  test("account type typo DRIECT suggests DIRECT", () => {
    const result = v("google.com, pub-1, DRIECT");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Did you mean 'DIRECT'");
  });

  test("account type typo RESLLER suggests RESELLER", () => {
    const result = v("google.com, pub-1, RESLLER");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Did you mean 'RESELLER'");
  });

  test("completely wrong account type has no suggestion", () => {
    const result = v("google.com, pub-1, PUBLISHER");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).not.toContain("Did you mean");
  });

  // --- D37: certAuthorityId hex format check ---
  test("non-hex certAuthorityId produces notice", () => {
    const result = v("unknown.com, pub-1, DIRECT, notahexvalue!!");
    expect(result.notices.some((n) => n.message.includes("not a standard 16-character hex"))).toBe(true);
  });

  test("valid 16-char hex certAuthorityId produces no format notice", () => {
    const result = v("unknown.com, pub-1, DIRECT, abcdef1234567890");
    expect(result.notices.some((n) => n.message.includes("not a standard 16-character hex"))).toBe(false);
  });

  // --- D39: certAuthorityId uppercase notice ---
  test("uppercase hex certAuthorityId produces notice", () => {
    const result = v("unknown.com, pub-1, DIRECT, F08C47FEC0942FA0");
    expect(result.notices.some((n) => n.message.includes("uppercase characters"))).toBe(true);
    expect(result.notices.some((n) => n.message.includes("TAG IDs are typically lowercase"))).toBe(true);
  });

  // --- D42: Account type case-insensitive duplicate ---
  test("duplicate detected across account type casing", () => {
    const result = v("google.com, pub-1, direct\ngoogle.com, pub-1, DIRECT");
    expect(result.warnings.some((w) => w.message.includes("Duplicate"))).toBe(true);
  });

  // --- V04: CONTACT format check ---
  test("CONTACT with valid email has no format notice", () => {
    const result = v("CONTACT=admin@example.com");
    expect(result.notices.some((n) => n.message.includes("does not appear to be"))).toBe(false);
  });

  test("CONTACT with valid URL has no format notice", () => {
    const result = v("CONTACT=https://example.com/contact");
    expect(result.notices.some((n) => n.message.includes("does not appear to be"))).toBe(false);
  });

  test("CONTACT with invalid format produces notice", () => {
    const result = v("CONTACT=just-a-string");
    expect(result.notices.some((n) => n.message.includes("does not appear to be a valid email"))).toBe(true);
  });

  // --- V16: MANAGERDOMAIN per-geography duplicate ---
  test("duplicate MANAGERDOMAIN for same region produces warning", () => {
    const result = v("MANAGERDOMAIN=a.com USA\nMANAGERDOMAIN=b.com USA");
    expect(result.warnings.some((w) => w.message.includes("Duplicate MANAGERDOMAIN"))).toBe(true);
  });

  test("MANAGERDOMAIN for different regions is allowed", () => {
    const result = v("MANAGERDOMAIN=a.com USA\nMANAGERDOMAIN=b.com JPN");
    expect(result.warnings.some((w) => w.message.includes("Duplicate MANAGERDOMAIN"))).toBe(false);
  });

  test("duplicate MANAGERDOMAIN without region produces warning", () => {
    const result = v("MANAGERDOMAIN=a.com\nMANAGERDOMAIN=b.com");
    expect(result.warnings.some((w) => w.message.includes("Duplicate MANAGERDOMAIN"))).toBe(true);
  });

  // --- V20: Invalid INVENTORYPARTNERDOMAIN ---
  test("invalid INVENTORYPARTNERDOMAIN produces error", () => {
    const result = v("INVENTORYPARTNERDOMAIN=invalid");
    expect(result.errors.some((e) => e.message.includes("Invalid domain value"))).toBe(true);
  });
});
