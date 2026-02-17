# ads-txt-validator

Validate and auto-fix ads.txt / app-ads.txt files. Zero dependencies, runs on [Bun](https://bun.sh).

## Install

```bash
bun install
```

## CLI

```bash
# Validate a file
bun run src/cli.ts ads.txt

# Validate from URL
bun run src/cli.ts https://example.com/ads.txt

# Auto-fix (corrected output to stdout, errors to stderr)
bun run src/cli.ts ads.txt --fix

# Save fixed output to file
bun run src/cli.ts ads.txt --fix > fixed-ads.txt

# JSON output
bun run src/cli.ts ads.txt --format json

# Hide notices
bun run src/cli.ts ads.txt --no-notices
```

### Exit codes

| Code | Meaning |
|------|---------|
| 0 | Valid (or fix succeeded with no unfixable errors) |
| 1 | Validation errors found |
| 2 | Runtime error (file not found, network error, etc.) |

## Library

```typescript
import { parse, validate, fix, formatText } from "ads-txt-validator";

const parsed = parse(rawText);

// Validate
const result = validate(parsed);
console.log(formatText(result));

// Auto-fix
const fixed = fix(parsed);
console.log(fixed.output); // corrected ads.txt
console.log(fixed.errors); // unfixable errors
```

## Validation rules

### Errors
- Malformed lines (wrong number of fields)
- Invalid domain format
- Missing publisher account ID
- Invalid account type (must be `DIRECT` or `RESELLER`)
- Invalid domain in variables (`SUBDOMAIN`, `OWNERDOMAIN`, etc.)
- Empty variable values

### Warnings
- Duplicate records
- Unknown variable names
- Multiple `OWNERDOMAIN` declarations

### Notices
- Inconsistent casing in account type (`direct` -> `DIRECT`)
- Uppercase characters in domain

## Auto-fix (`--fix`)

Fixes automatically:
- Domain casing (lowercase)
- Account type casing (uppercase)
- Duplicate records (keeps the one with certification authority ID)
- Duplicate `OWNERDOMAIN` (keeps the first)
- Blank line removal

Cannot fix (reported as errors):
- Invalid domains, missing fields, unknown account types, malformed lines

## Test

```bash
bun test
```

## License

MIT
