import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TrackMyCursor — Laptop & Desktop Time Tracker',
    short_name: 'TrackMyCursor',
    description:
      'Honest laptop and desktop time tracking for remote teams with multi-monitor screenshots, activity levels without keylogging, and automated timesheets.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0f1c',
    theme_color: '#10b981',
    icons: [
      {
        src: '/images/trackmycursor-icon.png',
        sizes: '256x256',
        type: 'image/png',
      },
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
