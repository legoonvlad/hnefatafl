export function asset(file) {
  return window.__HNEFATAFL_OFFLINE__?.media[file] ?? (import.meta.env.BASE_URL + 'assets/' + file);
}
