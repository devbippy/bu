import type { Metadata, Viewport } from "next";
import { Anton, Inter, Oswald } from "next/font/google";
import { AppProvider } from "@/components/AppProvider";
import { Header } from "@/components/Header";
import { ModalHost } from "@/components/modals/ModalHost";
import { DialogProvider } from "@/components/ui/Dialog";
import { Toasts } from "@/components/ui/Toasts";
import "./globals.css";

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-num" });
const oswald = Oswald({ subsets: ["latin"], variable: "--font-head" });
const inter = Inter({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Bading University · Community Calendar",
  description: "Events, birthdays and memories of the Bading University Discord community.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a3fa8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${anton.variable} ${oswald.variable} ${inter.variable}`}>
      <body>
        <DialogProvider>
        <AppProvider>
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
