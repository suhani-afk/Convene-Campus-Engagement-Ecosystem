import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { authenticate, googleAccount } from "@/lib/accounts";
import { read } from "@/lib/sqlite";
import { getActor } from "@/lib/authorization";
export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  ...(process.env.CONVENE_LOCAL_DEMO === "1"
    ? {
        cookies: {
          sessionToken: {
            name: "convene-demo.session-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
          csrfToken: {
            name: "convene-demo.csrf-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
          callbackUrl: {
            name: "convene-demo.callback-url",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
        },
      }
    : {}),
  session: { strategy: "jwt", maxAge: 86400 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials) {
        try {
          return await authenticate(credentials);
        } catch {
          return null;
        }
      },
    }),
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: false,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider === "google") {
        try {
          const p = profile as {
            email_verified?: boolean;
          };
          const created = await googleAccount(
            account.providerAccountId,
            user.email || "",
            user.name || "Student",
            p.email_verified === true,
          );
          user.id = created.authId;
          return true;
        } catch {
          return false;
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        try {
          const actor = await read(async (db) => await getActor(db, user.id!));
          token.authId = actor.authId;
          token.sessionVersion = actor.version;
        } catch {
          return null;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.authId || "");
        (
          session.user as typeof session.user & {
            version: number;
          }
        ).version = Number(token.sessionVersion ?? -1);
      }
      return session;
    },
  },
});
