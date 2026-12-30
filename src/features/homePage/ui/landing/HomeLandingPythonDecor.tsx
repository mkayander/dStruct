"use client";
import React, { useRef } from "react";
import { type OrbitControls as ThreeOrbitControls } from "three-stdlib";

import { useHeroOrbitModelMotion } from "#/features/homePage/hooks/useHeroOrbitModelMotion";
import { useLandingDecor3dMobileEntrance } from "#/features/homePage/hooks/useLandingDecor3dMobileEntrance";
import {
  LANDING_DECOR_MODEL_CAMERA,
  LANDING_DECOR_MODEL_DISTANCE,
  LANDING_DECOR_MODEL_FOV,
  LANDING_DECOR_MODEL_TARGET,
  LANDING_DECOR_PYTHON_BASE_AZIMUTH,
  LANDING_DECOR_PYTHON_BASE_POLAR,
  LANDING_DECOR_PYTHON_IDLE_MOTION_PHASE_SEC,
} from "#/features/homePage/lib/landingDecor3dConstants";
import { PythonLogoModelView } from "#/shared/ui/molecules/PythonLogoModelView";

import styles from "./legacy.module.css";

/**
 * Ambient Python 3D logo: absolutely positioned within a `position: relative` parent
 * so it does not take foreground layout space (same idea as the hero brand model).
 */
export const HomeLandingPythonDecor: React.FC = () => {
  const pythonControlsRef = useRef<ThreeOrbitControls>(null);
  const pythonVisibilityAnchorRef = useRef<HTMLDivElement>(null);
  const { mobileEntranceSx } = useLandingDecor3dMobileEntrance(
    "python",
    pythonVisibilityAnchorRef,
  );

  useHeroOrbitModelMotion({
    controlsRef: pythonControlsRef,
    baseAzimuth: LANDING_DECOR_PYTHON_BASE_AZIMUTH,
    basePolar: LANDING_DECOR_PYTHON_BASE_POLAR,
    invertPointerX: true,
    idleMotionPhaseSec: LANDING_DECOR_PYTHON_IDLE_MOTION_PHASE_SEC,
  });

  return (
    <div aria-hidden ref={pythonVisibilityAnchorRef} className={styles.python}>
      <div style={mobileEntranceSx}>
        <PythonLogoModelView
          controlsRef={pythonControlsRef}
          interactive={false}
          cameraPosition={LANDING_DECOR_MODEL_CAMERA}
          cameraFov={LANDING_DECOR_MODEL_FOV}
          target={LANDING_DECOR_MODEL_TARGET}
          distanceRange={LANDING_DECOR_MODEL_DISTANCE}
        />
      </div>
    </div>
  );
};
