import Image from 'next/image';
import { Activity, AppWindow, CalendarDays, Camera, LayoutDashboard, type LucideIcon } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/shadcn/tabs';
import type { PreviewTabId } from './content';
import { useBrandPrefs } from '@/components/blocks/brand-root';
import { useLandingContent } from './landing-content';
import type { ComponentType } from 'react';
import { ActivityMock } from './activity-mock';
import { AppUsageMock } from './app-usage-mock';
import { OverviewMock } from './overview-mock';
import { ScreenshotsMock } from './screenshots-mock';
import { TimesheetsMock } from './timesheets-mock';

const tabIcons: Record<PreviewTabId, LucideIcon> = {
  overview: LayoutDashboard,
  activity: Activity,
  timesheets: CalendarDays,
  screenshots: Camera,
  apps: AppWindow,
};

/** Coded mocks for tabs that have no screenshot in `previewTabs`. */
const tabMocks: Partial<Record<PreviewTabId, ComponentType>> = {
  overview: OverviewMock,
  activity: ActivityMock,
  timesheets: TimesheetsMock,
  screenshots: ScreenshotsMock,
  apps: AppUsageMock,
};

/**
 * Tabbed product preview under the hero: one cell per module, active cell
 * marked by a mint rule; below it the screenshot for that module, edge to edge.
 * Rendered inside the client landing tree; Radix Tabs owns the selection state.
 * Assets and alt text live in `previewTabs` (content.ts).
 */
export function ProductPreview() {
  const { preview } = useLandingContent();
  const previewTabs = preview.tabs;
  const { dir } = useBrandPrefs();

  return (
    <Tabs defaultValue={previewTabs[0].id} dir={dir} className="gap-0">
      <TabsList
        variant="line"
        aria-label={preview.label}
        className="grid w-full grid-cols-5 gap-0 rounded-none border-y border-line bg-transparent p-0 group-data-[orientation=horizontal]/tabs:h-auto"
      >
        {previewTabs.map((tab) => {
          const Icon = tabIcons[tab.id];
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="h-auto min-h-16 flex-col gap-1.5 rounded-none border-0 border-e border-line px-1 py-3 font-display text-caption font-medium text-ink/60 transition-colors duration-200 last:border-e-0 hover:bg-muted hover:text-ink focus-visible:ring-0 focus-visible:outline-2 focus-visible:-outline-offset-2 data-[state=active]:text-ink after:bg-primary group-data-[orientation=horizontal]/tabs:after:bottom-0 group-data-[orientation=horizontal]/tabs:after:h-[3px] [&_svg:not([class*='size-'])]:size-5"
            >
              <Icon aria-hidden strokeWidth={1.75} />
              <span className="sr-only sm:not-sr-only">{tab.label}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>

      {previewTabs.map((tab, i) => (
        <TabsContent
          key={tab.id}
          value={tab.id}
          className="animate-in fade-in-0 duration-200"
        >
          {tab.image ? (
            tab.image.backdrop ? (
              // Mockup with its own flat backdrop: native width, centred on a matching panel.
              <div className="flex justify-center" style={{ backgroundColor: tab.image.backdrop }}>
                <Image
                  src={tab.image.src}
                  width={tab.image.width}
                  height={tab.image.height}
                  alt={tab.image.alt}
                  priority={i === 0}
                  unoptimized
                  sizes={`(min-width: ${tab.image.width}px) ${tab.image.width}px, 100vw`}
                  style={{ maxWidth: tab.image.width }}
                  className="block h-auto w-full"
                />
              </div>
            ) : (
              <Image
                src={tab.image.src}
                width={tab.image.width}
                height={tab.image.height}
                alt={tab.image.alt}
                priority={i === 0}
                unoptimized
                sizes="(min-width: 1280px) 76rem, 100vw"
                className="block h-auto w-full"
              />
            )
          ) : (
            (() => {
              const Mock = tabMocks[tab.id];
              return Mock ? <Mock /> : null;
            })()
          )}
        </TabsContent>
      ))}
    </Tabs>
  );
}
