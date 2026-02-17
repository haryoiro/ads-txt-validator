import { describe, expect, test } from "bun:test";
import { fetchContent } from "../src/fetcher";

describe("fetcher", () => {
  test("reads local file", async () => {
    const result = await fetchContent("tests/fixtures/valid.txt");
    expect(result.content).toContain("google.com");
    expect(result.warnings).toHaveLength(0);
  });

  test("throws on missing local file", async () => {
    expect(fetchContent("tests/fixtures/nonexistent.txt")).rejects.toThrow(
      "File not found",
    );
  });

  test("local file returns empty warnings array", async () => {
    const result = await fetchContent("tests/fixtures/errors.txt");
    expect(result.warnings).toEqual([]);
  });
});
