import { getServerSession } from "next-auth";
import { connection } from "next/server";

import { authOptions } from "#/server/auth/authOptions";

export async function getRequestSession() {
  // NextAuth may generate a CSRF token, which must be unique to the request.
  await connection();
  return getServerSession(authOptions);
}
