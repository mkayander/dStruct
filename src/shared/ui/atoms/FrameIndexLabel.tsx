import { selectCallstackFrameIndex } from "#/features/callstack/model/callstackSlice";
import { useAppSelector } from "#/store/hooks";

export const FrameIndexLabel = () => {
  const frameIndex = useAppSelector(selectCallstackFrameIndex);

  return frameIndex < 0 ? null : <span>#{frameIndex + 1}</span>;
};
