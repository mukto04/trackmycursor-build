import React from 'react';
import Link from 'next/link';
import styles from '../auth.module.css';
import { SignupForm } from './SignupForm';

export default function SignupPage() {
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
          <h1 className={styles.title}>Create Company Account</h1>
          <p className={styles.subtitle}>
            Explore all features and set up your workspace for free. Subscribe whenever you are ready to invite team members.
          </p>
        </div>
        
        <SignupForm />
        <div className={styles.footer} style={{ marginTop: '1.25rem', textAlign: 'center', fontSize: '0.875rem', color: '#64748b' }}>
          Already have an account?{' '}
          <Link href="/login" className={styles.link} style={{ color: '#10b981', fontWeight: 600, textDecoration: 'none' }}>
            Log in
          </Link>
        </div>
        <div style={{ textAlign: 'center', marginTop: '0.65rem' }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: '#64748b',
              fontWeight: 600,
              fontSize: '0.875rem',
              textDecoration: 'none',
              transition: 'color 0.15s ease',
            }}
          >
            ← Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
