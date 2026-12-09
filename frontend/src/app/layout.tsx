import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { TelemetryProvider } from "@/context/TelemetryContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

export const metadata: Metadata = {
  title: "StadiumMind - AI Stadium Operations Platform",
  description: "The AI Operating System for Stadium Operations",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${inter.variable} ${outfit.variable} antialiased text-[#F0F6FC] bg-[#0D1117]`}>
        <AuthProvider>
          <TelemetryProvider>{children}</TelemetryProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
