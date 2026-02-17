import type {
  ParsedLine,
  ParseResult,
  DataRecord,
  VariableRecord,
  CommentLine,
  BlankLine,
  InvalidLine,
} from "./types.js";

const VARIABLE_PATTERN = /^([a-zA-Z_]+)\s*=\s*(.*)$/;

function extractComment(line: string): [string, string | undefined] {
  const idx = line.indexOf("#");
  if (idx === -1) return [line, undefined];
  return [line.slice(0, idx), line.slice(idx + 1).trim()];
}

function parseLine(raw: string, lineNum: number): ParsedLine {
  if (raw.trim() === "") {
    return { type: "blank", line: lineNum, raw } satisfies BlankLine;
  }

  const [content, comment] = extractComment(raw);
  const trimmed = content.trim();

  // Comment-only line
  if (trimmed === "") {
    return {
      type: "comment",
      line: lineNum,
      raw,
      text: comment ?? "",
    } satisfies CommentLine;
  }

  // Try variable assignment
  const varMatch = trimmed.match(VARIABLE_PATTERN);
  if (varMatch) {
    const name = varMatch[1].toUpperCase();
    const value = varMatch[2].trim();
    return {
      type: "variable",
      line: lineNum,
      raw,
      name,
      value,
      ...(comment != null ? { comment } : {}),
    } satisfies VariableRecord;
  }

  // Try data record (comma-separated)
  const fields = trimmed.split(",").map((f) => f.trim());

  if (fields.length < 3 || fields.length > 4) {
    // P19: Detect semicolon-separated fields and suggest comma
    if (fields.length < 3) {
      const semiFields = trimmed.split(";").map((f) => f.trim());
      if (semiFields.length >= 3 && semiFields.length <= 4) {
        return {
          type: "invalid",
          line: lineNum,
          raw,
          reason: "Fields appear to be separated by semicolons instead of commas",
        } satisfies InvalidLine;
      }
    }

    return {
      type: "invalid",
      line: lineNum,
      raw,
      reason:
        fields.length < 3
          ? `Too few fields (${fields.length}), expected at least 3`
          : `Too many fields (${fields.length}), expected at most 4`,
    } satisfies InvalidLine;
  }

  const [domain, publisherAccountId, accountType, certAuthorityId] = fields;

  if (!domain) {
    return {
      type: "invalid",
      line: lineNum,
      raw,
      reason: "Empty domain field",
    } satisfies InvalidLine;
  }

  return {
    type: "data",
    line: lineNum,
    raw,
    domain,
    publisherAccountId: publisherAccountId ?? "",
    accountType: accountType ?? "",
    ...(certAuthorityId != null ? { certAuthorityId } : {}),
    ...(comment != null ? { comment } : {}),
  } satisfies DataRecord;
}

export function parse(content: string): ParseResult {
  // Strip UTF-8 BOM if present
  const cleaned = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;
  // Support all line ending styles: CRLF, LF, and CR-only
  const rawLines = cleaned.split(/\r\n|\r|\n/);
  const lines: ParsedLine[] = [];
  const records: DataRecord[] = [];
  const variables: VariableRecord[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const parsed = parseLine(rawLines[i], i + 1);
    lines.push(parsed);

    if (parsed.type === "data") {
      records.push(parsed);
    } else if (parsed.type === "variable") {
      variables.push(parsed);
    }
  }

  return { lines, records, variables };
}
