export async function fetchContent(source: string): Promise<string> {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(
        `Failed to fetch ${source}: ${response.status} ${response.statusText}`,
      );
    }
    return response.text();
  }

  const file = Bun.file(source);
  if (!(await file.exists())) {
    throw new Error(`File not found: ${source}`);
  }
  return file.text();
}
