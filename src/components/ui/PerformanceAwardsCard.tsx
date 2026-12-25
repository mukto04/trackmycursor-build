'use client';

import React, { useState } from 'react';
import { Award, Crown, Download, Medal, Share2, Trophy } from 'lucide-react';
import type { AwardWinner, CompanyAwardsData } from '@/lib/awards';
import { EmployeeAvatar } from '@/components/ui/EmployeeAvatar';

function loadImageSafe(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function downloadAwardPng(winner: AwardWinner, companyName: string, companyLogoUrl: string | null) {
  const [brandImg, companyImg, avatarImg] = await Promise.all([
    loadImageSafe('/images/trackmycursor-logo-white.png'),
    loadImageSafe(companyLogoUrl),
    loadImageSafe(winner.avatarUrl),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Dark executive gradient background
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, '#07130f');
  bg.addColorStop(0.55, '#0c1f18');
  bg.addColorStop(1, '#09111a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle decorative glow behind employee portrait
  const glow = ctx.createRadialGradient(935, 315, 30, 935, 315, 290);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1200, 630);

  // Outer executive border
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 1152, 582);

  // Top-left TrackMyCursor ORIGINAL Brand Logo
  if (brandImg) {
    const maxH = 42;
    const scale = Math.min(maxH / brandImg.height, 260 / brandImg.width);
    const w = brandImg.width * scale;
    const h = brandImg.height * scale;
    ctx.drawImage(brandImg, 64, 54 + (maxH - h) / 2, w, h);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('TrackMyCursor', 64, 86);
  }

  // Top-right Company REAL Logo + Name
  if (companyImg) {
    const maxH = 44;
    const scale = Math.min(maxH / companyImg.height, 160 / companyImg.width);
    const w = companyImg.width * scale;
    const h = companyImg.height * scale;
    ctx.drawImage(companyImg, 1136 - w, 54 + (maxH - h) / 2, w, h);
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(companyName.toUpperCase(), 1136, 86);
    ctx.textAlign = 'left';
  }

  // Right-side Employee Profile Portrait Ring (Real Avatar or Initials)
  const cx = 935;
  const cy = 318;
  const r = 132;
  const ringColor = winner.period === 'month' ? '#f59e0b' : winner.period === 'week' ? '#38bdf8' : '#10b981';

  // Outer glowing ring
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Clip circle for profile photo
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (avatarImg) {
    const scale = Math.max((r * 2) / avatarImg.width, (r * 2) / avatarImg.height);
    const dw = avatarImg.width * scale;
    const dh = avatarImg.height * scale;
    ctx.drawImage(avatarImg, cx - dw / 2, cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = '#142a21';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 84px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(winner.name.slice(0, 2).toUpperCase(), cx, cy + 4);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  // Award Pill (Left side)
  const pillText = winner.period === 'day'
    ? `★  ${winner.title.toUpperCase()}`
    : `★  ${winner.rankLabel.toUpperCase()} PLACE · ${winner.title.toUpperCase()}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.roundRect(64, 152, 460, 44, 22);
  ctx.fill();
  ctx.fillStyle = ringColor;
  ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
  ctx.fillText(pillText, 86, 181);

  // Winner Name
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(winner.name, 64, 272);

  // Period subtitle
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Recognized at ${companyName} · ${winner.periodLabel}`, 64, 318);

  // Stats Cards (Hours + Activity %)
  const drawStat = (x: number, label: string, val: string, color: string) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.roundRect(x, 372, 240, 118, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, x + 22, 408);

    ctx.fillStyle = color;
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.fillText(val, x + 22, 460);
  };

  drawStat(64, 'VERIFIED HOURS', winner.hoursFormatted, '#34d399');
  drawStat(324, 'ACTIVITY SCORE', `${winner.activityPercent}%`, '#38bdf8');

  // Footer Branding
  ctx.fillStyle = '#64748b';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('Verified by TrackMyCursor · Remote Time, Attendance & Payroll · trackmycursor.com', 64, 566);

  const link = document.createElement('a');
  link.download = `TrackMyCursor_${winner.title.replace(/\s+/g, '_')}_${winner.name.replace(/\s+/g, '_')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function PerformanceAwardsCard({
  awards,
  currentUserId,
}: {
  awards: CompanyAwardsData;
  currentUserId?: string;
}) {
  const [downloading, setDownloading] = useState<string | null>(null);

  const rankBadgeStyle = (rank: number) => {
    if (rank === 1) return 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-500 shadow-xs';
    if (rank === 2) return 'bg-gradient-to-r from-slate-200 to-slate-300 text-slate-800 border-slate-400';
    if (rank === 3) return 'bg-gradient-to-r from-orange-300 to-amber-400 text-orange-950 border-orange-400';
    return 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-600';
  };

  const rankIcon = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return '🏅';
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight m-0">
              Performance Awards &amp; Leaderboard
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Daily winner + live team ranking, Weekly Top 3 badges, and Monthly Top 5 badges with branded PNG cards.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
          <Share2 className="w-3.5 h-3.5" /> Social-Ready PNG
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* 1. EMPLOYEE OF THE DAY + FULL SERIAL RANKING */}
        <div className="rounded-xl border border-emerald-200/80 bg-slate-50/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700">
              <Award className="w-4 h-4 text-emerald-600" />
              Employee of the Day
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-slate-500 bg-white border border-slate-200/80 px-2 py-0.5 rounded-md">
              {awards.dayLabel}
            </span>
          </div>

          {awards.day ? (
            <>
              <div className="rounded-xl bg-white border border-emerald-200 p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border-amber-500 shadow-xs shrink-0">
                    🥇 1st
                  </span>
                  <EmployeeAvatar name={awards.day.name} email={awards.day.email} avatarUrl={awards.day.avatarUrl} size={30} />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {awards.day.name} {currentUserId === awards.day.userId ? '★' : ''}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700">
                      {awards.day.hoursFormatted} · {awards.day.activityPercent}%
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setDownloading('day-1');
                    await downloadAwardPng(awards.day!, awards.companyName, awards.companyLogoUrl);
                    setTimeout(() => setDownloading(null), 600);
                  }}
                  title="Download Award Card PNG"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer shrink-0"
                >
                  <Download className="w-3 h-3" /> {downloading === 'day-1' ? '...' : 'PNG'}
                </button>
              </div>

              {awards.dayRankings.length > 1 && (
                <div className="divide-y divide-slate-200/70 max-h-48 overflow-y-auto pr-1">
                  {awards.dayRankings.slice(1).map((emp) => (
                    <div key={emp.userId} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 text-[10px] font-extrabold text-slate-400 shrink-0">{emp.rankLabel}</span>
                        <EmployeeAvatar name={emp.name} email={emp.email} avatarUrl={emp.avatarUrl} size={22} />
                        <span className="font-semibold text-slate-700 truncate">{emp.name}</span>
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 shrink-0">
                        {emp.hoursFormatted} · {emp.activityPercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs text-slate-400 py-4 text-center">No tracked activity yet today.</div>
          )}
        </div>

        {/* 2. EMPLOYEE OF THE WEEK (TOP 3 BADGES) */}
        <div className="rounded-xl border border-sky-200/80 bg-slate-50/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-sky-50 text-sky-700">
              <Medal className="w-4 h-4 text-sky-600" />
              Employee of the Week
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-sky-700 bg-white border border-sky-200/80 px-2 py-0.5 rounded-md">
              {awards.weekLabel}
            </span>
          </div>

          {awards.weekTop3.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">No tracked activity yet this week.</div>
          ) : (
            <div className="space-y-2">
              {awards.weekTop3.map((w) => {
                const dlKey = `week-${w.rank}`;
                return (
                  <div key={w.userId} className="rounded-xl bg-white border border-slate-200/80 p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${rankBadgeStyle(w.rank)}`}>
                        {rankIcon(w.rank)} {w.rankLabel}
                      </span>
                      <EmployeeAvatar name={w.name} email={w.email} avatarUrl={w.avatarUrl} size={28} />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {w.name} {currentUserId === w.userId ? '★' : ''}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          {w.hoursFormatted} · {w.activityPercent}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setDownloading(dlKey);
                        await downloadAwardPng(w, awards.companyName, awards.companyLogoUrl);
                        setTimeout(() => setDownloading(null), 600);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3 text-sky-600" /> {downloading === dlKey ? '...' : 'PNG'}
                    </button>
                  </div>
                );
              })}
              {awards.weekRankings.length > 3 && (
                <div className="pt-2 mt-1 border-t border-slate-200/80 divide-y divide-slate-200/60 max-h-36 overflow-y-auto pr-1">
                  {awards.weekRankings.slice(3).map((emp) => (
                    <div key={emp.userId} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 text-[10px] font-extrabold text-slate-400 shrink-0">{emp.rankLabel}</span>
                        <EmployeeAvatar name={emp.name} email={emp.email} avatarUrl={emp.avatarUrl} size={22} />
                        <span className="font-semibold text-slate-700 truncate">{emp.name}</span>
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 shrink-0">
                        {emp.hoursFormatted} · {emp.activityPercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 3. EMPLOYEE OF THE MONTH (TOP 5 BADGES) */}
        <div className="rounded-xl border border-amber-200/80 bg-slate-50/50 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-50 text-amber-700">
              <Crown className="w-4 h-4 text-amber-600" />
              Employee of the Month
            </span>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-amber-700 bg-white border border-amber-200/80 px-2 py-0.5 rounded-md">
              {awards.monthLabel}
            </span>
          </div>

          {awards.monthTop5.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">No tracked activity yet this month.</div>
          ) : (
            <div className="space-y-2">
              {awards.monthTop5.map((w) => {
                const dlKey = `month-${w.rank}`;
                return (
                  <div key={w.userId} className="rounded-xl bg-white border border-slate-200/80 p-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${rankBadgeStyle(w.rank)}`}>
                        {rankIcon(w.rank)} {w.rankLabel}
                      </span>
                      <EmployeeAvatar name={w.name} email={w.email} avatarUrl={w.avatarUrl} size={28} />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900 truncate">
                          {w.name} {currentUserId === w.userId ? '★' : ''}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          {w.hoursFormatted} · {w.activityPercent}%
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        setDownloading(dlKey);
                        await downloadAwardPng(w, awards.companyName, awards.companyLogoUrl);
                        setTimeout(() => setDownloading(null), 600);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      <Download className="w-3 h-3 text-amber-600" /> {downloading === dlKey ? '...' : 'PNG'}
                    </button>
                  </div>
                );
              })}
              {awards.monthRankings.length > 5 && (
                <div className="pt-2 mt-1 border-t border-slate-200/80 divide-y divide-slate-200/60 max-h-36 overflow-y-auto pr-1">
                  {awards.monthRankings.slice(5).map((emp) => (
                    <div key={emp.userId} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 text-[10px] font-extrabold text-slate-400 shrink-0">{emp.rankLabel}</span>
                        <EmployeeAvatar name={emp.name} email={emp.email} avatarUrl={emp.avatarUrl} size={22} />
                        <span className="font-semibold text-slate-700 truncate">{emp.name}</span>
                      </div>
                      <span className="text-[11px] font-bold text-slate-500 shrink-0">
                        {emp.hoursFormatted} · {emp.activityPercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
