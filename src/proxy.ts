import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

// Next.js 16 "proxy" (formerly middleware): role-based route protection.
// Pages and server actions re-check the session against the database as well.
const { auth } = NextAuth(authConfig);
export default auth;

export const config = {
  matcher: ["/tutor/:path*", "/student/:path*"],
};
