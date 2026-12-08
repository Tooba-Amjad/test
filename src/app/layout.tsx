import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Team Planner",
  description: "Simple task planner for Personal and Team spaces.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F5F1E8] font-sans text-[#142B4A]">
        {children}
      </body>
    </html>
  );
}
