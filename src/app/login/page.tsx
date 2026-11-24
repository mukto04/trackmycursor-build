import React, { Suspense } from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { LoginForm } from './LoginForm';
import styles from '../auth.module.css';

export default async function LoginPage() {
  let title = 'Welcome back';
  let subtitle = "Log in to manage your team's time.";

  try {
    const settings = await prisma.setting.findMany({
      where: { key: { in: ['login_title', 'login_subtitle'] } },
    });
    for (const s of settings) {
      if (s.key === 'login_title' && s.value.trim()) title = s.value.trim();
      if (s.key === 'login_subtitle' && s.value.trim()) subtitle = s.value.trim();
    }
  } catch {}

  return (
    <div className={styles.container}>
      <div className={styles.authCard}>
        <div className={styles.header}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <img
              src="/images/trackmycursor-logo.png"
              alt="TrackMyCursor Logo"
              style={{ height: '34px', maxWidth: '230px', width: 'auto', objectFit: 'contain', userSelect: 'none', pointerEvents: 'none' }}
            />
          </div>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        
        <Suspense fallback={<div>Loading form...</div>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
