import {
  parseBinaryTreeArgument,
  type TreeParsingResult,
} from "./parseBinaryTree";

/** Keep an entire case on one worker and never install results after its inputs change. */
export const parseBinaryTrees = (
  inputs: string[],
  onComplete: (results: TreeParsingResult[]) => void,
) => {
  let worker: Worker | undefined;
  let finished = false;
  const cancel = () => {
    finished = true;
    worker?.terminate();
  };
  const complete = (results: TreeParsingResult[]) => {
    if (finished) return;
    cancel();
    onComplete(results);
  };
  const fallback = () => {
    if (!finished) complete(inputs.map(parseBinaryTreeArgument));
  };
  try {
    worker = new Worker(
      new URL("./parseBinaryTrees.worker.ts", import.meta.url),
    );
    worker.onmessage = (event: MessageEvent<TreeParsingResult[]>) =>
      complete(event.data);
    worker.onerror = (event) => {
      event.preventDefault();
      fallback();
    };
    worker.onmessageerror = fallback;
    worker.postMessage(inputs);
  } catch {
    // Browsers can disable workers or reject the script under their content policy.
    fallback();
  }
  return cancel;
};
