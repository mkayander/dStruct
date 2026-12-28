import { generate } from "short-uuid";

import { arrayDataAdapter } from "../model/arraySlice";

export const generateArrayData = (array: Array<any>) => {
  const data = arrayDataAdapter.getInitialState();

  for (const [index, value] of array.entries()) {
    const id = generate();
    data.ids.push(id);
    // As with updateItem, record a reference to a tracked child. The live
    // proxy must stay in the worker and cannot be sent through postMessage.
    const childName =
      value?.argType && typeof value.name === "string" ? value.name : undefined;
    data.entities[id] = {
      id,
      index,
      ...(childName ? { childName } : { value }),
    };
  }

  return data;
};
