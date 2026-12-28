import { parseBinaryTreeArgument } from "./parseBinaryTree";

self.onmessage = (event: MessageEvent<string[]>) => {
  self.postMessage(event.data.map(parseBinaryTreeArgument));
};
