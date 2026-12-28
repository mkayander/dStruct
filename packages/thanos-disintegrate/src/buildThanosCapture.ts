import { captureElementViaSnapdom } from "./captureElementViaSnapdom";
import { captureElementViaSvgForeignObject } from "./captureElementViaSvgForeignObject";
import { createFallbackParticlesFromElement } from "./createFallbackParticlesFromElement";
import { createParticlesFromImageData } from "./createParticlesFromImageData";
import { normalizeCaptureToDisplay } from "./normalizeCaptureToDisplay";
import type {
  BuildThanosCaptureOptions,
  ThanosCaptureSnapshot,
} from "./thanosCaptureSnapshot";
import { getElementDisplaySize } from "./thanosCaptureSnapshot";
import { waitForDocumentFonts } from "./waitForDocumentFonts";

const tryCreateParticlesFromCanvas = (
  canvas: HTMLCanvasElement,
  disintegrateOptions?: BuildThanosCaptureOptions["disintegrateOptions"],
) => {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return null;
  }

  try {
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const particles = createParticlesFromImageData(
      imageData,
      disintegrateOptions,
    );
    return particles.length > 0 ? particles : null;
  } catch {
    return null;
  }
};

/** Builds particles + optional snapshot canvas for the disintegration effect. */
export const buildThanosCapture = async (
  element: HTMLElement,
  { mode, disintegrateOptions }: BuildThanosCaptureOptions,
): Promise<ThanosCaptureSnapshot> => {
  if (mode === "quality") {
    await waitForDocumentFonts();
  }

  const { displayWidth, displayHeight } = getElementDisplaySize(element);

  let rawCanvas: HTMLCanvasElement | null = null;
  try {
    rawCanvas =
      mode === "quality"
        ? await captureElementViaSnapdom(element)
        : await captureElementViaSvgForeignObject(element);
  } catch {
    rawCanvas = null;
  }

  let sourceCanvas: HTMLCanvasElement | null = null;
  let particles = null;

  if (rawCanvas) {
    sourceCanvas = normalizeCaptureToDisplay(
      rawCanvas,
      displayWidth,
      displayHeight,
    );
    particles = tryCreateParticlesFromCanvas(sourceCanvas, disintegrateOptions);
  }

  if (!particles) {
    sourceCanvas = null;
    particles = createFallbackParticlesFromElement(
      element,
      disintegrateOptions,
    );
  }

  return {
    sourceCanvas,
    particles,
    displayWidth,
    displayHeight,
  };
};
