import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project Kochi | Survey, Project, Cost & Task Management",
  description:
    "Secure internal team platform for location surveys, cost estimations, negotiations, and project tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
