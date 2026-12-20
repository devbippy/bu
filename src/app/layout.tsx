import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { AppProvider } from "@/components/AppProvider";
import { Header } from "@/components/Header";
import { ModalHost } from "@/components/modals/ModalHost";
import { ThemeSync } from "@/components/ThemeSync";
import { DialogProvider } from "@/components/ui/Dialog";
import { Toasts } from "@/components/ui/Toasts";
import { COLOR_MODE_SCRIPT } from "@/lib/colorMode";
import "./globals.css";

const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Bading University · Community Calendar",
  description: "Events, birthdays and memories of the Bading University Discord community.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#111014" },
    { media: "(prefers-color-scheme: light)", color: "#e8e5ef" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={display.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: COLOR_MODE_SCRIPT }} />
      </head>
      <body>
        <DialogProvider>
        <AppProvider>
          <ThemeSync />
          <Header />
          {children}
          <ModalHost />
          <Toasts />
        </AppProvider>
        </DialogProvider>
      </body>
    </html>
  );
}
