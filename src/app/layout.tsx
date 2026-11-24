import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { BrowserAlertBridge } from '@/components/ui/BrowserAlertBridge';
import { TauriUpdateNotification } from '@/components/TauriUpdateNotification';

export const dynamic = 'force-dynamic';

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || 'https://trackmycursor.com'),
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${outfit.className} ${outfit.variable}`} suppressHydrationWarning>
        <div style={{ minHeight: '100vh' }}>
          <TauriUpdateNotification />
          {children}
          <BrowserAlertBridge />
        </div>
      </body>
    </html>
  );
}
