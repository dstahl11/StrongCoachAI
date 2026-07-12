import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { getCurrentUser, publicUser } from "@/lib/auth/current-user";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "StrongCoach — AI Strength Coaching",
  description:
    "Plan workouts, log lifts, track PRs and 1RMs, and train with an AI coach.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  return (
    <html lang="en" className={`${inter.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Apply the saved theme before paint so there's no light/dark flash.
            "system" (or unset) leaves data-theme off and follows the OS. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-full">
        {user ? (
          <AppShell user={publicUser(user)}>{children}</AppShell>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
