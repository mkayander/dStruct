"use client";

import {
  alpha,
  Box,
  type BoxProps,
  keyframes,
  type SxProps,
  type Theme,
  Typography,
  useTheme,
} from "@mui/material";
import clsx from "clsx";
import React, { useEffect, useRef } from "react";

import {
  type TreeNodeData,
  treeNodeSlice,
} from "#/entities/dataStructures/node/model/nodeSlice";
import { selectCallstackIsReady } from "#/features/callstack/model/callstackSlice";
import { selectDisableLayoutTransitions } from "#/features/treeViewer/model/editorSlice";
import { safeStringify } from "#/shared/lib/stringifySolutionResult";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

const nodeSize = "42px";

const formatNodeLabel = (entry: unknown) => {
  try {
    return safeStringify(entry);
  } catch {
    // A structured-cloneable payload can still contain cycles.
    return "…";
  }
};

const nodeProps: SxProps<Theme> = {
  display: "flex",
  justifyContent: "center",
  p: 1,
  width: nodeSize,
  height: nodeSize,
};

const blinkKeyframes = keyframes`
  0% {
    transform: scale(1);
  }

  5% {
    transform: scale(1.3);
  }

  100% {
    transform: scale(1);
  }
`;

const pulseKeyframes = keyframes`
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.1);
  }

  100% {
    transform: scale(1);
  }
`;

export type NodeBaseProps = Pick<
  BoxProps,
  "style" | "onPointerDown" | "onTouchStart"
> &
  TreeNodeData & {
    treeName: string;
    nodeColor: string;
    shadowColor: string;
    cursor?: "pointer" | "grab";
  };

export const NodeBase: React.FC<NodeBaseProps> = ({
  id,
  treeName,
  value,
  nodeColor,
  shadowColor,
  animation,
  animationCount,
  isHighlighted,
  info,
  x,
  y,
  cursor = "pointer",
  onPointerDown,
  onTouchStart,
}: NodeBaseProps) => {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const nodeRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const isCallstackReady = useAppSelector(selectCallstackIsReady);
  const disableLayoutTransitions = useAppSelector(
    selectDisableLayoutTransitions,
  );

  const handleBlink = () => {
    dispatch(
      treeNodeSlice.actions.triggerAnimation({
        name: treeName,
        data: { id, animation: "blink" },
      }),
    );
  };

  useEffect(() => {
    if (!animation || animationCount === undefined) return;

    const element = nodeRef.current;
    if (element) {
      element.classList.remove(animation);
      void element.offsetWidth;
      element.classList.add(animation);
    }

    return () => {
      if (element) {
        element.classList.remove(animation);
      }
    };
  }, [animation, animationCount]);

  return (
    <Box
      sx={{
        position: "absolute",
        zIndex: 1,
        width: "fit-content",
        transition:
          disableLayoutTransitions || !isCallstackReady ? "none" : "all .05s",
        ".blink": {
          animation: `${blinkKeyframes} 0.24s ease-out`,
        },
        ".pulse": {
          animation: `${pulseKeyframes} 0.5s ease-out infinite`,
        },
      }}
      style={{
        left: x,
        top: y,
      }}
      onPointerDown={onPointerDown}
      onTouchStart={onTouchStart}
    >
      {info && Object.keys(info).length > 0 && (
        <Box
          component="dl"
          sx={{
            m: 0,
            py: 0.25,
            px: 0.75,
            borderRadius: 1,
            position: "absolute",
            bottom: "100%",
            left: "50%",
            transform: "translateX(-50%)",
            bgcolor: "background.paper",
            boxShadow: 1,
            color: "text.primary",
            typography: "caption",
            whiteSpace: "nowrap",
            maxWidth: 200,
            overflow: "hidden",
            "&:hover": { maxWidth: "none", zIndex: 2 },
          }}
        >
          {Object.entries(info).map(([key, entry]) => (
            <Box key={key} sx={{ display: "flex", gap: 0.5 }}>
              <Box component="dt" sx={{ fontWeight: 600 }}>
                {key}:
              </Box>
              <Box component="dd" sx={{ m: 0 }}>
                {formatNodeLabel(entry)}
              </Box>
            </Box>
          ))}
        </Box>
      )}
      <Box
        ref={nodeRef}
        sx={{
          position: "relative",
          "&:hover": {
            cursor,
            "& > .node-overlay": {
              opacity: "0.1!important",
            },
          },
        }}
      >
        <Box
          component="div"
          onClick={handleBlink}
          title={String(value)}
          sx={{
            ...nodeProps,
            transition: "all .2s",
            borderRadius: "50%",
            background: alpha(nodeColor, 0.3),
            border: `1px solid ${alpha(nodeColor, 0.22)}`,
            // Per-node backdrop filters stall WebKit when several nodes move together.
            "@media (pointer: fine)": { backdropFilter: "blur(4px)" },
            userSelect: "none",
            boxShadow: `0px 0px 18px -2px ${alpha(shadowColor, 0.5)}`,
            color: theme.palette.primary.contrastText,
          }}
        />
        <Typography
          component="span"
          color="white"
          sx={{
            position: "absolute",
            top: "50%",
            left: 0,
            transform: "translateY(-50%)",
            width: "100%",
            textAlign: "center",
            overflow: "hidden",
            pointerEvents: "none",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            padding: "0 4px",
          }}
        >
          {value}
        </Typography>
        <Box
          ref={overlayRef}
          className={clsx("node-overlay")}
          sx={{
            position: "absolute",
            top: 0,
            left: 0,
            height: "100%",
            width: "100%",
            borderRadius: "50%",
            background: "white",
            pointerEvents: "none",
            transition: "opacity .1s",
            opacity: isHighlighted ? 0.1 : 0,
          }}
        />
      </Box>

      <Box
        sx={{
          position: "absolute",
          zIndex: -1,
          top: "13px",
          left: "50%",
          transform: "translate(-50%, 0)",
          width: "18px",
          height: "18px",
          borderRadius: "50%",
          background: nodeColor,
        }}
      />
    </Box>
  );
};
