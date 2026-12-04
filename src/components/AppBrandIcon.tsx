'use client';

import React, { useState } from 'react';

type BrandMatch = {
  match: RegExp;
  iconUrl: string;
  bg?: string;
};

const APP_BRANDS: BrandMatch[] = [
  // Browsers
  { match: /brave/i, iconUrl: 'https://cdn.simpleicons.org/brave/FB542B', bg: 'rgba(251, 84, 43, 0.16)' },
  { match: /chrome/i, iconUrl: 'https://cdn.simpleicons.org/googlechrome/4285F4', bg: 'rgba(66, 133, 244, 0.16)' },
  { match: /\bedge\b|msedge/i, iconUrl: 'https://www.google.com/s2/favicons?domain=microsoft.com&sz=64', bg: 'rgba(0, 120, 215, 0.16)' },
  { match: /firefox/i, iconUrl: 'https://cdn.simpleicons.org/firefox/FF7139', bg: 'rgba(255, 113, 57, 0.16)' },
  { match: /safari/i, iconUrl: 'https://cdn.simpleicons.org/safari/0FB5EE', bg: 'rgba(15, 181, 238, 0.16)' },
  { match: /opera/i, iconUrl: 'https://cdn.simpleicons.org/opera/FF1B2D', bg: 'rgba(255, 27, 45, 0.16)' },
  { match: /\barc\b/i, iconUrl: 'https://cdn.simpleicons.org/arc/5A65EA', bg: 'rgba(90, 101, 234, 0.16)' },

  // IDEs & Dev Tools
  { match: /antigravity/i, iconUrl: 'https://cdn.simpleicons.org/googlegemini/8E75B2', bg: 'rgba(142, 117, 178, 0.18)' },
  { match: /vs\s*code|visual studio code|\bcode\b/i, iconUrl: 'https://www.google.com/s2/favicons?domain=code.visualstudio.com&sz=64', bg: 'rgba(0, 122, 204, 0.18)' },
  { match: /cursor/i, iconUrl: 'https://www.google.com/s2/favicons?domain=cursor.com&sz=64', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /android\s*studio/i, iconUrl: 'https://cdn.simpleicons.org/androidstudio/3DDC84', bg: 'rgba(61, 220, 132, 0.16)' },
  { match: /intellij/i, iconUrl: 'https://cdn.simpleicons.org/intellijidea/FFFFFF', bg: 'rgba(254, 49, 93, 0.18)' },
  { match: /webstorm/i, iconUrl: 'https://cdn.simpleicons.org/webstorm/00CDD7', bg: 'rgba(0, 205, 215, 0.16)' },
  { match: /pycharm/i, iconUrl: 'https://cdn.simpleicons.org/pycharm/21D789', bg: 'rgba(33, 215, 137, 0.16)' },
  { match: /xcode/i, iconUrl: 'https://cdn.simpleicons.org/xcode/147EFB', bg: 'rgba(20, 126, 251, 0.16)' },
  { match: /sublime/i, iconUrl: 'https://cdn.simpleicons.org/sublimetext/FF9800', bg: 'rgba(255, 152, 0, 0.16)' },
  { match: /postman/i, iconUrl: 'https://cdn.simpleicons.org/postman/FF6C37', bg: 'rgba(255, 108, 55, 0.16)' },
  { match: /docker/i, iconUrl: 'https://cdn.simpleicons.org/docker/2496ED', bg: 'rgba(36, 150, 237, 0.16)' },
  { match: /github/i, iconUrl: 'https://cdn.simpleicons.org/github/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /terminal|powershell|cmd|iterm|warp|windowsterminal|bash|zsh/i, iconUrl: 'https://cdn.simpleicons.org/gnubash/4EAA25', bg: 'rgba(78, 170, 37, 0.16)' },

  // Communication & Remote
  { match: /whatsapp/i, iconUrl: 'https://cdn.simpleicons.org/whatsapp/25D366', bg: 'rgba(37, 211, 102, 0.16)' },
  { match: /slack/i, iconUrl: 'https://cdn.simpleicons.org/slack/E01E5A', bg: 'rgba(224, 30, 90, 0.16)' },
  { match: /discord/i, iconUrl: 'https://cdn.simpleicons.org/discord/5865F2', bg: 'rgba(88, 101, 242, 0.18)' },
  { match: /telegram/i, iconUrl: 'https://cdn.simpleicons.org/telegram/26A5E4', bg: 'rgba(38, 165, 228, 0.16)' },
  { match: /teams/i, iconUrl: 'https://www.google.com/s2/favicons?domain=teams.microsoft.com&sz=64', bg: 'rgba(98, 100, 167, 0.2)' },
  { match: /zoom/i, iconUrl: 'https://cdn.simpleicons.org/zoom/0B5CFF', bg: 'rgba(11, 92, 255, 0.18)' },
  { match: /anydesk/i, iconUrl: 'https://cdn.simpleicons.org/anydesk/EF443B', bg: 'rgba(239, 68, 59, 0.16)' },
  { match: /teamviewer/i, iconUrl: 'https://cdn.simpleicons.org/teamviewer/0E8EE9', bg: 'rgba(14, 142, 233, 0.16)' },

  // Design & Productivity
  { match: /figma/i, iconUrl: 'https://cdn.simpleicons.org/figma/F24E1E', bg: 'rgba(242, 78, 30, 0.16)' },
  { match: /photoshop/i, iconUrl: 'https://www.google.com/s2/favicons?domain=adobe.com&sz=64', bg: 'rgba(49, 168, 255, 0.18)' },
  { match: /illustrator|premiere|after\s*effects|adobe/i, iconUrl: 'https://www.google.com/s2/favicons?domain=adobe.com&sz=64', bg: 'rgba(255, 0, 0, 0.16)' },
  { match: /canva/i, iconUrl: 'https://cdn.simpleicons.org/canva/00C4CC', bg: 'rgba(0, 196, 204, 0.16)' },
  { match: /notion/i, iconUrl: 'https://cdn.simpleicons.org/notion/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /obsidian/i, iconUrl: 'https://cdn.simpleicons.org/obsidian/7C3AED', bg: 'rgba(124, 58, 237, 0.18)' },
  { match: /linear/i, iconUrl: 'https://cdn.simpleicons.org/linear/5E6AD2', bg: 'rgba(94, 106, 210, 0.18)' },
  { match: /jira/i, iconUrl: 'https://cdn.simpleicons.org/jira/0052CC', bg: 'rgba(0, 82, 204, 0.18)' },
  { match: /trello/i, iconUrl: 'https://cdn.simpleicons.org/trello/0052CC', bg: 'rgba(0, 82, 204, 0.18)' },
  { match: /clickup/i, iconUrl: 'https://cdn.simpleicons.org/clickup/7B68EE', bg: 'rgba(123, 104, 238, 0.18)' },

  // OS & Office & Media
  { match: /trackmycursor/i, iconUrl: '/images/trackmycursor-icon.png', bg: 'rgba(16, 185, 129, 0.16)' },
  { match: /explorer|finder/i, iconUrl: 'https://cdn.simpleicons.org/files/3B82F6', bg: 'rgba(59, 130, 246, 0.16)' },
  { match: /excel/i, iconUrl: 'https://www.google.com/s2/favicons?domain=excel.cloud.microsoft&sz=64', bg: 'rgba(33, 115, 70, 0.2)' },
  { match: /word/i, iconUrl: 'https://www.google.com/s2/favicons?domain=word.cloud.microsoft&sz=64', bg: 'rgba(43, 87, 154, 0.2)' },
  { match: /outlook/i, iconUrl: 'https://www.google.com/s2/favicons?domain=outlook.live.com&sz=64', bg: 'rgba(0, 120, 212, 0.2)' },
  { match: /spotify/i, iconUrl: 'https://cdn.simpleicons.org/spotify/1DB954', bg: 'rgba(29, 185, 84, 0.16)' },
  { match: /vlc/i, iconUrl: 'https://cdn.simpleicons.org/vlcmediaplayer/FF8800', bg: 'rgba(255, 136, 0, 0.16)' },
];

export function resolveAppBrand(appName: string): BrandMatch | null {
  const clean = (appName || '').trim();
  if (!clean) return null;
  for (const entry of APP_BRANDS) {
    if (entry.match.test(clean)) return entry;
  }
  return null;
}

export function AppBrandIcon({
  appName,
  fallbackText,
  fallbackBg,
  fallbackColor,
  size = 36,
}: {
  appName: string;
  fallbackText: string;
  fallbackBg: string;
  fallbackColor: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const brand = resolveAppBrand(appName);

  const showImage = Boolean(brand && !failed);
  const iconDim = Math.round(size * 0.56);

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        background: showImage && brand?.bg ? brand.bg : fallbackBg,
        borderRadius: '8px',
        marginBottom: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: fallbackColor,
        fontWeight: 'bold',
        fontSize: '11px',
        cursor: 'default',
        border: showImage ? '1px solid rgba(255,255,255,0.08)' : 'none',
      }}
    >
      {showImage && brand ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={brand.iconUrl}
          alt={appName}
          width={iconDim}
          height={iconDim}
          onError={() => setFailed(true)}
          style={{
            width: `${iconDim}px`,
            height: `${iconDim}px`,
            objectFit: 'contain',
            borderRadius: '3px',
          }}
        />
      ) : (
        fallbackText
      )}
    </div>
  );
}
