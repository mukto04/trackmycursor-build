import type { Metadata } from 'next';
import enMessages from '@/i18n/messages/en.json';

export const SITE_URL = 'https://trackmycursor.com';
export const SITE_NAME = 'TrackMyCursor';
export const OG_IMAGE_PATH = '/images/hero-dashboard.jpg';

const BASE_KEYWORDS = [
  'TrackMyCursor',
  'laptop time tracker',
  'best laptop tracker app',
  'best time tracker app',
  'desktop time tracker',
  'employee time tracking software',
  'remote team time tracker',
  'multi-monitor screenshot tracker',
  'privacy-first time tracker',
  'no keylogging employee tracker',
  'automated timesheets software',
  'workforce productivity tracker',
  'Windows macOS Linux time tracker',
  'affordable time tracker $1 per seat',
];

type PageMetaInput = {
  title: string;
  description: string;
  path?: string;
  keywords?: string[];
  noIndex?: boolean;
};

export function buildPageMetadata({
  title,
  description,
  path = '/',
  keywords = [],
  noIndex = false,
}: PageMetaInput): Metadata {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const canonicalUrl = normalizedPath === '/' ? SITE_URL : `${SITE_URL}${normalizedPath}`;
  const mergedKeywords = Array.from(new Set([...BASE_KEYWORDS, ...keywords]));

  return {
    title,
    description,
    keywords: mergedKeywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'website',
      url: canonicalUrl,
      siteName: SITE_NAME,
      title,
      description,
      locale: 'en_US',
      images: [
        {
          url: OG_IMAGE_PATH,
          width: 1376,
          height: 768,
          alt: `${SITE_NAME} — Laptop & desktop time tracking dashboard for remote teams`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
          },
        }
      : {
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
  };
}

function formatUsdPrice(seatPrice: number) {
  return Number.isInteger(seatPrice) ? `$${seatPrice}` : `$${seatPrice.toFixed(2)}`;
}

export function buildOrganizationAndWebsiteNodes() {
  return [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      legalName: 'APPDEVS LLC',
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/images/trackmycursor-icon.png`,
        width: 256,
        height: 256,
      },
      sameAs: [
        'https://github.com/appdevsx/track-my-cursor',
        'https://www.youtube.com/watch?v=mcPOErorMBg',
      ],
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'customer support',
          email: 'contact@appdevs.net',
          url: 'https://wa.me/447882760266',
          availableLanguage: ['English', 'Spanish', 'French', 'Arabic', 'Hindi'],
        },
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: [
        'TrackMyCursor Laptop Tracker',
        'TrackMyCursor Desktop Time Tracker',
      ],
      description:
        'Lightweight Rust & Tauri laptop and desktop time tracker for remote teams with multi-monitor screenshots, activity levels without keylogging, and automated timesheets.',
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: ['en', 'es', 'fr', 'ar', 'hi'],
    },
  ];
}

export function buildSoftwareApplicationNode(seatPrice = 1) {
  const priceStr = formatUsdPrice(seatPrice);
  return {
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#software`,
    name: SITE_NAME,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Time Tracking & Remote Workforce Management Software',
    operatingSystem: 'Windows 10, Windows 11, macOS 10.15+, Linux (Ubuntu, Debian, AppImage)',
    softwareVersion: '1.0.0',
    url: SITE_URL,
    downloadUrl: `${SITE_URL}/download`,
    installUrl: `${SITE_URL}/download`,
    screenshot: [
      `${SITE_URL}/images/preview/overview-tablet.webp`,
      `${SITE_URL}/images/preview/activity-tablet.webp`,
      `${SITE_URL}/images/preview/timesheets-tablet.webp`,
      `${SITE_URL}/images/preview/screenshots-tablet.webp`,
      `${SITE_URL}/images/preview/app-usage-tablet.webp`,
    ],
    image: `${SITE_URL}${OG_IMAGE_PATH}`,
    description: `Lightweight laptop and desktop time tracker built with Rust and Tauri. Captures every connected monitor, tracks keyboard and mouse activity rhythm without keylogging, builds automated timesheets, and costs ${priceStr} per seat per month with a 14-day free trial.`,
    publisher: { '@id': `${SITE_URL}/#organization` },
    featureList: [
      'Native lightweight Rust & Tauri desktop app for Windows, macOS (Apple Silicon & Intel), and Linux',
      'Multi-monitor screenshot capture across every connected display with optional privacy blur',
      'Cursor and keyboard activity rhythm percentage without recording keystrokes or passwords',
      'Automatic idle detection with auto-pause and instant resume on activity',
      'Per-application and project time breakdown',
      'Automated employee timesheets with one-click CSV and PDF report exports',
      'Offline time & activity tracking with automatic background sync when reconnected',
      'Personal employee dashboard so every team member can inspect their own data',
    ],
    offers: [
      {
        '@type': 'Offer',
        name: '14-Day Free Trial',
        price: '0',
        priceCurrency: 'USD',
        url: `${SITE_URL}/pricing?mode=trial`,
        availability: 'https://schema.org/InStock',
      },
      {
        '@type': 'Offer',
        name: 'Monthly Per-Seat Plan',
        price: String(seatPrice),
        priceCurrency: 'USD',
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          price: String(seatPrice),
          priceCurrency: 'USD',
          unitText: 'seat per month',
          billingDuration: 'P1M',
        },
        url: `${SITE_URL}/pricing`,
        availability: 'https://schema.org/InStock',
      },
    ],
  };
}

export function buildHomeJsonLd(seatPrice = 1) {
  const formattedPrice = formatUsdPrice(seatPrice);
  const faqItems = enMessages.landing.faq.items.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: {
      '@type': 'Answer',
      text: item.a.replace('{price}', formattedPrice),
    },
  }));

  const howToSteps = enMessages.landing.howItWorks.steps.map((step, index) => ({
    '@type': 'HowToStep',
    position: index + 1,
    name: step.title,
    text: step.description,
  }));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      buildSoftwareApplicationNode(seatPrice),
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: `${SITE_NAME} — Honest Laptop & Desktop Time Tracking for Remote Teams`,
        description: `Screenshots across all monitors, cursor & keyboard activity without keylogging, and automated timesheets in one lightweight desktop tracker. ${formattedPrice} per seat, per month.`,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': `${SITE_URL}/#software` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE_URL}${OG_IMAGE_PATH}`,
        },
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: faqItems,
      },
      {
        '@type': 'HowTo',
        '@id': `${SITE_URL}/#howto`,
        name: 'How to set up TrackMyCursor laptop and desktop time tracking',
        description: enMessages.landing.howItWorks.description,
        step: howToSteps,
      },
      {
        '@type': 'VideoObject',
        '@id': `${SITE_URL}/#video`,
        name: 'TrackMyCursor Product Walkthrough — Laptop & Remote Team Time Tracker',
        description:
          'One-minute walkthrough showing how TrackMyCursor tracks remote team hours, multi-monitor screenshots, app usage, and automated timesheets without keylogging.',
        thumbnailUrl: 'https://i.ytimg.com/vi/mcPOErorMBg/hqdefault.jpg',
        embedUrl: 'https://www.youtube.com/embed/mcPOErorMBg',
        contentUrl: 'https://www.youtube.com/watch?v=mcPOErorMBg',
        uploadDate: '2026-11-01T00:00:00Z',
        duration: 'PT1M3S',
      },
    ],
  };
}

export function buildBreadcrumbNode(items: Array<{ name: string; url: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildPricingJsonLd(seatPrice = 1) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      buildSoftwareApplicationNode(seatPrice),
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Pricing', url: `${SITE_URL}/pricing` },
      ]),
    ],
  };
}

export function buildDownloadJsonLd(seatPrice = 1) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      buildSoftwareApplicationNode(seatPrice),
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Download Desktop App', url: `${SITE_URL}/download` },
      ]),
    ],
  };
}

export function buildDemoJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      {
        '@type': 'WebPage',
        url: `${SITE_URL}/demo`,
        name: 'Live Interactive Demo — TrackMyCursor',
        description:
          'Test the TrackMyCursor Company Admin console, Employee Portal, and desktop tracker app live with realistic demo data and no sign-up required.',
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Live Demo', url: `${SITE_URL}/demo` },
      ]),
    ],
  };
}

export const BEST_TRACKER_GUIDE_FAQS = [
  {
    q: 'What makes TrackMyCursor one of the best laptop time tracker apps for remote teams?',
    a: 'TrackMyCursor combines a tiny native Rust + Tauri desktop app (~3–8 MB installer), multi-monitor screenshot capture, non-invasive activity percentage tracking (no keystroke logging), offline tracking with auto-sync, and transparent employee dashboards — all for $1 per seat per month.',
  },
  {
    q: 'Does TrackMyCursor work on Windows, Mac, and Linux laptops?',
    a: 'Yes. TrackMyCursor provides dedicated native installers for Windows (TrackMyCursor-setup.exe), macOS Apple Silicon M1–M4 and Intel (TrackMyCursor.dmg / TrackMyCursor-Intel.dmg), and Linux Debian/Ubuntu/AppImage.',
  },
  {
    q: 'How is TrackMyCursor different from intrusive employee monitoring or spyware tools?',
    a: 'TrackMyCursor never logs keystrokes, passwords, or clipboard contents. It measures high-level mouse and keyboard activity rhythm, lets admins enable screenshot privacy blur, and gives every employee full visibility into their own tracked hours and screenshots.',
  },
  {
    q: 'How much does TrackMyCursor cost compared to Hubstaff, Time Doctor, or Toggl?',
    a: 'TrackMyCursor costs a flat $1 per seat per month with every feature included — multi-monitor screenshots, automated timesheets, app tracking, CSV/PDF exports, and offline sync — plus a 14-day free trial with no setup fees or annual lock-in.',
  },
  {
    q: 'Does laptop time tracking keep working if the internet disconnects?',
    a: 'Yes. If Wi-Fi drops while working on a laptop, TrackMyCursor continues recording sessions, activity logs, and screenshots locally and automatically syncs everything once the internet reconnects.',
  },
] as const;

export function buildBestTrackerGuideJsonLd(seatPrice = 1) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      buildSoftwareApplicationNode(seatPrice),
      {
        '@type': 'Article',
        headline: 'Best Laptop & Desktop Time Tracker App for Remote Teams (2026 Guide)',
        description:
          'Detailed comparison and technical overview of TrackMyCursor — a lightweight Rust & Tauri laptop time tracker with multi-monitor screenshots, zero keylogging, and $1/seat monthly pricing.',
        image: `${SITE_URL}${OG_IMAGE_PATH}`,
        author: { '@id': `${SITE_URL}/#organization` },
        publisher: { '@id': `${SITE_URL}/#organization` },
        datePublished: '2026-11-25T00:00:00Z',
        dateModified: '2026-12-01T00:00:00Z',
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `${SITE_URL}/best-time-tracker`,
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: BEST_TRACKER_GUIDE_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: 'Best Laptop Time Tracker Guide', url: `${SITE_URL}/best-time-tracker` },
      ]),
    ],
  };
}
