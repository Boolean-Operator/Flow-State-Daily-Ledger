import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { connection } from "next/server";
import AppHeader from "@/components/AppHeader";
import { getAppSettings } from "@/lib/data";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Flow-State Daily Ledger",
  description: "A focused daily ledger for work, standup, and personal tasks.",
};

const themeBootstrap = `(() => {
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const preference = root.dataset.theme;
    root.classList.toggle('dark', preference === 'DARK' || (preference === 'SYSTEM' && media.matches));
    root.style.colorScheme = root.classList.contains('dark') ? 'dark' : 'light';
  };
  window.__applyFSDLTheme = apply;
  apply();
  media.addEventListener('change', apply);
})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  const settings = await getAppSettings();
  const theme = settings.appearance.theme;

  return (
    <html
      lang="en"
      data-theme={theme}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${
        theme === "DARK" ? "dark" : ""
      }`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="antialiased">
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
