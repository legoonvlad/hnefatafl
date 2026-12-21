import { chooseHint, chooseMove } from './ai.js';

self.onmessage = ({ data }) => {
  const { id, kind, state, level, recent, lang } = data;
  if (kind === 'hint') {
    self.postMessage({ id, kind, result: chooseHint(state, recent, lang) });
  } else {
    self.postMessage({ id, kind, result: chooseMove(state, level, recent) });
  }
};
