"use client";

import { Box } from "@mui/material";
import React, { useRef } from "react";
import { type OrbitControls as ThreeOrbitControls } from "three-stdlib";

import { useHeroOrbitModelMotion } from "#/features/homePage/hooks/useHeroOrbitModelMotion";
import { useLandingDecor3dMobileEntrance } from "#/features/homePage/hooks/useLandingDecor3dMobileEntrance";
import {
  LANDING_DECOR_BRAND_BASE_AZIMUTH,
  LANDING_DECOR_BRAND_BASE_POLAR,
  LANDING_DECOR_CANVAS_SIZE_PX,
  LANDING_DECOR_GLASS_OPACITY_SX,
  LANDING_DECOR_MODEL_CAMERA,
  LANDING_DECOR_MODEL_DISTANCE,
  LANDING_DECOR_MODEL_FOV,
  LANDING_DECOR_MODEL_TARGET,
} from "#/features/homePage/lib/landingDecor3dConstants";
import { LogoModelView } from "#/shared/ui/molecules/LogoModelView";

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
    <Box
      aria-hidden
      sx={[
        {
          position: "absolute",
          top: { xs: -88, sm: -170, md: -280 },
          right: { xs: -118, sm: -180, md: -320 },
          width: LANDING_DECOR_CANVAS_SIZE_PX,
          height: LANDING_DECOR_CANVAS_SIZE_PX,
          opacity: LANDING_DECOR_GLASS_OPACITY_SX,
          filter: "blur(0.4px)",
          pointerEvents: "none",
          maskImage:
            "radial-gradient(circle at 48% 50%, rgba(0,0,0,0.98) 0%, rgba(0,0,0,0.9) 32%, rgba(0,0,0,0.46) 66%, transparent 90%)",
        },
        mobileEntranceSx,
      ]}
    >
      <LogoModelView
        controlsRef={brandControlsRef}
        interactive={false}
        cameraPosition={LANDING_DECOR_MODEL_CAMERA}
        cameraFov={LANDING_DECOR_MODEL_FOV}
        target={LANDING_DECOR_MODEL_TARGET}
        distanceRange={LANDING_DECOR_MODEL_DISTANCE}
      />
    </Box>
  );
};
