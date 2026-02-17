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
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0].message).toContain("should be uppercase");
  });

  test("uppercase domain produces a notice", () => {
    const result = v("Google.com, pub-123, DIRECT");
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0].message).toContain("uppercase characters");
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
});
