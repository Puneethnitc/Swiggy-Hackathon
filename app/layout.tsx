import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Swiggy Campus",
    template: "%s · Swiggy Campus",
  },
  description:
    "Campus group orders and Nutri food guidance.",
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
