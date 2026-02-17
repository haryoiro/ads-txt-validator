import { describe, expect, test } from "bun:test";
import { parse } from "../src/parser";

describe("parser", () => {
  test("blank lines", () => {
    const result = parse("\n  \n");
    expect(result.lines[0].type).toBe("blank");
    expect(result.lines[1].type).toBe("blank");
  });

  test("comment-only lines", () => {
    const result = parse("# this is a comment");
    expect(result.lines[0].type).toBe("comment");
    if (result.lines[0].type === "comment") {
      expect(result.lines[0].text).toBe("this is a comment");
    }
  });

  test("data record with 3 fields", () => {
    const result = parse("google.com, pub-123, DIRECT");
    expect(result.records).toHaveLength(1);
    const rec = result.records[0];
    expect(rec.domain).toBe("google.com");
    expect(rec.publisherAccountId).toBe("pub-123");
    expect(rec.accountType).toBe("DIRECT");
    expect(rec.certAuthorityId).toBeUndefined();
  });

  test("data record with 4 fields", () => {
    const result = parse("google.com, pub-123, DIRECT, f08c47fec0942fa0");
    expect(result.records).toHaveLength(1);
    expect(result.records[0].certAuthorityId).toBe("f08c47fec0942fa0");
  });

  test("data record with inline comment", () => {
    const result = parse("google.com, pub-123, DIRECT # some comment");
    expect(result.records).toHaveLength(1);
    expect(result.records[0].comment).toBe("some comment");
  });

  test("variable assignments", () => {
    const result = parse("CONTACT=admin@example.com");
    expect(result.variables).toHaveLength(1);
    expect(result.variables[0].name).toBe("CONTACT");
    expect(result.variables[0].value).toBe("admin@example.com");
  });

  test("variable with spaces around =", () => {
    const result = parse("SUBDOMAIN = sub.example.com");
    expect(result.variables).toHaveLength(1);
    expect(result.variables[0].name).toBe("SUBDOMAIN");
    expect(result.variables[0].value).toBe("sub.example.com");
  });

  test("variable name normalized to uppercase", () => {
    const result = parse("contact=test@example.com");
    expect(result.variables[0].name).toBe("CONTACT");
  });

  test("invalid line: too few fields", () => {
    const result = parse("only, two");
    expect(result.lines[0].type).toBe("invalid");
    if (result.lines[0].type === "invalid") {
      expect(result.lines[0].reason).toContain("Too few fields");
    }
  });

  test("invalid line: too many fields", () => {
    const result = parse("a, b, c, d, e");
    expect(result.lines[0].type).toBe("invalid");
    if (result.lines[0].type === "invalid") {
      expect(result.lines[0].reason).toContain("Too many fields");
    }
  });

  test("CRLF line endings", () => {
    const result = parse("google.com, pub-1, DIRECT\r\nadtech.com, 2, RESELLER");
    expect(result.records).toHaveLength(2);
  });

  test("line numbers are 1-based", () => {
    const result = parse("\ngoogle.com, pub-1, DIRECT\n");
    expect(result.records[0].line).toBe(2);
  });

  test("valid fixture file", async () => {
    const content = await Bun.file("tests/fixtures/valid.txt").text();
    const result = parse(content);
    expect(result.records).toHaveLength(3);
    expect(result.variables).toHaveLength(5);
  });

  test("non-variable single-value line is invalid", () => {
    const result = parse("not-a-valid-line");
    expect(result.lines[0].type).toBe("invalid");
  });

  // --- P03: CR-only line endings ---
  test("CR-only line endings", () => {
    const result = parse("google.com, pub-1, DIRECT\radtech.com, 2, RESELLER");
    expect(result.records).toHaveLength(2);
    expect(result.records[0].domain).toBe("google.com");
    expect(result.records[1].domain).toBe("adtech.com");
  });

  // --- P27: UTF-8 BOM ---
  test("UTF-8 BOM is stripped from start of file", () => {
    const bom = "\uFEFF";
    const result = parse(`${bom}google.com, pub-123, DIRECT`);
    expect(result.records).toHaveLength(1);
    expect(result.records[0].domain).toBe("google.com");
  });

  test("UTF-8 BOM does not break variable parsing", () => {
    const bom = "\uFEFF";
    const result = parse(`${bom}CONTACT=admin@example.com`);
    expect(result.variables).toHaveLength(1);
    expect(result.variables[0].name).toBe("CONTACT");
  });

  // --- P06: Tab-only lines ---
  test("tab-only lines are blank", () => {
    const result = parse("\t\t");
    expect(result.lines[0].type).toBe("blank");
  });

  // --- P07/P08/P09: Leading/trailing whitespace ---
  test("leading and trailing spaces on data record", () => {
    const result = parse("  google.com, pub-1, DIRECT  ");
    expect(result.records).toHaveLength(1);
    expect(result.records[0].domain).toBe("google.com");
  });

  test("leading tabs on data record", () => {
    const result = parse("\tgoogle.com, pub-1, DIRECT");
    expect(result.records).toHaveLength(1);
    expect(result.records[0].domain).toBe("google.com");
  });

  // --- P12: Inline comment on variable ---
  test("variable with inline comment", () => {
    const result = parse("CONTACT=admin@example.com # sales");
    expect(result.variables).toHaveLength(1);
    expect(result.variables[0].value).toBe("admin@example.com");
    expect(result.variables[0].comment).toBe("sales");
  });

  // --- P17: Tab-separated fields ---
  test("tab-separated fields are treated as single field (invalid)", () => {
    const result = parse("google.com\tpub-1\tDIRECT");
    // Tabs don't split fields; treated as one field → invalid
    expect(result.lines[0].type).toBe("invalid");
  });

  // --- P23: Variable value containing = ---
  test("variable value containing equals sign", () => {
    const result = parse("CONTACT=https://example.com/contact?a=b&c=d");
    expect(result.variables).toHaveLength(1);
    expect(result.variables[0].value).toBe("https://example.com/contact?a=b&c=d");
  });

  // --- P30: Empty file ---
  test("empty file produces empty result", () => {
    const result = parse("");
    expect(result.records).toHaveLength(0);
    expect(result.variables).toHaveLength(0);
  });

  // --- P31: No trailing newline ---
  test("file without trailing newline", () => {
    const result = parse("google.com, pub-1, DIRECT");
    expect(result.records).toHaveLength(1);
  });

  // --- P32: Trailing newline ---
  test("file with trailing newline", () => {
    const result = parse("google.com, pub-1, DIRECT\n");
    expect(result.records).toHaveLength(1);
    // The trailing newline creates an extra blank line
    expect(result.lines[result.lines.length - 1].type).toBe("blank");
  });

  // --- P15: Non-ASCII in comments ---
  test("non-ASCII characters in comments", () => {
    const result = parse("# 日本語コメント");
    expect(result.lines[0].type).toBe("comment");
    if (result.lines[0].type === "comment") {
      expect(result.lines[0].text).toBe("日本語コメント");
    }
  });

  // --- P17: Comma with tabs ---
  test("commas with tabs around them", () => {
    const result = parse("google.com\t,\tpub-1\t,\tDIRECT");
    expect(result.records).toHaveLength(1);
    expect(result.records[0].domain).toBe("google.com");
  });

  // --- P14: Indented comment ---
  test("indented comment line", () => {
    const result = parse("   # indented comment");
    expect(result.lines[0].type).toBe("comment");
  });

  // --- P25: Variable name with digits ---
  test("variable name with digits does not match variable pattern", () => {
    const result = parse("VAR2=value");
    // The regex [a-zA-Z_]+ doesn't match digits, so this becomes a data/invalid line
    expect(result.variables).toHaveLength(0);
  });

  // --- P19: Semicolon separator detection ---
  test("semicolon-separated fields are detected and reported", () => {
    const result = parse("google.com; pub-1; DIRECT");
    expect(result.lines[0].type).toBe("invalid");
    if (result.lines[0].type === "invalid") {
      expect(result.lines[0].reason).toContain("semicolons");
    }
  });

  test("semicolon with 4 fields is also detected", () => {
    const result = parse("google.com; pub-1; DIRECT; f08c47fec0942fa0");
    expect(result.lines[0].type).toBe("invalid");
    if (result.lines[0].type === "invalid") {
      expect(result.lines[0].reason).toContain("semicolons");
    }
  });
});
