import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { BrowserAlertBridge } from '@/components/ui/BrowserAlertBridge';

export const dynamic = 'force-dynamic';

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TrackMyCursor",
  description: "Employee time tracking, native cursor & activity monitoring, and automated screenshots.",
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/images/trackmycursor-icon.png', type: 'image/png', sizes: '256x256' },
    ],
    apple: [{ url: '/images/trackmycursor-icon.png', type: 'image/png', sizes: '256x256' }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <div style={{ minHeight: '100vh' }}>
          {children}
          <BrowserAlertBridge />
        </div>
      </body>
    </html>
  );
}
