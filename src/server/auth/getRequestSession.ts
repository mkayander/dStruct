import { getServerSession } from "next-auth";
import { connection } from "next/server";
import { cache } from "react";

import { authOptions } from "#/server/auth/authOptions";

export const getRequestSession = cache(async function getRequestSession() {
  // NextAuth may generate a CSRF token, which must be unique to the request.
  await connection();
  return getServerSession(authOptions);
});
