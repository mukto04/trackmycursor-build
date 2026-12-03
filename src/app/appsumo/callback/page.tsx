import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'AppSumo License Activation',
  robots: { index: false, follow: false },
};

interface Props {
  searchParams: Promise<{ code?: string; error?: string }>;
}

export default async function AppSumoCallbackPage({ searchParams }: Props) {
  const params = await searchParams;
  const oauthCode = params?.code?.trim();

  if (oauthCode) {
    const settings = await prisma.setting.findMany({
      where: { key: { in: ['appsumo_client_id', 'appsumo_client_secret'] } },
    });
    const map = new Map(settings.map((s) => [s.key, s.value]));
    const clientId = (map.get('appsumo_client_id') || process.env.APPSUMO_CLIENT_ID || '').trim();
    const clientSecret = (map.get('appsumo_client_secret') || process.env.APPSUMO_CLIENT_SECRET || '').trim();

    if (clientId && clientSecret) {
      const redirectUri = 'https://trackmycursor.com/appsumo/callback';

      try {
        let tokenRes = await fetch('https://appsumo.com/openid/token/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            code: oauthCode,
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        });

        if (!tokenRes.ok) {
          tokenRes = await fetch('https://appsumo.com/openid/token/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: clientId,
              client_secret: clientSecret,
              code: oauthCode,
              redirect_uri: redirectUri,
              grant_type: 'authorization_code',
            }),
          });
        }

        if (tokenRes.ok) {
          const tokenData = (await tokenRes.json()) as { access_token?: string };
          if (tokenData.access_token) {
            const licRes = await fetch(
              `https://appsumo.com/openid/license_key/?access_token=${encodeURIComponent(tokenData.access_token)}`,
              { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
            );
            if (licRes.ok) {
              const licData = (await licRes.json()) as { license_key?: string; status?: string };
              const licenseKey = licData.license_key?.trim().toUpperCase();
              if (licenseKey) {
                const existing = await prisma.redemptionCode.findUnique({
                  where: { code: licenseKey },
                  select: { id: true },
                });
                if (!existing) {
                  await prisma.redemptionCode.create({
                    data: {
                      code: licenseKey,
                      tier: 1,
                      planName: 'AppSumo Tier 1 (Lifetime - 10 Seats)',
                      priceUsd: 69,
                      seatCount: 10,
                      durationDays: 36500,
                      source: 'AppSumo',
                      isRedeemed: false,
                    },
                  });
                }
                redirect(`/redeem?partner=appsumo&code=${encodeURIComponent(licenseKey)}`);
              }
            }
          }
        }
      } catch (err: any) {
        if (err?.digest?.startsWith('NEXT_REDIRECT')) throw err;
        console.error('AppSumo OAuth token exchange failed:', err);
      }
    }

    // Fallback: take buyer straight to AppSumo redeem form
    redirect('/redeem?partner=appsumo');
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#06100c',
        color: '#ecfdf5',
        padding: '24px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      <div
        style={{
          maxWidth: '480px',
          width: '100%',
          background: '#0b1812',
          border: '1px solid #10b98144',
          borderRadius: '16px',
          padding: '32px',
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '12px' }}>
          TrackMyCursor — AppSumo Activation Ready
        </h1>
        <p style={{ fontSize: '14px', color: '#a7f3d0', marginBottom: '24px', lineHeight: 1.6 }}>
          Your AppSumo OAuth redirect endpoint is active. Click below to activate your TrackMyCursor workspace with your AppSumo license key.
        </p>
        <Link
          href="/redeem?partner=appsumo"
          style={{
            display: 'inline-block',
            background: '#10b981',
            color: '#06100c',
            fontWeight: 700,
            padding: '12px 24px',
            borderRadius: '10px',
            textDecoration: 'none',
          }}
        >
          Activate AppSumo License
        </Link>
      </div>
    </main>
  );
}
