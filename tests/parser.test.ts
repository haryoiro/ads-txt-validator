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
});
