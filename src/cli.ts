#!/usr/bin/env node

import { parse } from "./parser.js";
import { validate } from "./validator.js";
import { fix } from "./fixer.js";
import { formatText, formatJson } from "./formatter.js";
import { fetchContent } from "./fetcher.js";

interface CliArgs {
  source?: string;
  format: "text" | "json";
  includeNotices: boolean;
  fixMode: boolean;
  help: boolean;
}

function printHelp(): void {
  console.log(
    `
Usage: ads-txt-validator <file-or-url> [options]

Validate ads.txt or app-ads.txt files.

Options:
  --fix                  Output corrected ads.txt (errors to stderr)
  --format <text|json>   Output format (default: text)
  --no-notices           Hide notices
  --help, -h             Show this help
`.trim(),
  );
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    format: "text",
    includeNotices: true,
    fixMode: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--help":
      case "-h":
        args.help = true;
        break;
      case "--fix":
        args.fixMode = true;
        break;
      case "--format":
        i++;
        if (argv[i] === "json" || argv[i] === "text") {
          args.format = argv[i] as "text" | "json";
        }
        break;
      case "--no-notices":
        args.includeNotices = false;
        break;
      default:
        if (!arg.startsWith("-")) {
          args.source = arg;
        }
        break;
    }
  }

  return args;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    process.exit(0);
  }

  if (!args.source) {
    printHelp();
    process.exit(1);
  }

  try {
    const { content, warnings: fetchWarnings } = await fetchContent(args.source);

    // Show fetch warnings (Content-Type, redirects, etc.)
    for (const w of fetchWarnings) {
      console.error(`Warning: ${w.message}`);
    }

    const parsed = parse(content);

    if (args.fixMode) {
      const result = fix(parsed);

      // Fixed content → stdout
      process.stdout.write(result.output);

      // Fixes applied → stderr
      if (result.fixes.length > 0) {
        console.error(`\n--- ${result.fixes.length} fix(es) applied ---`);
        for (const f of result.fixes) {
          console.error(`  L${f.line}: ${f.message}`);
        }
      }

      // Unfixable errors → stderr
      if (result.errors.length > 0) {
        console.error(`\n--- ${result.errors.length} error(s) cannot be fixed ---`);
        for (const e of result.errors) {
          console.error(`  L${e.line}: ${e.message}`);
          if (e.raw) console.error(`         > ${e.raw}`);
        }
      }

      process.exit(result.errors.length > 0 ? 1 : 0);
    } else {
      const result = validate(parsed);

      const output =
        args.format === "json"
          ? formatJson(result)
          : formatText(result, { includeNotices: args.includeNotices });

      console.log(output);
      process.exit(result.valid ? 0 : 1);
    }
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
}

main();
