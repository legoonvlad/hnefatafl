export function asset(name) {
  return window.__HNEFATAFL_OFFLINE__?.media[name] ?? import.meta.env.BASE_URL + 'assets/' + name;
}
