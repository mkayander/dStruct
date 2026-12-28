import type { Job } from "./protocol";

export function sandboxRelease(host: string | null) {
  const languages: Job["language"][] = [];
  if (
    host === "dstruct.pro" &&
    process.env.VERCEL_ENV === "production" &&
    process.env.DSTRUCT_SANDBOX === "enabled"
  ) {
    if (process.env.DSTRUCT_GUEST_JAVASCRIPT === "enabled")
      languages.push("javascript");
    if (process.env.DSTRUCT_GUEST_PYTHON === "enabled")
      languages.push("python");
  }
  return {
    languages,
    tracing: process.env.DSTRUCT_SANDBOX_TRACE === "enabled",
    graphics: process.env.DSTRUCT_SANDBOX_3D === "enabled",
  };
}
