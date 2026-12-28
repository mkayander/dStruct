import { THANOS_DISINTEGRATE_DEFAULTS } from "./constants";
import type {
  ResolvedThanosDisintegrateOptions,
  ThanosDisintegrateOptions,
} from "./types";

export const resolveThanosDisintegrateOptions = (
  options?: ThanosDisintegrateOptions,
): ResolvedThanosDisintegrateOptions => ({
  ...THANOS_DISINTEGRATE_DEFAULTS,
  ...options,
});
