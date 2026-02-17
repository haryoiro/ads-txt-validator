export enum AccountType {
  DIRECT = "DIRECT",
  RESELLER = "RESELLER",
}

export enum VariableName {
  CONTACT = "CONTACT",
  SUBDOMAIN = "SUBDOMAIN",
  OWNERDOMAIN = "OWNERDOMAIN",
  MANAGERDOMAIN = "MANAGERDOMAIN",
  INVENTORYPARTNERDOMAIN = "INVENTORYPARTNERDOMAIN",
}

export enum Severity {
  ERROR = "error",
  WARNING = "warning",
  NOTICE = "notice",
}

// --- Parsed line types (discriminated union) ---

export interface DataRecord {
  type: "data";
  line: number;
  raw: string;
  domain: string;
  publisherAccountId: string;
  accountType: string;
  certAuthorityId?: string;
  comment?: string;
}

export interface VariableRecord {
  type: "variable";
  line: number;
  raw: string;
  name: string;
  value: string;
  comment?: string;
}

export interface CommentLine {
  type: "comment";
  line: number;
  raw: string;
  text: string;
}

export interface BlankLine {
  type: "blank";
  line: number;
  raw: string;
}

export interface InvalidLine {
  type: "invalid";
  line: number;
  raw: string;
  reason: string;
}

export type ParsedLine =
  | DataRecord
  | VariableRecord
  | CommentLine
  | BlankLine
  | InvalidLine;

// --- Diagnostics ---

export interface Diagnostic {
  severity: Severity;
  line: number;
  message: string;
  raw?: string;
}

// --- Results ---

export interface ParseResult {
  lines: ParsedLine[];
  records: DataRecord[];
  variables: VariableRecord[];
}

export interface ValidationResult {
  valid: boolean;
  diagnostics: Diagnostic[];
  errors: Diagnostic[];
  warnings: Diagnostic[];
  notices: Diagnostic[];
  summary: {
    totalLines: number;
    dataRecords: number;
    variables: number;
    comments: number;
    blanks: number;
    invalidLines: number;
  };
}
