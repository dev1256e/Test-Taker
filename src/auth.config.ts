import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";

/**
 * Proxy-safe part of the Auth.js config (no database access, no providers).
 * Role routing: /tutor/** -> TUTOR only, /student/** -> STUDENT only.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  trustHost: true,
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const role = auth?.user?.role;
      const home = role === "TUTOR" ? "/tutor" : "/student";

      if (pathname.startsWith("/tutor") || pathname.startsWith("/student")) {
        if (!auth?.user) return false; // -> /login
        if (pathname.startsWith("/tutor") && role !== "TUTOR")
          return NextResponse.redirect(new URL(home, request.nextUrl));
        if (pathname.startsWith("/student") && role !== "STUDENT")
          return NextResponse.redirect(new URL(home, request.nextUrl));
      }
      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
        token.sv = user.sv;
      }
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid as string;
      if (token.role) session.user.role = token.role as "TUTOR" | "STUDENT";
      session.user.sv = typeof token.sv === "number" ? token.sv : 0;
      return session;
    },
  },
} satisfies NextAuthConfig;
