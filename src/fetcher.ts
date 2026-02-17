import { readFile, access } from "node:fs/promises";

export interface FetchWarning {
  message: string;
}

export interface FetchResult {
  content: string;
  warnings: FetchWarning[];
}

/** Maximum response size: 10 MB */
const MAX_RESPONSE_SIZE = 10 * 1024 * 1024;
/** Default fetch timeout: 30 seconds */
const DEFAULT_TIMEOUT_MS = 30_000;

export async function fetchContent(source: string): Promise<FetchResult> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    const warnings: FetchWarning[] = [];

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(source, { signal: controller.signal });
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error(`Request timed out after ${DEFAULT_TIMEOUT_MS / 1000} seconds: ${source}`);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

    // Specific status code handling per IAB spec
    if (response.status === 404) {
      throw new Error(
        `File not found (404): The publisher has not posted an ads.txt file at ${source}`,
      );
    }
    if (response.status === 403) {
      throw new Error(
        `Access denied (403): The ads.txt file at ${source} is not publicly accessible`,
      );
    }
    if (!response.ok) {
      throw new Error(`Failed to fetch ${source}: ${response.status} ${response.statusText}`);
    }

    // Content-Type validation per IAB spec: must be text/plain
    const contentType = response.headers.get("content-type") ?? "";
    const mimeType = contentType.split(";")[0].trim().toLowerCase();
    if (mimeType && mimeType !== "text/plain") {
      warnings.push({
        message: `Unexpected Content-Type: '${contentType}'. The ads.txt specification requires 'text/plain'`,
      });
    }

    // H11: File size limit
    const contentLength = response.headers.get("content-length");
    if (contentLength && parseInt(contentLength, 10) > MAX_RESPONSE_SIZE) {
      throw new Error(
        `Response too large (${contentLength} bytes). Maximum allowed: ${MAX_RESPONSE_SIZE} bytes`,
      );
    }

    // Redirect detection: check if we were redirected to a different domain
    const originalHost = new URL(source).hostname;
    const finalHost = new URL(response.url).hostname;
    if (originalHost !== finalHost) {
      // Extract root domains for comparison
      const originalRoot = getRootDomain(originalHost);
      const finalRoot = getRootDomain(finalHost);
      if (originalRoot !== finalRoot) {
        warnings.push({
          message: `Cross-domain redirect detected: ${source} → ${response.url}. The IAB spec allows at most one cross-domain redirect`,
        });
      }
    }

    return { content: await response.text(), warnings };
  }

  try {
    await access(source);
  } catch {
    throw new Error(`File not found: ${source}`);
  }
  const content = await readFile(source, "utf-8");
  return { content, warnings: [] };
}

/** Simple root domain extraction (last two labels) */
function getRootDomain(hostname: string): string {
  const parts = hostname.split(".");
  return parts.length >= 2 ? parts.slice(-2).join(".") : hostname;
}
