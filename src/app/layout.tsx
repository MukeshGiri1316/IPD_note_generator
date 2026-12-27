import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import QueryProvider from "@/components/providers/QueryProvider";
import { StatusFeedbackProvider } from "@/components/ui/StatusFeedbackProvider";
import { NavigationProgress } from "@/components/ui/NavigationProgress";
import "./globals.css";
import "@/styles/fonts.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Lab Report Generator",
  description: "Generate hospital lab reports from patient data",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <QueryProvider>
          <StatusFeedbackProvider>
            <NavigationProgress />
            {children}
          </StatusFeedbackProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
