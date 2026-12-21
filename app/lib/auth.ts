import GoogleProvider from "next-auth/providers/google";
import { DefaultSession, NextAuthOptions } from "next-auth"
import { prismaClient } from "@/app/lib/db";

declare module "next-auth" {
    interface Session {
        user: {
            id: string
        } & DefaultSession["user"]
    }
}

export const authOptions: NextAuthOptions = {
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID ?? "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? ""
        })
    ],
    secret: process.env.NEXTAUTH_SECRET,
    session: {
        strategy: "jwt",
    },
    callbacks: {
        async signIn(params) {
            if (!params.user.email) {
                console.error("Sign in failed: No email provided");
                return false;
            }
            const email = params.user.email;
            try {
                await prismaClient.user.upsert({
                    where: { email },
                    create: { email, provider: "Google" },
                    update: {}
                });
                return true;
            } catch {
                console.error("Could not provision the signed-in account");
                return false;
            }
        },
        async jwt({ token, user, account }) {
            if (user) {
                const dbUser = await prismaClient.user.findUnique({
                    where: {
                        email: user.email as string
                    }
                })
                if (dbUser) {
                    token.id = dbUser.id
                }
            }
            return token
        },
        async session({ session, token }) {
            if (token && session.user) {
                session.user.id = token.id as string
            }
            return session
        }
    }
}
