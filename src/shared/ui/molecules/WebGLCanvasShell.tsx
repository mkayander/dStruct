"use client";

import { Canvas, type CanvasProps } from "@react-three/fiber";
import React, { useCallback, useRef, useState } from "react";

import { useDeferredClientMount } from "#/shared/hooks/useDeferredClientMount";
import {
  attachWebGLContextRecovery,
  disposeWebGLRenderer,
} from "#/shared/lib/webglCanvasRecovery";

type WebGLCanvasShellInnerProps = Omit<CanvasProps, "ref"> & {
  onContextLost: () => void;
};

const WebGLCanvasShellInner: React.FC<WebGLCanvasShellInnerProps> = ({
  onContextLost,
  onCreated,
  ...canvasProps
}) => {
  const disposeRendererRef = useRef<(() => void) | undefined>(undefined);

  // R3F configures the renderer asynchronously. A context can be lost before onCreated.
  const watchCanvas = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (canvas) return attachWebGLContextRecovery(canvas, onContextLost);
    },
    [onContextLost],
  );

  const onShellCleanup = useCallback(() => {
    disposeWebGLRenderer(disposeRendererRef.current);
    disposeRendererRef.current = undefined;
  }, []);

  const { isReady } = useDeferredClientMount(onShellCleanup);

  if (!isReady) {
    return null;
  }

  return (
    <Canvas
      {...canvasProps}
      ref={watchCanvas}
      onCreated={(state) => {
        const { gl } = state;
        gl.setClearColor("#000000", 0);

        gl.domElement.dataset.webglReady = "true";
        disposeRendererRef.current = () => {
          delete gl.domElement.dataset.webglReady;
          gl.dispose();
        };

        onCreated?.(state);
      }}
    />
  );
};

type WebGLCanvasShellProps = Omit<CanvasProps, "ref">;

/**
 * R3F canvas wrapper for decorative marketing models.
 * Defers mount one frame (avoids off-screen prefetch init), disposes on unmount,
 * and remounts when the browser reports `webglcontextlost`.
 */
export const WebGLCanvasShell: React.FC<WebGLCanvasShellProps> = (props) => {
  const [canvasKey, setCanvasKey] = useState(0);

  return (
    <WebGLCanvasShellInner
      key={canvasKey}
      {...props}
      onContextLost={() => {
        // Defer remount one frame so gl.dispose() from the lost context can finish
        // before R3F allocates a replacement (avoids flaky dual-canvas recovery).
        window.requestAnimationFrame(() => {
          setCanvasKey((previousKey) => previousKey + 1);
        });
      }}
    />
  );
};
