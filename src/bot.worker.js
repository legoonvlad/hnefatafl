import { chooseMove } from './bot.js';
self.onmessage = ({ data }) => {
  self.postMessage(chooseMove(data.state, data.level, data.recent));
};
