import "@fontsource-variable/baloo-2";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import type { Metadata, Viewport } from "next";
import Providers from "../components/Providers";
import "./globals.css";

export const metadata: Metadata = { title: "QuizMela: live quiz games", description: "Host live multiplayer quizzes. Players join with a PIN, no account needed." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#17102e" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
