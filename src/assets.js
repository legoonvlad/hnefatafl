export function asset(file) {
  const base = (typeof window !== 'undefined' && window.__HNEFATAFL_ASSET_BASE__) || import.meta.env.BASE_URL;
  return window.__HNEFATAFL_OFFLINE__?.media[file] ?? (base + 'assets/' + file);
}
