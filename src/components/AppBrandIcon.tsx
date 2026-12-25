'use client';

import React, { useEffect, useState } from 'react';

// ---------------------------------------------------------------------------
// Real OS icons: the desktop app extracts the actual icon from the running
// .exe/.app (same as the taskbar) and uploads it once so web panels show it too.
// ---------------------------------------------------------------------------
const nativeIconCache = new Map<string, Promise<string | null>>();
const uploadedIcons = new Set<string>();

function normalizeAppKey(name: string) {
  return (name || '').trim().toLowerCase().replace(/\.exe$/i, '');
}

function getNativeAppIcon(appName: string): Promise<string | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const core = (window as any).__TAURI__?.core;
  if (!core?.invoke) return Promise.resolve(null);
  const key = normalizeAppKey(appName);
  if (!key) return Promise.resolve(null);
  const cached = nativeIconCache.get(key);
  if (cached) return cached;
  const p = (core.invoke('get_app_icon', { appName: appName.trim() }) as Promise<string | null>)
    .then((dataUrl) => {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/png;base64,')) {
        if (!uploadedIcons.has(key)) {
          uploadedIcons.add(key);
          fetch('/api/tracker/app-icon', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ appName: appName.trim(), dataUrl }),
          }).catch(() => uploadedIcons.delete(key));
        }
        return dataUrl;
      }
      nativeIconCache.delete(key); // allow retry later once the app has been seen
      return null;
    })
    .catch(() => {
      nativeIconCache.delete(key);
      return null;
    });
  nativeIconCache.set(key, p);
  return p;
}

type BrandMatch = {
  match: RegExp;
  iconUrl: string;
  bg?: string;
};

const APP_BRANDS: BrandMatch[] = [
  // Browsers
  { match: /brave/i, iconUrl: 'https://cdn.simpleicons.org/brave/FB542B', bg: 'rgba(251, 84, 43, 0.16)' },
  { match: /chrome|chromium/i, iconUrl: 'https://cdn.simpleicons.org/googlechrome/4285F4', bg: 'rgba(66, 133, 244, 0.16)' },
  { match: /\bedge\b|msedge/i, iconUrl: 'https://www.google.com/s2/favicons?domain=microsoft.com&sz=64', bg: 'rgba(0, 120, 215, 0.16)' },
  { match: /firefox|librewolf|waterfox/i, iconUrl: 'https://cdn.simpleicons.org/firefox/FF7139', bg: 'rgba(255, 113, 57, 0.16)' },
  { match: /safari/i, iconUrl: 'https://cdn.simpleicons.org/safari/0FB5EE', bg: 'rgba(15, 181, 238, 0.16)' },
  { match: /opera/i, iconUrl: 'https://cdn.simpleicons.org/opera/FF1B2D', bg: 'rgba(255, 27, 45, 0.16)' },
  { match: /vivaldi/i, iconUrl: 'https://cdn.simpleicons.org/vivaldi/EF3939', bg: 'rgba(239, 57, 57, 0.16)' },
  { match: /\barc\b/i, iconUrl: 'https://cdn.simpleicons.org/arc/5A65EA', bg: 'rgba(90, 101, 234, 0.16)' },
  { match: /\btor\b/i, iconUrl: 'https://cdn.simpleicons.org/torbrowser/7D4698', bg: 'rgba(125, 70, 152, 0.18)' },
  { match: /zen\s*browser/i, iconUrl: 'https://cdn.simpleicons.org/zenbrowser/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },

  // AI & Assistants
  { match: /antigravity/i, iconUrl: 'https://cdn.simpleicons.org/googlegemini/8E75B2', bg: 'rgba(142, 117, 178, 0.18)' },
  { match: /chatgpt|openai/i, iconUrl: 'https://cdn.simpleicons.org/openai/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /claude/i, iconUrl: 'https://cdn.simpleicons.org/claude/D97757', bg: 'rgba(217, 119, 87, 0.18)' },
  { match: /perplexity/i, iconUrl: 'https://cdn.simpleicons.org/perplexity/1FB8CD', bg: 'rgba(31, 184, 205, 0.16)' },
  { match: /ollama/i, iconUrl: 'https://cdn.simpleicons.org/ollama/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /windsurf|codeium/i, iconUrl: 'https://cdn.simpleicons.org/codeium/09B6A2', bg: 'rgba(9, 182, 162, 0.16)' },

  // IDEs, Editors & Dev Tools
  { match: /vs\s*code|visual studio code|\bcode\b/i, iconUrl: 'https://www.google.com/s2/favicons?domain=code.visualstudio.com&sz=64', bg: 'rgba(0, 122, 204, 0.18)' },
  { match: /visual studio(?! code)/i, iconUrl: 'https://www.google.com/s2/favicons?domain=visualstudio.microsoft.com&sz=64', bg: 'rgba(92, 45, 145, 0.2)' },
  { match: /cursor/i, iconUrl: 'https://www.google.com/s2/favicons?domain=cursor.com&sz=64', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /\bzed\b/i, iconUrl: 'https://cdn.simpleicons.org/zedindustries/084CCF', bg: 'rgba(8, 76, 207, 0.18)' },
  { match: /android\s*studio/i, iconUrl: 'https://cdn.simpleicons.org/androidstudio/3DDC84', bg: 'rgba(61, 220, 132, 0.16)' },
  { match: /intellij/i, iconUrl: 'https://cdn.simpleicons.org/intellijidea/FFFFFF', bg: 'rgba(254, 49, 93, 0.18)' },
  { match: /webstorm/i, iconUrl: 'https://cdn.simpleicons.org/webstorm/00CDD7', bg: 'rgba(0, 205, 215, 0.16)' },
  { match: /pycharm/i, iconUrl: 'https://cdn.simpleicons.org/pycharm/21D789', bg: 'rgba(33, 215, 137, 0.16)' },
  { match: /phpstorm/i, iconUrl: 'https://cdn.simpleicons.org/phpstorm/B345F1', bg: 'rgba(179, 69, 241, 0.18)' },
  { match: /goland/i, iconUrl: 'https://cdn.simpleicons.org/goland/00ADD8', bg: 'rgba(0, 173, 216, 0.16)' },
  { match: /\brider\b/i, iconUrl: 'https://cdn.simpleicons.org/rider/C90F5E', bg: 'rgba(201, 15, 94, 0.18)' },
  { match: /datagrip/i, iconUrl: 'https://cdn.simpleicons.org/datagrip/22D88F', bg: 'rgba(34, 216, 143, 0.16)' },
  { match: /clion/i, iconUrl: 'https://cdn.simpleicons.org/clion/22D88F', bg: 'rgba(34, 216, 143, 0.16)' },
  { match: /rubymine/i, iconUrl: 'https://cdn.simpleicons.org/rubymine/FC801D', bg: 'rgba(252, 128, 29, 0.16)' },
  { match: /xcode/i, iconUrl: 'https://cdn.simpleicons.org/xcode/147EFB', bg: 'rgba(20, 126, 251, 0.16)' },
  { match: /sublime/i, iconUrl: 'https://cdn.simpleicons.org/sublimetext/FF9800', bg: 'rgba(255, 152, 0, 0.16)' },
  { match: /notepad\+\+/i, iconUrl: 'https://cdn.simpleicons.org/notepadplusplus/90E59A', bg: 'rgba(144, 229, 154, 0.16)' },
  { match: /neovim|nvim/i, iconUrl: 'https://cdn.simpleicons.org/neovim/57A143', bg: 'rgba(87, 161, 67, 0.16)' },
  { match: /\bvim\b/i, iconUrl: 'https://cdn.simpleicons.org/vim/019733', bg: 'rgba(1, 151, 51, 0.16)' },
  { match: /eclipse/i, iconUrl: 'https://cdn.simpleicons.org/eclipseide/2C2255', bg: 'rgba(99, 102, 241, 0.18)' },
  { match: /jupyter/i, iconUrl: 'https://cdn.simpleicons.org/jupyter/F37626', bg: 'rgba(243, 118, 38, 0.16)' },
  { match: /rstudio/i, iconUrl: 'https://cdn.simpleicons.org/rstudioide/75AADB', bg: 'rgba(117, 170, 219, 0.16)' },
  { match: /postman/i, iconUrl: 'https://cdn.simpleicons.org/postman/FF6C37', bg: 'rgba(255, 108, 55, 0.16)' },
  { match: /insomnia/i, iconUrl: 'https://cdn.simpleicons.org/insomnia/4000BF', bg: 'rgba(124, 58, 237, 0.18)' },
  { match: /bruno/i, iconUrl: 'https://cdn.simpleicons.org/bruno/F4AA41', bg: 'rgba(244, 170, 65, 0.16)' },
  { match: /docker/i, iconUrl: 'https://cdn.simpleicons.org/docker/2496ED', bg: 'rgba(36, 150, 237, 0.16)' },
  { match: /kubernetes|k8s|lens/i, iconUrl: 'https://cdn.simpleicons.org/kubernetes/326CE5', bg: 'rgba(50, 108, 229, 0.18)' },
  { match: /github/i, iconUrl: 'https://cdn.simpleicons.org/github/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /gitlab/i, iconUrl: 'https://cdn.simpleicons.org/gitlab/FC6D26', bg: 'rgba(252, 109, 38, 0.16)' },
  { match: /bitbucket/i, iconUrl: 'https://cdn.simpleicons.org/bitbucket/0052CC', bg: 'rgba(0, 82, 204, 0.18)' },
  { match: /gitkraken/i, iconUrl: 'https://cdn.simpleicons.org/gitkraken/179287', bg: 'rgba(23, 146, 135, 0.16)' },
  { match: /sourcetree/i, iconUrl: 'https://cdn.simpleicons.org/sourcetree/0052CC', bg: 'rgba(0, 82, 204, 0.18)' },
  { match: /dbeaver/i, iconUrl: 'https://cdn.simpleicons.org/dbeaver/382923', bg: 'rgba(180, 140, 120, 0.18)' },
  { match: /mongodb|compass/i, iconUrl: 'https://cdn.simpleicons.org/mongodb/47A248', bg: 'rgba(71, 162, 72, 0.16)' },
  { match: /pgadmin|postgres/i, iconUrl: 'https://cdn.simpleicons.org/postgresql/4169E1', bg: 'rgba(65, 105, 225, 0.18)' },
  { match: /mysql|workbench|heidisql/i, iconUrl: 'https://cdn.simpleicons.org/mysql/4479A1', bg: 'rgba(68, 121, 161, 0.18)' },
  { match: /tableplus/i, iconUrl: 'https://www.google.com/s2/favicons?domain=tableplus.com&sz=64', bg: 'rgba(250, 204, 21, 0.16)' },
  { match: /filezilla/i, iconUrl: 'https://cdn.simpleicons.org/filezilla/BF0000', bg: 'rgba(191, 0, 0, 0.16)' },
  { match: /virtualbox/i, iconUrl: 'https://cdn.simpleicons.org/virtualbox/183A61', bg: 'rgba(59, 130, 246, 0.18)' },
  { match: /vmware/i, iconUrl: 'https://cdn.simpleicons.org/vmware/607078', bg: 'rgba(96, 112, 120, 0.2)' },
  { match: /iterm/i, iconUrl: 'https://cdn.simpleicons.org/iterm2/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /\bwarp\b/i, iconUrl: 'https://cdn.simpleicons.org/warp/01A4FF', bg: 'rgba(1, 164, 255, 0.16)' },
  { match: /terminal|powershell|cmd|windowsterminal|bash|zsh|konsole|alacritty|kitty|wezterm/i, iconUrl: 'https://cdn.simpleicons.org/gnubash/4EAA25', bg: 'rgba(78, 170, 37, 0.16)' },

  // Communication & Remote
  { match: /whatsapp/i, iconUrl: 'https://cdn.simpleicons.org/whatsapp/25D366', bg: 'rgba(37, 211, 102, 0.16)' },
  { match: /slack/i, iconUrl: 'https://cdn.simpleicons.org/slack/E01E5A', bg: 'rgba(224, 30, 90, 0.16)' },
  { match: /discord/i, iconUrl: 'https://cdn.simpleicons.org/discord/5865F2', bg: 'rgba(88, 101, 242, 0.18)' },
  { match: /telegram/i, iconUrl: 'https://cdn.simpleicons.org/telegram/26A5E4', bg: 'rgba(38, 165, 228, 0.16)' },
  { match: /teams/i, iconUrl: 'https://www.google.com/s2/favicons?domain=teams.microsoft.com&sz=64', bg: 'rgba(98, 100, 167, 0.2)' },
  { match: /zoom/i, iconUrl: 'https://cdn.simpleicons.org/zoom/0B5CFF', bg: 'rgba(11, 92, 255, 0.18)' },
  { match: /google\s*meet/i, iconUrl: 'https://cdn.simpleicons.org/googlemeet/00897B', bg: 'rgba(0, 137, 123, 0.16)' },
  { match: /messenger/i, iconUrl: 'https://cdn.simpleicons.org/messenger/00B2FF', bg: 'rgba(0, 178, 255, 0.16)' },
  { match: /signal/i, iconUrl: 'https://cdn.simpleicons.org/signal/3A76F0', bg: 'rgba(58, 118, 240, 0.16)' },
  { match: /viber/i, iconUrl: 'https://cdn.simpleicons.org/viber/7360F2', bg: 'rgba(115, 96, 242, 0.18)' },
  { match: /thunderbird/i, iconUrl: 'https://cdn.simpleicons.org/thunderbird/0A84FF', bg: 'rgba(10, 132, 255, 0.16)' },
  { match: /gmail/i, iconUrl: 'https://cdn.simpleicons.org/gmail/EA4335', bg: 'rgba(234, 67, 53, 0.16)' },
  { match: /anydesk/i, iconUrl: 'https://cdn.simpleicons.org/anydesk/EF443B', bg: 'rgba(239, 68, 59, 0.16)' },
  { match: /teamviewer/i, iconUrl: 'https://cdn.simpleicons.org/teamviewer/0E8EE9', bg: 'rgba(14, 142, 233, 0.16)' },
  { match: /loom/i, iconUrl: 'https://cdn.simpleicons.org/loom/625DF5', bg: 'rgba(98, 93, 245, 0.18)' },

  // Design, 3D & Video
  { match: /figma/i, iconUrl: 'https://cdn.simpleicons.org/figma/F24E1E', bg: 'rgba(242, 78, 30, 0.16)' },
  { match: /framer/i, iconUrl: 'https://cdn.simpleicons.org/framer/0055FF', bg: 'rgba(0, 85, 255, 0.18)' },
  { match: /sketch/i, iconUrl: 'https://cdn.simpleicons.org/sketch/F7B500', bg: 'rgba(247, 181, 0, 0.16)' },
  { match: /canva/i, iconUrl: 'https://cdn.simpleicons.org/canva/00C4CC', bg: 'rgba(0, 196, 204, 0.16)' },
  { match: /blender/i, iconUrl: 'https://cdn.simpleicons.org/blender/E87D0D', bg: 'rgba(232, 125, 13, 0.16)' },
  { match: /unity/i, iconUrl: 'https://cdn.simpleicons.org/unity/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /unreal/i, iconUrl: 'https://cdn.simpleicons.org/unrealengine/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /gimp/i, iconUrl: 'https://cdn.simpleicons.org/gimp/5C5543', bg: 'rgba(156, 163, 175, 0.18)' },
  { match: /inkscape/i, iconUrl: 'https://cdn.simpleicons.org/inkscape/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /davinci/i, iconUrl: 'https://cdn.simpleicons.org/davinciresolve/233A51', bg: 'rgba(59, 130, 246, 0.18)' },
  { match: /obs/i, iconUrl: 'https://cdn.simpleicons.org/obsstudio/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /photoshop|illustrator|premiere|after\s*effects|indesign|lightroom|xd|acrobat|adobe/i, iconUrl: 'https://www.google.com/s2/favicons?domain=adobe.com&sz=64', bg: 'rgba(255, 0, 0, 0.16)' },
  { match: /autocad|autodesk|revit|maya|3ds/i, iconUrl: 'https://cdn.simpleicons.org/autodesk/0696D7', bg: 'rgba(6, 150, 215, 0.16)' },
  { match: /miro/i, iconUrl: 'https://cdn.simpleicons.org/miro/FFD02F', bg: 'rgba(255, 208, 47, 0.16)' },

  // Productivity, Docs & PM
  { match: /notion/i, iconUrl: 'https://cdn.simpleicons.org/notion/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
  { match: /obsidian/i, iconUrl: 'https://cdn.simpleicons.org/obsidian/7C3AED', bg: 'rgba(124, 58, 237, 0.18)' },
  { match: /linear/i, iconUrl: 'https://cdn.simpleicons.org/linear/5E6AD2', bg: 'rgba(94, 106, 210, 0.18)' },
  { match: /jira/i, iconUrl: 'https://cdn.simpleicons.org/jira/0052CC', bg: 'rgba(0, 82, 204, 0.18)' },
  { match: /confluence/i, iconUrl: 'https://cdn.simpleicons.org/confluence/172B4D', bg: 'rgba(59, 130, 246, 0.18)' },
  { match: /trello/i, iconUrl: 'https://cdn.simpleicons.org/trello/0052CC', bg: 'rgba(0, 82, 204, 0.18)' },
  { match: /asana/i, iconUrl: 'https://cdn.simpleicons.org/asana/F06A6A', bg: 'rgba(240, 106, 106, 0.16)' },
  { match: /clickup/i, iconUrl: 'https://cdn.simpleicons.org/clickup/7B68EE', bg: 'rgba(123, 104, 238, 0.18)' },
  { match: /airtable/i, iconUrl: 'https://cdn.simpleicons.org/airtable/18BFFF', bg: 'rgba(24, 191, 255, 0.16)' },
  { match: /todoist/i, iconUrl: 'https://cdn.simpleicons.org/todoist/E44332', bg: 'rgba(228, 67, 50, 0.16)' },
  { match: /evernote/i, iconUrl: 'https://cdn.simpleicons.org/evernote/00A82D', bg: 'rgba(0, 168, 45, 0.16)' },
  { match: /hubspot/i, iconUrl: 'https://cdn.simpleicons.org/hubspot/FF7A59', bg: 'rgba(255, 122, 89, 0.16)' },
  { match: /salesforce/i, iconUrl: 'https://cdn.simpleicons.org/salesforce/00A1E0', bg: 'rgba(0, 161, 224, 0.16)' },
  { match: /zendesk/i, iconUrl: 'https://cdn.simpleicons.org/zendesk/03363D', bg: 'rgba(20, 184, 166, 0.18)' },
  { match: /intercom/i, iconUrl: 'https://cdn.simpleicons.org/intercom/6AFDEF', bg: 'rgba(106, 253, 239, 0.16)' },

  // Office, Cloud, Security & System
  { match: /trackmycursor/i, iconUrl: '/images/trackmycursor-icon.png', bg: 'rgba(16, 185, 129, 0.16)' },
  { match: /explorer|finder|nautilus|dolphin|thunar/i, iconUrl: 'https://cdn.simpleicons.org/files/3B82F6', bg: 'rgba(59, 130, 246, 0.16)' },
  { match: /excel/i, iconUrl: 'https://www.google.com/s2/favicons?domain=excel.cloud.microsoft&sz=64', bg: 'rgba(33, 115, 70, 0.2)' },
  { match: /word|winword/i, iconUrl: 'https://www.google.com/s2/favicons?domain=word.cloud.microsoft&sz=64', bg: 'rgba(43, 87, 154, 0.2)' },
  { match: /powerpoint|powerpnt/i, iconUrl: 'https://www.google.com/s2/favicons?domain=powerpoint.cloud.microsoft&sz=64', bg: 'rgba(210, 71, 38, 0.2)' },
  { match: /outlook/i, iconUrl: 'https://www.google.com/s2/favicons?domain=outlook.live.com&sz=64', bg: 'rgba(0, 120, 212, 0.2)' },
  { match: /libreoffice/i, iconUrl: 'https://cdn.simpleicons.org/libreoffice/18A303', bg: 'rgba(24, 163, 3, 0.16)' },
  { match: /dropbox/i, iconUrl: 'https://cdn.simpleicons.org/dropbox/0061FF', bg: 'rgba(0, 97, 255, 0.16)' },
  { match: /google\s*drive/i, iconUrl: 'https://cdn.simpleicons.org/googledrive/4285F4', bg: 'rgba(66, 133, 244, 0.16)' },
  { match: /1password/i, iconUrl: 'https://cdn.simpleicons.org/1password/0094F5', bg: 'rgba(0, 148, 245, 0.16)' },
  { match: /bitwarden/i, iconUrl: 'https://cdn.simpleicons.org/bitwarden/175DDC', bg: 'rgba(23, 93, 220, 0.18)' },
  { match: /spotify/i, iconUrl: 'https://cdn.simpleicons.org/spotify/1DB954', bg: 'rgba(29, 185, 84, 0.16)' },
  { match: /vlc/i, iconUrl: 'https://cdn.simpleicons.org/vlcmediaplayer/FF8800', bg: 'rgba(255, 136, 0, 0.16)' },
  { match: /youtube/i, iconUrl: 'https://cdn.simpleicons.org/youtube/FF0000', bg: 'rgba(255, 0, 0, 0.16)' },
  { match: /steam/i, iconUrl: 'https://cdn.simpleicons.org/steam/FFFFFF', bg: 'rgba(255, 255, 255, 0.12)' },
];

/**
 * Resolves a real brand icon URL for any desktop application.
 * 1) Checks 110+ curated aliases & regex rules first (instant, accurate colors).
 * 2) Dynamically falls back to Simple Icons (3,300+ brand logos) using the
 *    normalized app slug so virtually any known software displays its real logo.
 * 3) If Simple Icons returns 404 (custom/internal app), AppBrandIcon cleanly
 *    falls back to the 2-letter monogram via onError.
 */
export function resolveAppBrand(appName: string): BrandMatch | null {
  const clean = (appName || '').trim();
  if (!clean) return null;

  for (const entry of APP_BRANDS) {
    if (entry.match.test(clean)) return entry;
  }

  // Strip common executable suffixes and punctuation to build a Simple Icons slug
  const slug = clean
    .replace(/\.exe$/i, '')
    .replace(/\b(desktop|app|client|browser|ide|editor|studio|viewer)\b/gi, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

  if (slug.length >= 2 && slug.length <= 30) {
    return {
      match: /.*/,
      iconUrl: `https://cdn.simpleicons.org/${slug}`,
      bg: 'rgba(255, 255, 255, 0.08)',
    };
  }

  return null;
}

// Official product domains -> real full-color app icons (same icons the OS/app stores show)
const APP_DOMAINS: Array<[RegExp, string]> = [
  [/brave/i, 'brave.com'],
  [/chrome|chromium/i, 'google.com/chrome'],
  [/\bedge\b|msedge/i, 'microsoft.com/edge'],
  [/firefox/i, 'mozilla.org'],
  [/opera/i, 'opera.com'],
  [/vivaldi/i, 'vivaldi.com'],
  [/safari/i, 'apple.com/safari'],
  [/antigravity/i, 'antigravity.google'],
  [/chatgpt|openai/i, 'chatgpt.com'],
  [/claude/i, 'claude.ai'],
  [/gemini/i, 'gemini.google.com'],
  [/perplexity/i, 'perplexity.ai'],
  [/vs\s*code|visual studio code|^code$/i, 'code.visualstudio.com'],
  [/cursor/i, 'cursor.com'],
  [/windsurf/i, 'windsurf.com'],
  [/slack/i, 'slack.com'],
  [/discord/i, 'discord.com'],
  [/telegram/i, 'telegram.org'],
  [/whatsapp/i, 'whatsapp.com'],
  [/teams/i, 'teams.microsoft.com'],
  [/zoom/i, 'zoom.us'],
  [/skype/i, 'skype.com'],
  [/figma/i, 'figma.com'],
  [/canva/i, 'canva.com'],
  [/notion/i, 'notion.so'],
  [/obsidian/i, 'obsidian.md'],
  [/jira/i, 'atlassian.com'],
  [/trello/i, 'trello.com'],
  [/asana/i, 'asana.com'],
  [/clickup/i, 'clickup.com'],
  [/postman/i, 'postman.com'],
  [/github/i, 'github.com'],
  [/gitlab/i, 'gitlab.com'],
  [/docker/i, 'docker.com'],
  [/spotify/i, 'spotify.com'],
  [/youtube/i, 'youtube.com'],
  [/excel/i, 'office.com'],
  [/word|winword/i, 'office.com'],
  [/powerpoint|powerpnt/i, 'office.com'],
  [/outlook/i, 'outlook.com'],
  [/explorer/i, 'microsoft.com'],
  [/photoshop|illustrator|premiere|after\s*effects|adobe|acrobat/i, 'adobe.com'],
  [/anydesk/i, 'anydesk.com'],
  [/teamviewer/i, 'teamviewer.com'],
  [/trackmycursor/i, 'trackmycursor.com'],
  [/android\s*studio/i, 'developer.android.com'],
  [/intellij|webstorm|pycharm|phpstorm|jetbrains/i, 'jetbrains.com'],
];

function iconSources(appName: string): string[] {
  const clean = (appName || '').trim();
  const out: string[] = [];
  if (clean) out.push(`/api/tracker/app-icon?name=${encodeURIComponent(clean)}`);
  const dom = APP_DOMAINS.find(([re]) => re.test(clean))?.[1];
  if (dom) {
    out.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(dom.split('/')[0])}&sz=128`);
  }
  const brand = resolveAppBrand(clean);
  if (brand) out.push(brand.iconUrl);
  return out;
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
  const sources = iconSources(appName);
  const [srcIdx, setSrcIdx] = useState(0);
  const [nativeSrc, setNativeSrc] = useState<string | null>(null);
  const brand = resolveAppBrand(appName);

  useEffect(() => {
    let active = true;
    setNativeSrc(null);
    setSrcIdx(0);
    getNativeAppIcon(appName).then((src) => {
      if (active && src) setNativeSrc(src);
    });
    return () => {
      active = false;
    };
  }, [appName]);

  const currentSrc = nativeSrc || sources[srcIdx];
  const isRealIcon = Boolean(nativeSrc) || srcIdx <= 1;

  const showImage = Boolean(currentSrc);
  const iconDim = Math.round(size * 0.56);

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        background: showImage ? (isRealIcon ? 'rgba(255,255,255,0.06)' : brand?.bg || 'rgba(255,255,255,0.06)') : fallbackBg,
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
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={currentSrc}
          alt={appName}
          width={iconDim}
          height={iconDim}
          referrerPolicy="no-referrer"
          onError={() => {
            if (nativeSrc) setNativeSrc(null);
            else setSrcIdx((i) => i + 1);
          }}
          onLoad={(e) => {
            if (nativeSrc) return;
            // Google returns a 16px generic globe when unknown: skip it
            const img = e.currentTarget;
            if (img.naturalWidth > 0 && img.naturalWidth <= 16 && srcIdx < sources.length - 1) setSrcIdx((i) => i + 1);
          }}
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
