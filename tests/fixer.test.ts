import { describe, expect, test } from "bun:test";
import { parse } from "../src/parser";
import { fix } from "../src/fixer";

function f(input: string) {
  return fix(parse(input));
}

describe("fixer", () => {
  test("valid file passes through unchanged", () => {
    const result = f("google.com, pub-123, DIRECT, f08c47fec0942fa0");
    expect(result.output.trim()).toBe(
      "google.com, pub-123, DIRECT, f08c47fec0942fa0",
    );
    expect(result.fixes).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
  });

  test("fixes domain casing to lowercase", () => {
    const result = f("Google.com, pub-123, DIRECT");
    expect(result.output.trim()).toBe("google.com, pub-123, DIRECT");
    expect(result.fixes).toHaveLength(1);
    expect(result.fixes[0].message).toContain("domain casing");
  });

  test("fixes account type casing to uppercase", () => {
    const result = f("google.com, pub-123, direct");
    expect(result.output.trim()).toBe("google.com, pub-123, DIRECT");
    expect(result.fixes).toHaveLength(1);
    expect(result.fixes[0].message).toContain("account type casing");
  });

  test("removes duplicate records, preserves original order", () => {
    const result = f(
      "google.com, pub-123, DIRECT\nadtech.com, 1, DIRECT\ngoogle.com, pub-123, DIRECT",
    );
    // 元の行順を維持、3行目が重複として除去
    expect(result.output.trim()).toBe(
      "google.com, pub-123, DIRECT\nadtech.com, 1, DIRECT",
    );
    expect(result.fixes).toHaveLength(1);
    expect(result.fixes[0].message).toContain("Removed duplicate");
  });

  test("detects duplicates after casing normalization", () => {
    const result = f(
      "Google.com, pub-123, direct\ngoogle.com, pub-123, DIRECT",
    );
    const lines = result.output.trim().split("\n");
    // 片方だけ残る
    expect(lines).toHaveLength(1);
    expect(lines[0]).toBe("google.com, pub-123, DIRECT");
  });

  test("dedup keeps certAuthorityId version, removes bare version", () => {
    // certAuthorityId なしが先に来ても、ありの方が残る
    const result = f(
      "google.com, pub-1, DIRECT\ngoogle.com, pub-1, DIRECT, f08c47fec0942fa0",
    );
    expect(result.output.trim()).toBe(
      "google.com, pub-1, DIRECT, f08c47fec0942fa0",
    );
    const dupFixes = result.fixes.filter((f) =>
      f.message.includes("Removed duplicate"),
    );
    expect(dupFixes).toHaveLength(1);
  });

  test("dedup keeps certAuthorityId when it appears first", () => {
    const result = f(
      "google.com, pub-1, DIRECT, f08c47fec0942fa0\ngoogle.com, pub-1, DIRECT",
    );
    expect(result.output.trim()).toBe(
      "google.com, pub-1, DIRECT, f08c47fec0942fa0",
    );
    expect(result.fixes).toHaveLength(1);
  });

  test("removes duplicate OWNERDOMAIN", () => {
    const result = f("OWNERDOMAIN=a.com\nOWNERDOMAIN=b.com");
    expect(result.output).toContain("OWNERDOMAIN=a.com");
    expect(result.output).not.toContain("b.com");
  });

  test("removes blank lines", () => {
    const result = f("# comment\n\n\ngoogle.com, pub-1, DIRECT\n\n");
    expect(result.output).not.toContain("\n\n");
    const lines = result.output.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("# comment");
    expect(lines[1]).toBe("google.com, pub-1, DIRECT");
  });

  test("preserves comments in original position", () => {
    const input = [
      "# header",
      "google.com, pub-1, DIRECT",
      "# middle comment",
      "adtech.com, 2, RESELLER",
    ].join("\n");
    const result = f(input);
    const lines = result.output.trim().split("\n");
    expect(lines[0]).toBe("# header");
    expect(lines[1]).toBe("google.com, pub-1, DIRECT");
    expect(lines[2]).toBe("# middle comment");
    expect(lines[3]).toBe("adtech.com, 2, RESELLER");
  });

  test("preserves original line order of records", () => {
    const input = [
      "zebra.com, 1, DIRECT",
      "apple.com, 2, RESELLER",
      "middle.com, 3, DIRECT",
    ].join("\n");
    const result = f(input);
    const lines = result.output.trim().split("\n");
    expect(lines[0]).toBe("zebra.com, 1, DIRECT");
    expect(lines[1]).toBe("apple.com, 2, RESELLER");
    expect(lines[2]).toBe("middle.com, 3, DIRECT");
  });

  test("errors on invalid domain", () => {
    const result = f("not_valid, pub-123, DIRECT");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  test("errors on invalid account type", () => {
    const result = f("google.com, pub-123, PUBLISHER");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid account type");
  });

  test("errors on missing account ID", () => {
    const result = f("google.com, , DIRECT");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Missing publisher account ID");
  });

  test("errors on malformed lines", () => {
    const result = f("not-a-valid-line");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Malformed line");
  });

  test("errors on unknown variable", () => {
    const result = f("UNKNOWNVAR=something");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Unknown variable");
  });

  test("errors on empty variable value", () => {
    const result = f("CONTACT=");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Empty value");
  });

  test("error lines are removed from output", () => {
    const input = [
      "google.com, pub-1, DIRECT",
      "not-a-valid-line",
      "adtech.com, 2, RESELLER",
    ].join("\n");
    const result = f(input);
    const lines = result.output.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("google.com, pub-1, DIRECT");
    expect(lines[1]).toBe("adtech.com, 2, RESELLER");
    expect(result.errors).toHaveLength(1);
  });

  test("dedup is case-insensitive on accountId", () => {
    // accountId の大文字小文字違いは重複として検出
    const result = f(
      "sharethrough.com, bc6d1whs, RESELLER, d53b998a7bd4ecd2\nsharethrough.com,Bc6D1WHS,RESELLER,d53b998a7bd4ecd2",
    );
    const lines = result.output.trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("sharethrough.com");
    expect(lines[0]).toContain("d53b998a7bd4ecd2");
  });

  test("dedup case-insensitive: bare version removed, certAuthority kept", () => {
    // accountId ケース違い + certAuthorityId有無 → certAuthorityId付きが勝つ
    const result = f(
      "media.net, 8cu12aq1y, RESELLER\nmedia.net,8CU12AQ1Y,RESELLER,818f58666cabc936",
    );
    const lines = result.output.trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("818f58666cabc936");
  });

  test("MANAGERDOMAIN with country code is preserved", () => {
    const result = f("MANAGERDOMAIN=manager.com USA");
    expect(result.output).toContain("MANAGERDOMAIN=manager.com USA");
    expect(result.errors).toHaveLength(0);
  });

  test("MANAGERDOMAIN with invalid domain is an error", () => {
    const result = f("MANAGERDOMAIN=invalid USA");
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].message).toContain("Invalid domain");
  });

  test("domain over 253 characters is rejected by fixer", () => {
    const longDomain = ("a".repeat(62) + ".").repeat(4) + "com";
    const result = f(`${longDomain}, pub-1, DIRECT`);
    expect(result.errors).toHaveLength(1);
  });

  test("domain with label over 63 characters is rejected by fixer", () => {
    const longLabel = "a".repeat(64) + ".com";
    const result = f(`${longLabel}, pub-1, DIRECT`);
    expect(result.errors).toHaveLength(1);
  });

  // --- D18: FQDN trailing dot is stripped by fixer ---
  test("trailing dot domain is normalized", () => {
    const result = f("google.com., pub-1, DIRECT");
    expect(result.output.trim()).toBe("google.com, pub-1, DIRECT");
    expect(result.fixes.some((fix) => fix.message.includes("domain casing") || fix.message.includes("→"))).toBe(true);
  });

  test("mixed: fixes what it can, errors on the rest, keeps order", () => {
    const input = [
      "# ads.txt",
      "CONTACT=admin@example.com",
      "Google.com, pub-1, direct, f08c47fec0942fa0",
      "invalid_domain, pub-2, DIRECT",
      "adtech.com, 99, RESELLER",
      "google.com, pub-1, DIRECT, f08c47fec0942fa0",
    ].join("\n");
    const result = f(input);

    const lines = result.output.trim().split("\n");
    expect(lines[0]).toBe("# ads.txt");
    expect(lines[1]).toBe("CONTACT=admin@example.com");
    expect(lines[2]).toBe("google.com, pub-1, DIRECT, f08c47fec0942fa0");
    expect(lines[3]).toBe("adtech.com, 99, RESELLER");
    // invalid_domain line and duplicate removed
    expect(lines).toHaveLength(4);

    expect(result.errors).toHaveLength(1); // invalid domain
    expect(result.fixes.length).toBeGreaterThanOrEqual(2); // casing + dedup
  });
});
