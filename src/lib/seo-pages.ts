import type { Metadata } from 'next';
import {
  buildBreadcrumbNode,
  buildOrganizationAndWebsiteNodes,
  buildPageMetadata,
  buildSoftwareApplicationNode,
  SITE_URL,
} from '@/lib/seo';

export type SeoPageSlug =
  | 'employee-time-tracking-software'
  | 'employee-monitoring-software'
  | 'hubstaff-alternative'
  | 'time-doctor-alternative'
  | 'remote-team-time-tracker'
  | 'desktop-time-tracker';

export type SeoPageConfig = {
  slug: SeoPageSlug;
  navLabel: string;
  eyebrow: string;
  heroTitle: string;
  heroDescription: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  comparisonTitle: string;
  comparisonSubtitle: string;
  competitorLabel: string;
  comparisonRows: Array<{
    feature: string;
    trackMyCursor: string;
    other: string;
  }>;
  highlights: Array<{
    title: string;
    description: string;
  }>;
  faqs: Array<{
    q: string;
    a: string;
  }>;
};

export const SEO_PAGES: Record<SeoPageSlug, SeoPageConfig> = {
  'employee-time-tracking-software': {
    slug: 'employee-time-tracking-software',
    navLabel: 'Employee Time Tracking Software',
    eyebrow: 'Employee Time Tracking',
    heroTitle: 'Employee Time Tracking Software for Teams',
    heroDescription:
      'Track staff work hours, active vs. idle time, app usage, and automated timesheets across Windows, macOS, and Linux — for a flat $1 per seat per month.',
    metaTitle: 'Employee Time Tracking Software for Remote & Hybrid Teams ($1/Seat)',
    metaDescription:
      'Simple, accurate employee time tracking software with automated timesheets, activity percentages without keylogging, multi-monitor screenshots, and CSV/PDF exports for $1/seat/month.',
    keywords: [
      'employee time tracking software',
      'employee time tracker',
      'staff time tracking app',
      'workforce time tracker',
      'employee attendance and timesheet software',
    ],
    comparisonTitle: 'Why Teams Switch to TrackMyCursor',
    comparisonSubtitle: 'Full enterprise time-tracking visibility without $7–$15/seat monthly bloat.',
    competitorLabel: 'Typical $10/Seat Trackers',
    comparisonRows: [
      { feature: 'Monthly price per employee', trackMyCursor: '$1 / seat (all features included)', other: '$7 – $15 / seat + paid add-ons' },
      { feature: 'Automated daily & weekly timesheets', trackMyCursor: 'Included with CSV & PDF export', other: 'Often gated to higher plans' },
      { feature: 'True active vs. idle separation', trackMyCursor: 'Intensity-weighted activity %', other: 'Basic mouse wiggle = 100%' },
      { feature: 'Keystroke / password logging', trackMyCursor: 'Never — privacy-first design', other: 'Often invasive or unclear' },
      { feature: 'Desktop OS support', trackMyCursor: 'Windows, macOS (M1–M4 & Intel), Linux', other: 'Heavy Electron apps' },
    ],
    highlights: [
      {
        title: 'Live Workforce Presence',
        description: 'See who is currently clocked in, which project they are working on, and total hours logged today from one real-time console.',
      },
      {
        title: 'Payroll-Ready Timesheets',
        description: 'Every work session syncs automatically into daily, weekly, and monthly timesheets with one-click CSV and PDF exports.',
      },
      {
        title: 'Accurate Activity Health',
        description: 'Measure real keyboard and mouse engagement rhythm without recording typed characters, separating active focus from idle time.',
      },
      {
        title: 'Offline Tracking with Auto-Sync',
        description: 'When Wi-Fi drops, the desktop app keeps logging time locally and syncs automatically as soon as the connection returns.',
      },
    ],
    faqs: [
      {
        q: 'How does TrackMyCursor track employee work hours?',
        a: 'Employees click Start in the lightweight desktop app on Windows, macOS, or Linux. Time, active/idle splits, app usage, and optional screenshots sync automatically to the Company Admin dashboard.',
      },
      {
        q: 'How much does employee time tracking cost with TrackMyCursor?',
        a: 'TrackMyCursor costs a flat $1 per employee seat per month with every feature included, plus a 14-day free trial with no setup fees.',
      },
      {
        q: 'Can employees view their own tracked hours and timesheets?',
        a: 'Yes. Every employee gets their own transparent dashboard to review their logged hours, activity scores, and screenshots.',
      },
    ],
  },

  'employee-monitoring-software': {
    slug: 'employee-monitoring-software',
    navLabel: 'Employee Monitoring Software',
    eyebrow: 'Privacy-First Monitoring',
    heroTitle: 'Honest Employee Monitoring Software Without Spyware',
    heroDescription:
      'Get clear proof of work with encrypted multi-monitor screenshots, app & URL analytics, and real activity percentages — with zero keystroke logging.',
    metaTitle: 'Employee Monitoring Software with Screenshots & Activity % (No Keylogging)',
    metaDescription:
      'Privacy-respecting employee monitoring software for remote teams. Automated encrypted screenshots, app usage tracking, and real activity scores without keystroke logging.',
    keywords: [
      'employee monitoring software',
      'screenshot monitoring software',
      'computer monitoring app for employees',
      'screen monitoring software for remote teams',
      'cursor activity tracker',
    ],
    comparisonTitle: 'Transparent Monitoring vs. Invasive Spyware',
    comparisonSubtitle: 'Build accountability and client trust without alienating your team.',
    competitorLabel: 'Intrusive Monitoring Tools',
    comparisonRows: [
      { feature: 'Keystroke & password recording', trackMyCursor: 'Never recorded', other: 'Frequently enabled' },
      { feature: 'Multi-monitor screen capture', trackMyCursor: 'All connected monitors supported', other: 'Single monitor or paid add-on' },
      { feature: 'Screenshot privacy & retention', trackMyCursor: 'Encrypted WebP + 45-day auto-backup', other: 'Unencrypted or manual cleanup' },
      { feature: 'Employee self-visibility', trackMyCursor: 'Employees see their own captures', other: 'Hidden stealth mode' },
      { feature: 'Per-employee screenshot toggle', trackMyCursor: 'Enable or disable per user anytime', other: 'Rigid company-wide rules' },
    ],
    highlights: [
      {
        title: 'Encrypted Automated Screenshots',
        description: 'Configure capture intervals per team or toggle screenshots off for senior staff — stored securely in optimized WebP format.',
      },
      {
        title: 'Application & URL Breakdown',
        description: 'Understand where work hours go across VS Code, Figma, Chrome, Slack, and other tools with productive vs. neutral time ratios.',
      },
      {
        title: 'True Idle Detection',
        description: 'Automatically detects extended inactivity so idle minutes are separated cleanly from active billable work.',
      },
      {
        title: '45-Day Rolling Auto-Backup',
        description: 'Inspect historical proof-of-work screenshots anytime within 45 days while keeping storage fast and compliant.',
      },
    ],
    faqs: [
      {
        q: 'Does TrackMyCursor capture multiple monitors?',
        a: 'Yes. TrackMyCursor captures activity across connected displays and lets admins review crisp, optimized WebP thumbnails in the Screenshots Feed.',
      },
      {
        q: 'Can admins disable screenshots for specific employees?',
        a: 'Yes. Workspace admins can enable or disable screenshots and adjust capture intervals individually for any team member.',
      },
      {
        q: 'Is employee monitoring legal and transparent with TrackMyCursor?',
        a: 'TrackMyCursor is designed for transparent, consent-based workplace tracking. Employees always control when their timer runs and can inspect their own logged data.',
      },
    ],
  },

  'hubstaff-alternative': {
    slug: 'hubstaff-alternative',
    navLabel: 'Hubstaff Alternative',
    eyebrow: 'Hubstaff Alternative',
    heroTitle: 'The Affordable Hubstaff Alternative for Teams',
    heroDescription:
      'Get real-time activity %, automated screenshots, app usage analytics, and payroll-ready timesheets for $1/seat/month — saving up to 85% compared to Hubstaff.',
    metaTitle: 'Best Affordable Hubstaff Alternative ($1/Seat) — TrackMyCursor',
    metaDescription:
      'Looking for a simpler, cheaper Hubstaff alternative? TrackMyCursor gives remote teams screenshots, real activity %, app tracking, and timesheets for $1/seat/month.',
    keywords: [
      'Hubstaff alternative',
      'cheaper alternative to Hubstaff',
      'Hubstaff vs TrackMyCursor',
      'best Hubstaff alternative for agencies',
      'affordable time tracker like Hubstaff',
    ],
    comparisonTitle: 'TrackMyCursor vs. Hubstaff',
    comparisonSubtitle: 'All core remote-team tracking features without tiered upsells.',
    competitorLabel: 'Hubstaff (Grow / Team)',
    comparisonRows: [
      { feature: 'Price per seat / month', trackMyCursor: '$1 / seat (flat, all features)', other: '$7 – $12+ / seat / month' },
      { feature: 'Annual cost for 20 employees', trackMyCursor: '$240 / year', other: '$1,680 – $2,880 / year' },
      { feature: 'Screenshots & activity %', trackMyCursor: 'Included in base plan', other: 'Higher tiers / add-ons' },
      { feature: 'App & URL usage reports', trackMyCursor: 'Included in base plan', other: 'Requires higher tier' },
      { feature: 'Desktop footprint', trackMyCursor: 'Lightweight native desktop app', other: 'Heavier desktop client' },
    ],
    highlights: [
      {
        title: 'Save Up to 85% Every Month',
        description: 'Stop paying $10+ per seat for basic screenshots and timesheets. Every TrackMyCursor seat includes 100% of Pro features for $1/month.',
      },
      {
        title: 'No Feature Paywalls',
        description: 'Screenshots, app analytics, CSV/PDF reports, idle detection, and live presence are all included — no Insights add-on fees.',
      },
      {
        title: 'Fast 2-Minute Team Onboarding',
        description: 'Create your workspace, add employee seats, and share the Windows/macOS/Linux installer link — your team tracks time immediately.',
      },
      {
        title: 'Zero Keylogging, Full Trust',
        description: 'Give managers the exact activity visibility they expect from Hubstaff while respecting employee privacy.',
      },
    ],
    faqs: [
      {
        q: 'What features from Hubstaff does TrackMyCursor replace?',
        a: 'TrackMyCursor covers desktop time tracking, automated screenshots, keyboard & mouse activity percentages, idle detection, app/URL tracking, and exportable team timesheets.',
      },
      {
        q: 'How much can a 20-person agency save by switching from Hubstaff?',
        a: 'At $1/seat/month, a 20-person team pays $20/month ($240/year) on TrackMyCursor instead of $140–$240/month on multi-tier alternatives.',
      },
      {
        q: 'Can I test TrackMyCursor before switching my team?',
        a: 'Yes — try our instant Live Demo with no sign-up required, or start a 14-day free trial with full Pro features.',
      },
    ],
  },

  'time-doctor-alternative': {
    slug: 'time-doctor-alternative',
    navLabel: 'Time Doctor Alternative',
    eyebrow: 'Time Doctor Alternative',
    heroTitle: 'A Lighter Time Doctor Alternative Teams Prefer',
    heroDescription:
      'Replace bloated monitoring suites with fast, transparent time tracking, screenshots, app usage, and automated timesheets — at $1 per seat per month.',
    metaTitle: 'Best Time Doctor Alternative for Remote Teams ($1/Seat) — TrackMyCursor',
    metaDescription:
      'Compare TrackMyCursor vs. Time Doctor. Lightweight desktop time tracker with screenshots, activity scores without keylogging, and automated timesheets for $1/seat.',
    keywords: [
      'Time Doctor alternative',
      'Time Doctor vs TrackMyCursor',
      'cheaper alternative to Time Doctor',
      'lightweight Time Doctor alternative',
      'remote employee time tracker',
    ],
    comparisonTitle: 'TrackMyCursor vs. Time Doctor',
    comparisonSubtitle: 'Clean UI, faster desktop performance, and predictable flat pricing.',
    competitorLabel: 'Time Doctor (Standard / Premium)',
    comparisonRows: [
      { feature: 'Price per seat / month', trackMyCursor: '$1 / seat (all Pro features)', other: '$8 – $20 / seat / month' },
      { feature: 'Setup complexity', trackMyCursor: 'Live in under 2 minutes', other: 'Complex multi-step setup' },
      { feature: 'Screenshots & app analytics', trackMyCursor: 'Included for every seat', other: 'Tier-restricted features' },
      { feature: 'Offline tracking & sync', trackMyCursor: 'Automatic local queue & sync', other: 'Varies by plan' },
      { feature: 'Minimum seat lock-in', trackMyCursor: 'No annual lock-in', other: 'Annual billing for discounts' },
    ],
    highlights: [
      {
        title: 'Clean, Modern Admin Console',
        description: 'Review daily hours, activity health, screenshots, and software usage in a fast dashboard without cluttered menus.',
      },
      {
        title: 'Respectful Productivity Scoring',
        description: 'Intensity-weighted activity % accurately reflects deep focus work without annoying pop-ups or invasive surveillance.',
      },
      {
        title: 'One-Click Client & Payroll Exports',
        description: 'Download polished CSV and PDF productivity reports and weekly timesheets for client billing or payroll.',
      },
      {
        title: 'Cross-Platform Native App',
        description: 'Works seamlessly on Windows, macOS (Apple Silicon & Intel), and Linux laptops without draining battery.',
      },
    ],
    faqs: [
      {
        q: 'Why do agencies switch from Time Doctor to TrackMyCursor?',
        a: 'Agencies switch for simpler pricing ($1/seat flat vs. $10–$20/seat), a much lighter desktop app, and a cleaner dashboard with zero hidden add-ons.',
      },
      {
        q: 'Does TrackMyCursor include app & website usage tracking like Time Doctor?',
        a: 'Yes. TrackMyCursor tracks active desktop applications and categorizes productive vs. neutral time per employee.',
      },
      {
        q: 'Is there a free trial available?',
        a: 'Yes, every new workspace gets a 14-day free trial with full Pro access, plus an instant no-signup Live Demo.',
      },
    ],
  },

  'remote-team-time-tracker': {
    slug: 'remote-team-time-tracker',
    navLabel: 'Remote Team Time Tracker',
    eyebrow: 'Remote Workforce',
    heroTitle: 'Remote Team Time Tracker & Automated Timesheets',
    heroDescription:
      'Keep distributed developers, designers, and support teams aligned across time zones with live presence, automated timesheets, and transparent work logs.',
    metaTitle: 'Remote Team Time Tracker & Automated Timesheets — TrackMyCursor',
    metaDescription:
      'Built for work-from-home and distributed teams. Track remote hours across time zones with live team presence, automated timesheets, screenshots, and CSV/PDF reports.',
    keywords: [
      'remote team time tracker',
      'work from home time tracker',
      'distributed team timesheet software',
      'automated timesheets for remote teams',
      'remote employee attendance tracker',
    ],
    comparisonTitle: 'Built for Distributed & Work-From-Home Teams',
    comparisonSubtitle: 'Replace manual spreadsheets and Slack check-ins with automatic visibility.',
    competitorLabel: 'Manual Spreadsheets / Check-ins',
    comparisonRows: [
      { feature: 'Daily attendance & hours', trackMyCursor: 'Automatic real-time sync', other: 'Manual self-reporting errors' },
      { feature: 'Multi-time-zone visibility', trackMyCursor: 'Live presence & daily targets', other: 'Delayed status updates' },
      { feature: 'Weekly & monthly timesheets', trackMyCursor: 'Auto-generated CSV & PDF', other: 'Hours of manual compilation' },
      { feature: 'Proof of work for clients', trackMyCursor: 'Encrypted screenshots & app logs', other: 'None' },
      { feature: 'Daily target alerts', trackMyCursor: 'Built-in hours target tracking', other: 'Manual follow-up' },
    ],
    highlights: [
      {
        title: 'Live Team Presence Across Time Zones',
        description: 'Know instantly who is online, what project they are focused on, and whether daily team hour targets are on track.',
      },
      {
        title: 'Automated Weekly & Monthly Timesheets',
        description: 'Eliminate Friday timesheet chasing — every tracked minute rolls up automatically into clean attendance grids.',
      },
      {
        title: 'Works Offline for Traveling Teams',
        description: 'Remote workers on unstable Wi-Fi never lose tracked hours; everything syncs automatically once back online.',
      },
      {
        title: 'Flat Pricing That Scales With You',
        description: 'Add or remove remote seats anytime at $1/seat/month without renegotiating enterprise contracts.',
      },
    ],
    faqs: [
      {
        q: 'Does TrackMyCursor work for international remote teams?',
        a: 'Yes. TrackMyCursor works across all time zones and supports Windows, macOS, and Linux teams anywhere in the world.',
      },
      {
        q: 'Can managers set daily hour targets for remote staff?',
        a: 'Yes. Admins can configure daily hour targets (e.g., 6h or 8h/day) and see target completion directly in Productivity Reports.',
      },
      {
        q: 'Can we export remote team timesheets for payroll?',
        a: 'Yes. Export daily, weekly, monthly, or custom-range timesheets and reports in CSV or PDF format with one click.',
      },
    ],
  },

  'desktop-time-tracker': {
    slug: 'desktop-time-tracker',
    navLabel: 'Desktop & Laptop Time Tracker',
    eyebrow: 'Native Desktop App',
    heroTitle: 'Lightweight Desktop & Laptop Time Tracker App',
    heroDescription:
      'A fast, battery-friendly native desktop time tracker for Windows (.exe), macOS (Apple Silicon & Intel .dmg), and Linux (.deb) with live hourly charts and offline sync.',
    metaTitle: 'Desktop & Laptop Time Tracker App for Windows, macOS & Linux — TrackMyCursor',
    metaDescription:
      'Download a lightweight native desktop and laptop time tracker for Windows, macOS (M1–M4 & Intel), and Linux. Live timer, hourly activity charts, screenshots, and offline sync.',
    keywords: [
      'desktop time tracker',
      'laptop time tracker',
      'Windows time tracker app',
      'macOS time tracker app',
      'Linux time tracker app',
      'PC work time tracker',
    ],
    comparisonTitle: 'Native Desktop Speed vs. Heavy Browser Extensions',
    comparisonSubtitle: 'Engineered to stay fast and silent in your system tray all day.',
    competitorLabel: 'Browser Extensions / Heavy Apps',
    comparisonRows: [
      { feature: 'Tracks desktop apps (VS Code, Figma, etc.)', trackMyCursor: 'Yes — full OS-level app tracking', other: 'Browser tabs only' },
      { feature: 'RAM & battery impact', trackMyCursor: 'Ultra-lightweight native binary', other: 'High memory & CPU drain' },
      { feature: 'Offline tracking', trackMyCursor: 'Full offline queue + auto-sync', other: 'Stops when offline' },
      { feature: 'Cross-platform support', trackMyCursor: 'Windows, macOS (M1–M4 & Intel), Linux', other: 'Limited OS coverage' },
      { feature: 'Built-in hourly activity charts', trackMyCursor: 'Live timer + hourly breakdown', other: 'Web-only reporting' },
    ],
    highlights: [
      {
        title: 'Windows, macOS & Linux Installers',
        description: 'Dedicated installers for Windows 10/11 (.exe), macOS Apple Silicon M1–M4 & Intel (.dmg), and Linux (.deb).',
      },
      {
        title: 'Live Timer & Hourly Activity Charts',
        description: 'Employees see their exact logged time, active vs. idle ratio, and top apps right inside the sleek desktop interface.',
      },
      {
        title: 'Zero Laptop Slowdown',
        description: 'Built for all-day laptop use without spinning up fans or eating gigabytes of RAM while you code or design.',
      },
      {
        title: 'Automatic Background Sync',
        description: 'Close your laptop lid or lose internet mid-task — TrackMyCursor safely queues logs locally and syncs automatically.',
      },
    ],
    faqs: [
      {
        q: 'Does the macOS desktop tracker support Apple Silicon (M1, M2, M3, M4)?',
        a: 'Yes. We provide dedicated native installers for both Apple Silicon (M1–M4) and Intel Macs.',
      },
      {
        q: 'Will the desktop tracker slow down my laptop?',
        a: 'No. TrackMyCursor is a tiny native desktop application designed to use minimal CPU, RAM, and battery.',
      },
      {
        q: 'Where can I download the desktop app?',
        a: 'Visit trackmycursor.com/download anytime to grab the latest Windows, macOS, or Linux installer.',
      },
    ],
  },
};

export const SEO_PAGE_LIST: SeoPageConfig[] = Object.values(SEO_PAGES);

export function buildSeoClusterMetadata(slug: SeoPageSlug): Metadata {
  const page = SEO_PAGES[slug];
  return buildPageMetadata({
    title: page.metaTitle,
    description: page.metaDescription,
    path: `/${page.slug}`,
    keywords: page.keywords,
  });
}

export function buildSeoClusterJsonLd(slug: SeoPageSlug, seatPrice = 1) {
  const page = SEO_PAGES[slug];
  const url = `${SITE_URL}/${page.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ...buildOrganizationAndWebsiteNodes(),
      buildSoftwareApplicationNode(seatPrice),
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name: page.metaTitle,
        description: page.metaDescription,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': `${SITE_URL}/#software` },
      },
      {
        '@type': 'FAQPage',
        mainEntity: page.faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: item.a },
        })),
      },
      buildBreadcrumbNode([
        { name: 'Home', url: SITE_URL },
        { name: page.navLabel, url },
      ]),
    ],
  };
}
