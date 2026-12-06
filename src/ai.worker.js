import { chooseHint, chooseMove } from './ai.js';

self.onmessage = ({ data }) => {
  const { id, kind, state, level, recent } = data;
  if (kind === 'hint') {
    self.postMessage({ id, kind, result: chooseHint(state, recent) });
  } else {
    self.postMessage({ id, kind: 'move', result: chooseMove(state, level, recent) });
  }
};
