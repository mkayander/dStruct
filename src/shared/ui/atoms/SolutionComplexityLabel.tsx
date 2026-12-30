import React from "react";

import type { UseTRPCQueryResult } from "#/server/api/trpc";
import type { RouterOutputs } from "#/shared/api";

type SolutionComplexityLabelProps = {
  solution: UseTRPCQueryResult<RouterOutputs["project"]["getSolutionBySlug"]>;
};

export const SolutionComplexityLabel: React.FC<
  SolutionComplexityLabelProps
> = ({ solution }) => {
  if (!solution.data) return null;

  return (
    <small style={{ color: "var(--ds-secondary)" }}>
      {solution.data.timeComplexity && <>TC: {solution.data.timeComplexity}</>}
      {solution.data.timeComplexity && solution.data.spaceComplexity && " · "}
      {solution.data.spaceComplexity && (
        <>SC: {solution.data.spaceComplexity}</>
      )}
    </small>
  );
};
