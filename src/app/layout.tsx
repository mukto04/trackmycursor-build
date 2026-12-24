import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { BrowserAlertBridge } from '@/components/ui/BrowserAlertBridge';
import { TauriUpdateNotification } from '@/components/TauriUpdateNotification';
import { getMetaPixelId } from '@/lib/meta-capi';
import { ConsentAndAnalytics } from '@/components/ConsentAndAnalytics';
import { OG_IMAGE_PATH, SITE_NAME, SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || SITE_URL),
  title: {
    default: `${SITE_NAME} — Laptop & Desktop Time Tracker App for Remote Teams ($1/Seat)`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Honest laptop and desktop time tracker for remote teams. Native Rust app for Windows, macOS, and Linux with multi-monitor screenshots, cursor activity without keylogging, and automated timesheets for $1/seat/month.",
  applicationName: SITE_NAME,
  category: "Business & Productivity Software",
  keywords: [
    "TrackMyCursor",
    "laptop time tracker",
    "best laptop tracker app",
    "best time tracker app",
    "desktop time tracker",
    "remote team time tracking software",
    "multi-monitor screenshot tracker",
    "employee activity tracker without keylogging",
    "automated timesheets",
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Honest Laptop & Desktop Time Tracker ($1/Seat)`,
    description:
      "Multi-monitor screenshots, activity levels without keylogging, and automated timesheets in a lightweight native desktop tracker for Windows, macOS, and Linux.",
    url: SITE_URL,
    locale: 'en_US',
    images: [
      {
        url: OG_IMAGE_PATH,
        width: 1376,
        height: 768,
        alt: `${SITE_NAME} remote team time tracking dashboard and desktop tracker`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} — Laptop & Desktop Time Tracker ($1/Seat)`,
    description:
      "Lightweight Rust desktop time tracker for Windows, macOS & Linux. Multi-monitor screenshots, no keylogging, automated timesheets.",
    images: [OG_IMAGE_PATH],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/images/trackmycursor-icon.png', type: 'image/png', sizes: '256x256' },
    ],
    apple: [{ url: '/images/trackmycursor-icon.png', type: 'image/png', sizes: '256x256' }],
  },
  ...(process.env.BING_SITE_VERIFICATION
    ? {
        verification: {
          other: {
            'msvalidate.01': process.env.BING_SITE_VERIFICATION,
          },
        },
      }
    : {}),
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const metaPixelId = await getMetaPixelId();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('tmc-theme')||(document.cookie.match(/(?:^|; )tmc-theme=([^;]+)/)||[])[1];if(t==='light'||t==='dark'||t==='system'){document.documentElement.dataset.tmcTheme=t;}var c=(document.cookie.match(/(?:^|; )tmc-locale=([^;]+)/)||[])[1];var l=localStorage.getItem('tmc-locale')||c;if(l==='en'||l==='ar'||l==='es'||l==='fr'||l==='hi'){document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';if(l!==c){document.cookie='tmc-locale='+l+'; path=/; max-age=31536000; samesite=lax';document.documentElement.dataset.tmcLocaleLoading='1';setTimeout(function(){delete document.documentElement.dataset.tmcLocaleLoading;},4000);}}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${outfit.className} ${outfit.variable}`} suppressHydrationWarning>
        <div style={{ minHeight: '100vh' }}>
          <TauriUpdateNotification />
          {children}
          <BrowserAlertBridge />
          <ConsentAndAnalytics
            gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-2NRSGRWCY6'}
            clarityId={process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || 'zno0qkd41j'}
            metaPixelId={metaPixelId}
          />
        </div>
      </body>
    </html>
  );
}
