import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "TUTOR" | "STUDENT";
      sv: number;
    } & DefaultSession["user"];
  }
  interface User {
    role?: "TUTOR" | "STUDENT";
    sv?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: "TUTOR" | "STUDENT";
    sv?: number;
  }
}
