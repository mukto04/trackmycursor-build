import type { Locale } from '@/i18n/config';
import { format, plural, type Messages } from '@/i18n/messages';
import { createPriceFormatter, numberLocale } from './price';

/**
 * Landing content. Copy lives in `src/i18n/messages/<locale>.json` under `landing`;
 * this file owns structure only (ids, hrefs, order, sample numbers) and joins
 * the two in `buildLandingContent()`. Read it through `useLandingContent()`.
 */

type LandingMessages = Messages['landing'];

export type NavItem = {
  label: string;
  href: string;
};

export type PreviewTabId = 'overview' | 'activity' | 'timeline' | 'liveView' | 'timesheets' | 'screenshots' | 'apps';

export type PreviewImage = {
  src: string;
  /** Intrinsic size of the file; keeps aspect ratio stable (no CLS). */
  width: number;
  height: number;
  alt: string;
  /**
   * Backdrop colour baked into the image (e.g. a product mockup on a flat grey).
   * When set, the image shows at its native width, centred on a panel of this
   * colour, instead of being stretched edge to edge.
   */
  backdrop?: string;
};

export type PreviewTab = {
  id: PreviewTabId;
  label: string;
  /** Screenshot for the tab. Omit to render the tab's coded mock (see `product-preview.tsx`). */
  image?: PreviewImage;
};

export type FeatureId =
  | 'capture'
  | 'liveView'
  | 'timeline'
  | 'activity'
  | 'apps'
  | 'timesheets'
  | 'attendance'
  | 'shifts'
  | 'leaves'
  | 'salaryStructure'
  | 'deductionOvertime'
  | 'monthlyPayroll'
  | 'hourlyPayouts'
  | 'awards';

export type Feature = {
  id: FeatureId;
  title: string;
  description: string;
  /** Short, verifiable facts shown under the description. */
  facts: readonly string[];
};

export type ComparisonRow = {
  topic: string;
  them: string;
  us: string;
};

export type Step = {
  title: string;
  description: string;
};

export type Faq = {
  q: string;
  a: string;
};

export type FooterLink = NavItem & { external?: boolean };

export type FooterColumn = {
  title: string;
  links: FooterLink[];
};

export type ValueStat = {
  value: string;
  label: string;
  detail: string;
};

export type OverviewStat = { label: string; value: string; delta?: string };
export type OverviewMember = {
  initials: string;
  name: string;
  app: string;
  tracked: string;
  /** Activity level 0-100. */
  activity: number;
  status: 'active' | 'idle' | 'offline';
};

export type ActivityEntry = {
  time: string;
  /** ActivityLog.productivityScore, 0-100. */
  score: number;
  /** ActivityLog.activeApps. */
  apps: string[];
  /** TimeEntry.description (task memo). */
  memo: string;
};

export type ScreenshotMockItem = {
  time: string;
  /** Screenshot.activityScore, 0-100. */
  score: number;
  /** Number of monitors stitched into the capture. */
  screens: 1 | 2;
  /** Shown with the optional privacy blur. */
  blurred?: boolean;
  /** Shape of the fake UI drawn inside the thumbnail. */
  layout: 'code' | 'doc' | 'grid' | 'call';
};

export type AppCategory = keyof LandingMessages['mocks']['apps']['categories'];

export type DesktopWarningId = keyof LandingMessages['desktopApp']['warningSteps'];

/* ---------------------------------------------------------------------------
 * Locale-independent structure
 * ------------------------------------------------------------------------- */

export type Testimonial = {
  headline: string;
  quote: string;
  name: string;
  role: string;
  /** Square image path under /public; falls back to initials. */
  avatar?: string;
};

/**
 * SAMPLE testimonials: fictional people and companies, illustrated avatars.
 * For layout only. The section renders in development only while
 * `testimonialsArePlaceholders` is true and never in production builds.
 * Replace with real, approved quotes (customer's own words, real name, role
 * and photo with consent) before flipping the flag.
 */
export const testimonialsArePlaceholders = true;
export const testimonials: Testimonial[] = [
  {
    headline: 'We stopped asking “so what did you work on?”',
    quote:
      'Our Monday stand-ups used to be half status report. Now timesheets fill themselves and we talk about real problems. The team came round on screenshots once they saw they can be blurred.',
    name: 'Maya Okafor',
    role: 'Operations Lead, Brightfold Agency',
    avatar: '/images/testimonials/maya.webp',
  },
  {
    headline: 'Client billing finally matches reality',
    quote:
      'We bill by the hour and used to rebuild the week from memory every Friday. Per-app totals now line up with what we invoice, and disputes have all but disappeared.',
    name: 'Daniel Reyes',
    role: 'Founder, Harbor Nine',
    avatar: '/images/testimonials/daniel.jpg',
  },
  {
    headline: 'A dollar a seat made it an easy yes',
    quote:
      'We tried two bigger tools and paid for features nobody opened. This does the part we need, runs on our Linux machines too, and the cost is a rounding error.',
    name: 'Sofia Lindqvist',
    role: 'CTO, Kestrel Labs',
    avatar: '/images/testimonials/sofia.webp',
  },
  {
    headline: 'Tracking, without the creepy part',
    quote:
      'No keylogging was the deal-breaker for our developers. Once they saw it counts activity, not what they type, nobody pushed back.',
    name: 'Arjun Mehta',
    role: 'Engineering Manager, Lumen & Lane',
    avatar: '/images/testimonials/arjun.jpg',
  },
];

export const supportLinks = {
  whatsapp: 'https://wa.me/447882760266',
} as const;

const hrefs = {
  login: '/login',
  signup: '/signup',
  desktopApp: '/download',
  pricing: '/pricing',
  demo: '/demo',
} as const;

/**
 * Header/footer nav. `#hash` items are home-page sections (prefixed with `/`
 * on other pages, see `useNavLinks`); `/path` items are their own pages.
 */
const navOrder = [
  { key: 'features', href: '#features' },
  { key: 'howItWorks', href: '#how-it-works' },
  { key: 'desktopApp', href: hrefs.desktopApp },
  { key: 'pricing', href: hrefs.pricing },
  { key: 'demo', href: hrefs.demo },
] as const satisfies { key: keyof LandingMessages['nav']; href: string }[];

/**
 * Shared sign-ins for the public demo workspace, shown on /demo (one card row each).
 * These are public on purpose: keep the accounts limited to demo data and block
 * password/email changes and billing for them on the server.
 */
const demoAccounts = [
  { role: 'admin', email: 'trackmycursor@gmail.com', password: 'trackmycursor' },
  { role: 'employee', email: 'empoylee@trackmycursor.com', password: 'trackmycursor' },
] as const satisfies { role: keyof LandingMessages['demo']['credentials']['roles']; email: string; password: string }[];

const previewTabIds: PreviewTabId[] = ['overview', 'activity', 'timeline', 'liveView', 'timesheets', 'screenshots', 'apps'];

/**
 * Screenshot per preview tab, served from `public/images/preview/`. Tabs not
 * listed render their coded mock (see `product-preview.tsx`). To swap an asset:
 * replace the file, then update width/height (and backdrop) to match.
 */
/** Tablet mockups (transparent PNG → WebP, trimmed to the device, 1800px wide). */
const tabletImage = (file: string, height = 1381): Omit<PreviewImage, 'alt'> => ({
  src: `/images/preview/${file}-tablet.webp`,
  width: 1800,
  height,
});

const previewImages: Partial<Record<PreviewTabId, Omit<PreviewImage, 'alt'>>> = {
  overview: tabletImage('overview'),
  activity: tabletImage('activity'),
  timeline: tabletImage('timeline'),
  liveView: tabletImage('live-view'),
  timesheets: tabletImage('timesheets'),
  screenshots: tabletImage('screenshots'),
  apps: tabletImage('app-usage'),
};

const featureIds: FeatureId[] = [
  'capture',
  'liveView',
  'timeline',
  'activity',
  'apps',
  'timesheets',
  'attendance',
  'shifts',
  'leaves',
  'salaryStructure',
  'deductionOvertime',
  'monthlyPayroll',
  'hourlyPayouts',
  'awards',
];

const warningIds: DesktopWarningId[] = ['browser', 'smartscreen', 'macos', 'linux'];

export type DesktopPlatformId = 'windows' | 'macos' | 'linux';

/** One downloadable build of a platform (e.g. Apple Silicon vs Intel). */
export type DesktopVariant = {
  id: string;
  /** Short build name shown on the button; omit for single-build platforms (icon-only button). */
  label?: string;
  href: string;
};

/**
 * Desktop installers. Each variant's `href` is a public file URL (in `public/`
 * or a public release asset). An empty `variants` list shows "Request on
 * WhatsApp" instead. Do not point at a private repo (404 for visitors).
 */
const desktopDownloads: { id: DesktopPlatformId; variants: DesktopVariant[] }[] = [
  {
    id: 'windows',
    variants: [
      {
        id: 'exe',
        href: 'https://github.com/mukto04/trackmycursor-build/releases/download/v1.1.0/TrackMyCursor_1.1.0_x64-setup.exe',
      },
    ],
  },
  {
    id: 'macos',
    variants: [
      { id: 'apple-silicon', label: 'Apple Silicon', href: '/TrackMyCursor.dmg' },
      { id: 'intel', label: 'Intel', href: '/TrackMyCursor-Intel.dmg' },
    ],
  },
  {
    id: 'linux',
    variants: [
      {
        id: 'deb',
        label: '.deb',
        href: 'https://github.com/mukto04/trackmycursor-build/releases/download/v1.1.0/TrackMyCursor_1.1.0_amd64.deb',
      },
      {
        id: 'rpm',
        label: '.rpm',
        href: 'https://github.com/mukto04/trackmycursor-build/releases/download/v1.1.0/TrackMyCursor-1.1.0-1.x86_64.rpm',
      },
    ],
  },
];

/** Decorative activity bars in the highlighted value column, as % of bar-area height. */
export const valueActivityBars = [18, 46, 72, 58, 40, 62, 55, 80, 48, 66, 92, 52, 70, 84, 60, 44, 76, 38, 64, 28];

/** Seat counts shown as monthly examples in the value band. */
const valueExampleSeats = [5, 10, 25, 50];

/**
 * App tutorial video, served from `public/videos/`.
 * To swap it: replace both files, then update width/height/duration.
 * Poster: `ffmpeg -ss 5 -i app-tutorial.mp4 -frames:v 1 -q:v 4 app-tutorial-poster.jpg`.
 */
const tutorialVideo = {
  src: 'https://www.youtube.com/embed/mcPOErorMBg',
  poster: '/videos/app-tutorial-poster.jpg',
  /** Intrinsic size; keeps the frame's aspect ratio stable (no CLS). */
  width: 1280,
  height: 720,
  durationSeconds: 63,
} as const;

/* Sample data for the coded product-preview mocks (not real customers). */

const overviewData = {
  trackedMinutes: 38 * 60 + 12,
  /** Hours per weekday, Mon-Sun. */
  weekHours: [41, 44, 39, 46, 38, 9, 4],
  todayIndex: 3,
  teamSize: 12,
  members: [
    { initials: 'AR', name: 'Aisha Rahman', app: 'VS Code', minutes: 408, activity: 88, status: 'active' },
    { initials: 'JM', name: 'Jonas Meyer', app: 'Figma', minutes: 352, activity: 74, status: 'active' },
    { initials: 'PS', name: 'Priya Sharma', app: 'Google Meet', minutes: 271, activity: 61, status: 'idle' },
    { initials: 'LC', name: 'Lucas Costa', app: 'Notion', minutes: 185, activity: 42, status: 'offline' },
  ],
} as const;

const activityData = {
  member: { initials: 'AR', name: 'Aisha Rahman' },
  avgActivity: 81,
  activeMinutes: 408,
  idleMinutes: 34,
  sessions: 4,
  /** Timeline start hour and one score per 15-minute block; null = not tracking. */
  startHour: 9,
  blocks: [
    72, 85, 90, 88, 64, 0, 78, 92, 95, 86, 81, 70,
    null, null, null, 66, 74, 88, 91, 83, 0, 0, 58, 76,
    84, 89, 93, 87, 79, 68, 55, 71, 82, 77, null, null,
  ] as (number | null)[],
  /** Newest first; `memo` indexes `mocks.activity.memos`. */
  log: [
    { time: '16:30', score: 82, apps: ['VS Code', 'Chrome'], memo: 0 },
    { time: '15:15', score: 89, apps: ['VS Code', 'Terminal'], memo: 1 },
    { time: '13:45', score: 74, apps: ['Google Meet', 'Notion'], memo: 2 },
    { time: '11:00', score: 92, apps: ['VS Code'], memo: 3 },
  ],
};

const timesheetsData = {
  /** Index into the week highlighted as today. */
  todayIndex: 3,
  /** Minutes per day Mon-Sun; 0 = nothing tracked. */
  rows: [
    { initials: 'AR', name: 'Aisha Rahman', minutes: [492, 510, 465, 408, 0, 0, 0] },
    { initials: 'JM', name: 'Jonas Meyer', minutes: [455, 480, 470, 352, 0, 0, 0] },
    { initials: 'PS', name: 'Priya Sharma', minutes: [420, 445, 390, 271, 0, 0, 0] },
    { initials: 'LC', name: 'Lucas Costa', minutes: [480, 0, 455, 185, 0, 0, 0] },
  ],
};

const screenshotItems: ScreenshotMockItem[] = [
  { time: '16:40', score: 84, screens: 1, layout: 'code' },
  { time: '16:30', score: 82, screens: 2, layout: 'code' },
  { time: '16:20', score: 77, screens: 1, layout: 'doc' },
  { time: '16:10', score: 90, screens: 1, layout: 'code' },
  { time: '15:50', score: 71, screens: 1, layout: 'grid', blurred: true },
  { time: '15:40', score: 88, screens: 1, layout: 'code' },
  { time: '15:30', score: 63, screens: 1, layout: 'call' },
  { time: '15:20', score: 86, screens: 1, layout: 'doc' },
];

/** Category -> fill class, darkest first. */
const appCategories: { id: AppCategory; fill: string }[] = [
  { id: 'development', fill: 'bg-ink' },
  { id: 'design', fill: 'bg-primary' },
  { id: 'meetings', fill: 'bg-primary/55' },
  { id: 'docs', fill: 'bg-ink/45' },
  { id: 'browsing', fill: 'bg-ink/25' },
];

const appUsage: { name: string; category: AppCategory; minutes: number }[] = [
  { name: 'VS Code', category: 'development', minutes: 860 },
  { name: 'Figma', category: 'design', minutes: 495 },
  { name: 'Google Meet', category: 'meetings', minutes: 380 },
  { name: 'Chrome', category: 'browsing', minutes: 310 },
  { name: 'Notion', category: 'docs', minutes: 225 },
  { name: 'Terminal', category: 'development', minutes: 150 },
];

/* ---------------------------------------------------------------------------
 * Localized content
 * ------------------------------------------------------------------------- */

/** All landing copy for one locale, shaped for the section components. */
export function buildLandingContent(m: LandingMessages, locale: Locale, seatPrice = 1) {
  const formatPrice = createPriceFormatter(locale);
  const price = formatPrice(seatPrice);
  const withPrice = (s: string) => format(s, { price });

  /** Formats minutes as "6h 48m" (or "45m" under an hour), in the locale's units. */
  const formatMinutes = (total: number) => {
    const h = Math.floor(total / 60);
    const mm = total % 60;
    return h
      ? format(m.common.hoursMinutes, { h, m: String(mm).padStart(2, '0') })
      : format(m.common.minutes, { m: mm });
  };
  const percent = (value: number) => format(m.common.percent, { value });

  const landingNav: NavItem[] = navOrder.map(({ key, href }) => ({ label: m.nav[key], href }));

  const authLinks = {
    login: { label: m.nav.login, href: hrefs.login },
    signup: { label: m.nav.signup, href: hrefs.signup },
  };

  const downloadCta = { label: m.hero.downloadCta, href: hrefs.desktopApp };

  const heroContent = {
    eyebrow: m.hero.eyebrow,
    title: m.hero.title,
    description: withPrice(m.hero.description),
    primaryCta: authLinks.signup,
    secondaryCta: downloadCta,
    /** Hero's main action: opens the tutorial video in a dialog. */
    videoCta: m.hero.watchVideo,
    assurances: m.hero.assurances,
  };

  const previewTabs: PreviewTab[] = previewTabIds.map((id) => {
    const image = previewImages[id];
    return {
      id,
      label: m.preview.tabs[id],
      image: image && { ...image, alt: m.preview.imageAlts[id] },
    };
  });

  const features: Feature[] = featureIds.map((id) => ({ id, ...m.features.items[id] }));

  const comparisonRows: ComparisonRow[] = m.comparison.rows.map((row) => ({ ...row, us: withPrice(row.us) }));

  const d = m.desktopApp;
  const platformCopy: Record<DesktopPlatformId, { title: string; note: string; download: string }> = {
    windows: { title: d.windowsTitle, note: d.windowsNote, download: d.download },
    macos: { title: d.macosTitle, note: d.macosNote, download: d.downloadMac },
    linux: { title: d.linuxTitle, note: d.linuxNote, download: d.downloadLinux },
  };

  const desktopAppContent = {
    ...d,
    platforms: desktopDownloads.map(({ id, variants }) => ({
      id,
      title: platformCopy[id].title,
      /** Builds without a public file are offered on request instead. */
      note: variants.length ? platformCopy[id].note : d.otherNote,
      variants,
      cta: variants.length ? platformCopy[id].download : d.requestBuild,
    })),
    warningSteps: warningIds.map((id) => ({ id, ...d.warningSteps[id] })),
  };

  const valueContent = {
    title: m.value.title,
    description: m.value.description,
    primaryCta: authLinks.signup,
    secondaryCta: { label: m.value.secondaryCta, href: hrefs.pricing },
  };

  /** Ordered short → tall; the last one is the highlighted (mint) column. */
  const valueStats: [ValueStat, ValueStat, ValueStat] = [
    { value: '0', ...m.value.stats.keystrokes },
    { value: String(featureIds.length), ...m.value.stats.modules },
    { value: price, ...m.value.stats.price },
  ];

  const valueExamples = valueExampleSeats.map((seats) => ({
    seats,
    label: plural(locale, m.value.exampleSeats, seats),
    total: format(m.value.examplePerMonth, { price: formatPrice(seats * seatPrice) }),
  }));

  const faqs: Faq[] = m.faq.items.map((item) => ({ q: item.q, a: withPrice(item.a) }));

  const ctaContent = {
    title: m.cta.title,
    assurances: m.cta.assurances.map(withPrice),
    primaryCta: { label: m.cta.primary, href: hrefs.signup },
    secondaryCta: downloadCta,
  };

  const footerColumns: FooterColumn[] = [
    { title: m.footer.product, links: landingNav },
    { title: m.footer.account, links: [authLinks.login, authLinks.signup] },
    { title: m.footer.support, links: [{ label: m.footer.whatsapp, href: supportLinks.whatsapp, external: true }] },
  ];

  const days = m.mocks.days;

  const overviewMock = {
    title: m.mocks.overview.title,
    ranges: [m.mocks.today, m.mocks.week, m.mocks.month],
    live: m.mocks.live,
    summary: m.mocks.overview.summary,
    stats: [
      { label: m.mocks.overview.stats.tracked, value: formatMinutes(overviewData.trackedMinutes), delta: '+6%' },
      { label: m.mocks.overview.stats.activeNow, value: '9 / 12' },
      { label: m.mocks.overview.stats.avgActivity, value: percent(76), delta: '+3%' },
      { label: m.mocks.overview.stats.screenshots, value: new Intl.NumberFormat(numberLocale(locale)).format(1284) },
    ] satisfies OverviewStat[],
    vsYesterday: m.mocks.overview.vsYesterday,
    hoursThisWeek: m.mocks.overview.hoursThisWeek,
    weekTotal: format(m.mocks.overview.weekTotal, {
      hours: overviewData.weekHours.reduce((sum, h) => sum + h, 0),
    }),
    week: overviewData.weekHours.map((hours, i) => ({ day: days[i], hours })),
    todayIndex: overviewData.todayIndex,
    team: m.mocks.overview.team,
    members: format(m.mocks.overview.members, { count: overviewData.teamSize }),
    statusLabel: m.mocks.overview.status,
    rows: overviewData.members.map(({ minutes, ...member }) => ({
      ...member,
      tracked: formatMinutes(minutes),
    })) satisfies OverviewMember[],
  };

  const activityMock = {
    title: m.mocks.activity.title,
    member: activityData.member,
    day: m.mocks.today,
    summary: m.mocks.activity.summary,
    stats: [
      { label: m.mocks.activity.stats.avgActivity, value: percent(activityData.avgActivity) },
      { label: m.mocks.activity.stats.activeTime, value: formatMinutes(activityData.activeMinutes) },
      { label: m.mocks.activity.stats.idle, value: formatMinutes(activityData.idleMinutes) },
      { label: m.mocks.activity.stats.sessions, value: String(activityData.sessions) },
    ],
    timeline: m.mocks.activity.timeline,
    legend: m.mocks.activity.legend,
    logTitle: m.mocks.activity.log,
    startHour: activityData.startHour,
    blocks: activityData.blocks,
    log: activityData.log.map((e) => ({ ...e, memo: m.mocks.activity.memos[e.memo] ?? '' })) satisfies ActivityEntry[],
  };

  const timesheetsMock = {
    ...m.mocks.timesheets,
    range: m.mocks.thisWeek,
    days,
    todayIndex: timesheetsData.todayIndex,
    rows: timesheetsData.rows,
  };

  const screenshotsMock = {
    ...m.mocks.screenshots,
    today: m.mocks.today,
    member: activityData.member,
    items: screenshotItems,
  };

  const appUsageMock = {
    title: m.mocks.apps.title,
    summary: m.mocks.apps.summary,
    byCategory: m.mocks.apps.byCategory,
    total: m.mocks.total,
    range: m.mocks.today,
    otherRange: m.mocks.week,
    categories: appCategories.map((c) => ({ ...c, name: m.mocks.apps.categories[c.id] })),
    apps: appUsage.map((a) => ({ ...a, categoryLabel: m.mocks.apps.categories[a.category] })),
  };


  return {
    common: m.common,
    nav: m.nav,
    formatPrice,
    formatMinutes,
    percent,
    price,
    landingNav,
    authLinks,
    heroContent,
    pageHeroes: {
      download: m.pages.download,
      pricing: { ...m.pages.pricing, description: withPrice(m.pages.pricing.description) },
      demo: m.pages.demo,
    },
    demoContent: {
      ...m.demo,
      accounts: demoAccounts.map((a) => ({ ...a, label: m.demo.credentials.roles[a.role] })),
      loginHref: hrefs.login,
    },
    preview: { label: m.preview.label, statement: m.preview.statement, scrollCue: m.preview.scrollCue, tabs: previewTabs },
    manifesto: m.manifesto,
    ribbon: m.ribbon,
    featuresContent: { title: m.features.title, description: m.features.description },
    features,
    appCloud: m.appCloud,
    activityTrail: m.activityTrail,
    testimonialsContent: {
      title: m.testimonials.title,
      items: testimonials.map((item, i) => ({
        ...item,
        ...(m.testimonials.items[i] ?? {}),
      })),
    },
    comparisonContent: {
      title: m.comparison.title,
      description: m.comparison.description,
      topicLabel: m.comparison.topicLabel,
      themLabel: m.comparison.themLabel,
      usLabel: 'TrackMyCursor',
    },
    comparisonRows,
    howItWorksContent: {
      title: m.howItWorks.title,
      description: m.howItWorks.description,
      stepArc: m.howItWorks.stepArc,
    },
    steps: m.howItWorks.steps satisfies readonly Step[],
    tutorialContent: {
      ...m.tutorial,
      video: tutorialVideo,
      /** "0:08" style; Latin digits like the rest of the page. */
      durationLabel: `${Math.floor(tutorialVideo.durationSeconds / 60)}:${String(tutorialVideo.durationSeconds % 60).padStart(2, '0')}`,
    },
    desktopAppContent,
    valueContent,
    valueStats,
    valueExamples,
    pricing: m.pricing,
    faqContent: { title: m.faq.title, description: m.faq.description, supportLabel: m.common.askWhatsApp, prev: m.faq.prev, next: m.faq.next },
    faqs,
    ctaContent,
    footerTagline: m.footer.tagline,
    footerCta: authLinks.signup,
    footerColumns,
    whatsappButton: m.whatsappButton,
    overviewMock,
    activityMock,
    timesheetsMock,
    screenshotsMock,
    appUsageMock,
  };
}

export type LandingContent = ReturnType<typeof buildLandingContent>;
