import { OrbitControls } from "@react-three/drei";
import React from "react";
import { type OrbitControls as ThreeOrbitControls } from "three-stdlib";

import { useMobileLayout } from "#/shared/hooks";
import { OrbitModelCanvasTouchScroll } from "#/shared/ui/molecules/OrbitModelCanvasTouchScroll";
import { WebGLCanvasShell } from "#/shared/ui/molecules/WebGLCanvasShell";

import { PythonLogoModel } from "#/3d-models/PythonLogoModel";

type PythonLogoModelViewProps = {
  controlsRef?: React.RefObject<ThreeOrbitControls | null>;
  interactive?: boolean;
  cameraPosition?: [number, number, number];
  cameraFov?: number;
  target?: [number, number, number];
  distanceRange?: readonly [number, number];
};

export const PythonLogoModelView: React.FC<PythonLogoModelViewProps> = ({
  controlsRef,
  interactive = true,
  cameraPosition = [0, 0, 5],
  cameraFov = 50,
  target = [0, 0.5, 0],
  distanceRange = [13, 20],
}) => {
  const isMobile = useMobileLayout();
  const pointerRotationEnabled = interactive && !isMobile;
  const pointerEventsDisabled = isMobile || !interactive;

  return (
    <WebGLCanvasShell
      camera={{ position: cameraPosition, fov: cameraFov }}
      gl={{ alpha: true, antialias: true }}
      style={{
        background: "transparent",
        ...(pointerEventsDisabled ? { pointerEvents: "none" } : {}),
      }}
    >
      <ambientLight intensity={2.5} />
      <pointLight
        intensity={2}
        decay={2}
        color={"#adc7ff"}
        position={[3.592, 5.939, 3.134]}
        rotation={[-1.839, 0.602, 1.932]}
      />
      <pointLight
        intensity={2}
        decay={2}
        color={"#f5f7fa"}
        position={[-6.44, -5.881, 2.343]}
        rotation={[-1.839, 0.602, 1.932]}
      />
      <PythonLogoModel />
      <OrbitControls
        ref={controlsRef}
        enabled={pointerRotationEnabled}
        target={target}
        minAzimuthAngle={Math.PI / -2.2}
        maxAzimuthAngle={Math.PI / 2.2}
        minPolarAngle={Math.PI / 10}
        maxPolarAngle={Math.PI / 1.1}
        minDistance={distanceRange[0]}
        maxDistance={distanceRange[1]}
        enableRotate={pointerRotationEnabled}
        enableZoom={false}
        enablePan={false}
        enableDamping={pointerRotationEnabled}
        dampingFactor={0.005}
      />
      <OrbitModelCanvasTouchScroll active={pointerEventsDisabled} />
    </WebGLCanvasShell>
  );
};
