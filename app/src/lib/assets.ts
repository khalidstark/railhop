let listing: Promise<Set<string>> | null = null;

/** Which optional assets (ASSETS.md) exist. The app works without any of them. */
export function availableAssets(): Promise<Set<string>> {
  if (!listing) {
    listing = fetch(`${import.meta.env.BASE_URL}assets/assets.json`)
      .then((r) => (r.ok ? r.json() : { files: [] }))
      .then((j: { files: string[] }) => new Set(j.files))
      .catch(() => new Set<string>());
  }
  return listing;
}

export const assetUrl = (f: string) => `${import.meta.env.BASE_URL}assets/${f}`;
