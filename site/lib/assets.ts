// Which generated assets (ASSETS.md) exist. scripts/prepare.mjs writes the manifest, so the
// page only asks for files that are there and falls back to geometry or stills otherwise.
let manifest: Promise<Set<string>> | null = null;

export function assets(): Promise<Set<string>> {
  manifest ??= fetch("/assets/manifest.json")
    .then((r) => (r.ok ? r.json() : { files: [] }))
    .then((m: { files: string[] }) => new Set(m.files))
    .catch(() => new Set<string>());
  return manifest;
}

export async function asset(path: string): Promise<string | null> {
  return (await assets()).has(path) ? `/assets/${path}` : null;
}
