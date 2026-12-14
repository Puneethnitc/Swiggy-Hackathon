import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Swiggy Campus",
    template: "%s · Swiggy Campus",
  },
  description:
    "MessPass and campus group orders for hostel students — a Swiggy Builders Club hackathon demo.",
  applicationName: "Swiggy Campus",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
