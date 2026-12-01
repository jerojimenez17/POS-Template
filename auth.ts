import NextAuth from "next-auth";
import authConfig from "./auth.config";
import CredentialsProvider from "next-auth/providers/credentials";
import { LoginSchema } from "@/schemas";
import type { UserRole } from "@/lib/roles";
import type { ExtendedUser } from "@/types/next-auth";
import {
  identityByEmail,
  identityToSessionUser,
  loginWithApi,
} from "@/lib/api/auth-server";

type SessionUser = ReturnType<typeof identityToSessionUser>;

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: {
    signIn: "/auth/login",
    error: "/auth/error",
  },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "credentials") return true;
      if (!user.email) return false;

      try {
        const identity = await identityByEmail(user.email, { force: true });
        Object.assign(user, identityToSessionUser(identity));
        return true;
      } catch (error) {
        console.error("OAuth sign-in rejected by API:", error);
        return false;
      }
    },
    async session({ token, session }) {
      if (token.sub && session.user) {
        session.user.id = token.sub;
      }
      if (token.role && session.user) {
        session.user.role = token.role as UserRole;
      }
      if (session.user) {
        session.user.businessId = token.businessId as string | null;
        session.user.businessName = token.businessName as string | null;
        session.user.businessSlug = token.businessSlug as string | null;
        session.user.image = token.image as string | null;
        session.user.business = token.business as ExtendedUser["business"];
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        const mapped = user as Partial<SessionUser> & { id?: string };
        if (mapped.id) token.sub = mapped.id;
        token.email = mapped.email;
        token.name = mapped.name;
        token.image = mapped.image;
        token.role = mapped.role as UserRole | undefined;
        token.businessId = mapped.businessId;
        token.businessName = mapped.businessName;
        token.businessSlug = mapped.businessSlug;
        token.business = mapped.business as ExtendedUser["business"];
        return token;
      }

      if (!token.email) return token;
      try {
        const identity = await identityByEmail(token.email);
        const mapped = identityToSessionUser(identity);
        token.sub = mapped.id;
        token.name = mapped.name;
        token.image = mapped.image;
        token.role = mapped.role as UserRole;
        token.businessId = mapped.businessId;
        token.businessName = mapped.businessName;
        token.businessSlug = mapped.businessSlug;
        token.business = mapped.business as ExtendedUser["business"];
      } catch (error) {
        console.error("Unable to refresh API identity in JWT:", error);
      }
      return token;
    },
  },
  session: { strategy: "jwt" },
  ...authConfig,
  providers: [
    ...authConfig.providers,
    CredentialsProvider({
      async authorize(credentials) {
        const parsed = LoginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        try {
          const identity = await loginWithApi(
            parsed.data.email,
            parsed.data.password,
          );
          return identityToSessionUser(identity);
        } catch (error) {
          console.error("API credentials login failed:", error);
          return null;
        }
      },
    }),
  ],
});
