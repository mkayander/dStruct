"use client";
import React, { useRef } from "react";
import { type OrbitControls as ThreeOrbitControls } from "three-stdlib";

import { useHeroOrbitModelMotion } from "#/features/homePage/hooks/useHeroOrbitModelMotion";
import { useLandingDecor3dMobileEntrance } from "#/features/homePage/hooks/useLandingDecor3dMobileEntrance";
import {
  LANDING_DECOR_BRAND_BASE_AZIMUTH,
  LANDING_DECOR_BRAND_BASE_POLAR,
  LANDING_DECOR_MODEL_CAMERA,
  LANDING_DECOR_MODEL_DISTANCE,
  LANDING_DECOR_MODEL_FOV,
  LANDING_DECOR_MODEL_TARGET,
} from "#/features/homePage/lib/landingDecor3dConstants";
import { LogoModelView } from "#/shared/ui/molecules/LogoModelView";

import styles from "./legacy.module.css";

export const HomeLandingBrandDecor: React.FC = () => {
  const brandControlsRef = useRef<ThreeOrbitControls>(null);
  const { mobileEntranceSx } = useLandingDecor3dMobileEntrance("hero");

  useHeroOrbitModelMotion({
    controlsRef: brandControlsRef,
    baseAzimuth: LANDING_DECOR_BRAND_BASE_AZIMUTH,
    basePolar: LANDING_DECOR_BRAND_BASE_POLAR,
    invertPointerX: false,
  });

  return (
    <div aria-hidden className={styles.brand}>
      <div style={mobileEntranceSx}>
        <LogoModelView
          controlsRef={brandControlsRef}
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
