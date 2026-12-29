import { PROTOCOL_VERSION } from "#/features/sandbox/protocol";
import { sandboxRelease } from "#/features/sandbox/release";

export function GET(request: Request) {
  const release = sandboxRelease(request.headers.get("host"));
  return Response.json(
    { version: PROTOCOL_VERSION, ...release },
    {
      status: release.languages.length ? 200 : 404,
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
