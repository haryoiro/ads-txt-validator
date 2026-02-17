import { describe, expect, test } from "bun:test";
import { parse } from "../src/parser";
import { validate } from "../src/validator";
import { fix } from "../src/fixer";

function v(input: string) {
  return validate(parse(input));
}

function f(input: string) {
  return fix(parse(input));
}

describe("integration: edge case fixture", () => {
  test("edge-cases.txt parses and validates correctly", async () => {
    const content = await Bun.file("tests/fixtures/edge-cases.txt").text();
    const parsed = parse(content);
    const result = validate(parsed);

    // Should have records including punycode and hyphenated domains
    expect(parsed.records.length).toBeGreaterThanOrEqual(6);
    // Should have variables including multiple CONTACT, MANAGERDOMAIN with country code
    expect(parsed.variables.length).toBeGreaterThanOrEqual(8);
    // No errors expected in this file
    expect(result.errors).toHaveLength(0);
    // Should have notices for domain casing and account type casing
    expect(result.notices.some((n) => n.message.includes("uppercase characters"))).toBe(true);
    expect(result.notices.some((n) => n.message.includes("should be uppercase"))).toBe(true);
    // Multiple MANAGERDOMAIN should be fine (different regions)
    expect(result.warnings.some((w) => w.message.includes("MANAGERDOMAIN"))).toBe(false);
  });
});

describe("integration: real-world patterns", () => {
  test("typical small ads.txt file", () => {
    const content = [
      "# ads.txt for example.com",
      "CONTACT=adops@example.com",
      "OWNERDOMAIN=example.com",
      "",
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0",
      "google.com, pub-1234567890123456, RESELLER, f08c47fec0942fa0",
      "appnexus.com, 12345, RESELLER, f5ab79cb980f11d1",
    ].join("\n");

    const result = v(content);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  test("file with BOM is handled", () => {
    const bom = "\uFEFF";
    const content = `${bom}# ads.txt\ngoogle.com, pub-1, DIRECT, f08c47fec0942fa0\nCONTACT=admin@example.com\nOWNERDOMAIN=example.com`;
    const result = v(content);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test("CR-only line endings are handled", () => {
    const content = "google.com, pub-1, DIRECT\rCONTACT=admin@example.com\rOWNERDOMAIN=example.com";
    const result = v(content);
    expect(result.valid).toBe(true);
    expect(result.summary.dataRecords).toBe(1);
    expect(result.summary.variables).toBe(2);
  });

  test("mixed line endings (CRLF, LF, CR) are handled", () => {
    const content = "google.com, pub-1, DIRECT\r\nappnexus.com, 2, RESELLER\radtech.com, 3, DIRECT\nCONTACT=a@b.com\nOWNERDOMAIN=example.com";
    const parsed = parse(content);
    expect(parsed.records).toHaveLength(3);
    expect(parsed.variables).toHaveLength(2);
  });

  test("file with wrong TAG IDs produces warnings", () => {
    const content = [
      "CONTACT=admin@example.com",
      "OWNERDOMAIN=example.com",
      "google.com, pub-1, DIRECT, wrongid1234567890",
      "appnexus.com, 2, RESELLER, wrongid1234567890",
    ].join("\n");
    const result = v(content);
    expect(result.warnings).toHaveLength(2);
    expect(result.warnings[0].message).toContain("does not match known ID");
    expect(result.warnings[1].message).toContain("does not match known ID");
  });

  test("fixer handles comprehensive mixed input", () => {
    const content = [
      "# My ads.txt",
      "CONTACT=admin@example.com",
      "OWNERDOMAIN=example.com",
      "",
      "Google.com, pub-1, direct, f08c47fec0942fa0",
      "google.com, pub-1, DIRECT, f08c47fec0942fa0",  // duplicate after normalization
      "invalid_domain, pub-2, DIRECT",                  // invalid domain
      "adtech.com, , DIRECT",                           // missing account ID
      "appnexus.com, 123, RESELLER, f5ab79cb980f11d1",
      "not-a-valid-line",                                // malformed
    ].join("\n");

    const result = f(content);

    // Output should have: comment, CONTACT, OWNERDOMAIN, normalized google.com, appnexus
    const lines = result.output.trim().split("\n");
    expect(lines[0]).toBe("# My ads.txt");
    expect(lines[1]).toBe("CONTACT=admin@example.com");
    expect(lines[2]).toBe("OWNERDOMAIN=example.com");
    expect(lines[3]).toBe("google.com, pub-1, DIRECT, f08c47fec0942fa0");
    expect(lines[4]).toBe("appnexus.com, 123, RESELLER, f5ab79cb980f11d1");
    expect(lines).toHaveLength(5);

    // Errors: invalid_domain, missing account ID, malformed line
    expect(result.errors).toHaveLength(3);
    // Fixes: domain casing, account type casing, duplicate removal
    expect(result.fixes.length).toBeGreaterThanOrEqual(2);
  });

  test("account ID with space is flagged", () => {
    const content = "CONTACT=a@b.com\nOWNERDOMAIN=example.com\ngoogle.com, pub 123, DIRECT";
    const result = v(content);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].message).toContain("whitespace");
  });

  test("trailing comma empty certAuthorityId is flagged", () => {
    const content = "CONTACT=a@b.com\nOWNERDOMAIN=example.com\ngoogle.com, pub-1, DIRECT,";
    const result = v(content);
    expect(result.warnings.some((w) => w.message.includes("Empty certification authority"))).toBe(true);
  });

  test("account type typo gets suggestion", () => {
    const content = "CONTACT=a@b.com\nOWNERDOMAIN=example.com\ngoogle.com, pub-1, DRIECT";
    const result = v(content);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Did you mean 'DIRECT'");
  });

  test("semicolon-separated line is detected", () => {
    const content = "google.com; pub-1; DIRECT";
    const parsed = parse(content);
    expect(parsed.lines[0].type).toBe("invalid");
    if (parsed.lines[0].type === "invalid") {
      expect(parsed.lines[0].reason).toContain("semicolons");
    }
  });

  test("FQDN trailing dot domain is valid but gets notice", () => {
    const content = "CONTACT=a@b.com\nOWNERDOMAIN=example.com\ngoogle.com., pub-1, DIRECT, f08c47fec0942fa0";
    const result = v(content);
    expect(result.valid).toBe(true);
    expect(result.notices.some((n) => n.message.includes("trailing dot"))).toBe(true);
  });

  test("MANAGERDOMAIN per-geography dedup in full file", () => {
    const content = [
      "CONTACT=a@b.com",
      "OWNERDOMAIN=example.com",
      "MANAGERDOMAIN=a.com USA",
      "MANAGERDOMAIN=b.com USA",
      "MANAGERDOMAIN=c.com JPN",
    ].join("\n");
    const result = v(content);
    // Duplicate USA, but JPN is fine
    expect(result.warnings.some((w) => w.message.includes("Duplicate MANAGERDOMAIN") && w.message.includes("USA"))).toBe(true);
    expect(result.warnings.some((w) => w.message.includes("JPN"))).toBe(false);
  });

  test("fixer normalizes FQDN trailing dot", () => {
    const content = [
      "CONTACT=a@b.com",
      "OWNERDOMAIN=example.com",
      "Google.com., pub-1, DIRECT, f08c47fec0942fa0",
    ].join("\n");
    const result = f(content);
    expect(result.output).toContain("google.com, pub-1, DIRECT, f08c47fec0942fa0");
    expect(result.output).not.toContain("google.com.");
  });
});
