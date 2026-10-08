import styles from './company-dashboard-hero.module.css';

export function CompanyDashboardHero() {
  return (
    <div className={styles.frame} aria-label="Company management console live preview">
      <div className={styles.top}>
        <div className={styles.windowControls}>
          <span className={styles.dotRed} />
          <span className={styles.dotYellow} />
          <span className={styles.dotGreen} />
        </div>
        <b>SigmaTracker</b>
        <span className={styles.topTitle}>/ Workspace Console</span>
        <span className={styles.liveBadge}>
          <i className={styles.pulseDot} /> Live Sync (18 Online)
        </span>
      </div>

      <div className={styles.body}>
        <aside className={styles.aside}>
          <div className={styles.asideBrand}>
            <span>ST</span>
            <b>Sigma HQ</b>
          </div>
          <div className={`${styles.navItem} ${styles.navSelected}`}>Dashboard</div>
          <div className={styles.navItem}>Timesheets</div>
          <div className={styles.navItem}>Screenshots</div>
          <div className={styles.navItem}>App Usage</div>
          <div className={styles.navItem}>Employees</div>
          <div className={styles.navItem}>Settings</div>
        </aside>

        <main className={styles.mainContent}>
          <div className={styles.headingRow}>
            <div>
              <small>REAL-TIME TEAM VISIBILITY</small>
              <h3>Good morning, Engineering Team</h3>
            </div>
            <button type="button">
              📥 Export Timesheet
            </button>
          </div>

          <div className={styles.metricsGrid}>
            <article className={styles.metricCard}>
              <span className={styles.metricLabel}>ACTIVE NOW</span>
              <strong className={styles.metricValue}>18</strong>
              <span className={styles.metricNote}>● 91% attendance</span>
            </article>
            <article className={styles.metricCard}>
              <span className={styles.metricLabel}>TIME LOGGED</span>
              <strong className={styles.metricValue}>126h 42m</strong>
              <span className={styles.metricNote}>+14% vs yesterday</span>
            </article>
            <article className={styles.metricCard}>
              <span className={styles.metricLabel}>AVG. FOCUS</span>
              <strong className={styles.metricValue}>94%</strong>
              <span className={styles.metricNote}>Productive zone</span>
            </article>
            <article className={styles.metricCard}>
              <span className={styles.metricLabel}>AUTO-PAUSE</span>
              <strong className={styles.metricValue}>6m</strong>
              <span className={styles.metricNote}>Zero wasted hours</span>
            </article>
          </div>

          <div className={styles.middleSection}>
            <section className={styles.activityCard}>
              <div className={styles.cardHeader}>
                <b>Team Activity Timeline</b>
                <span>Today (Hourly)</span>
              </div>
              <div className={styles.chartBars}>
                {[45, 62, 58, 82, 74, 94, 88, 92, 70, 78].map((height, i) => (
                  <i key={i} style={{ height: `${height}%` }} title={`Hour ${i + 9}:00 - ${height}% active`} />
                ))}
              </div>
              <div className={styles.chartLabels}>
                <span>09:00</span>
                <span>12:00</span>
                <span>15:00</span>
                <span>18:00</span>
              </div>
            </section>

            <section className={styles.shotsCard}>
              <div className={styles.cardHeader}>
                <b>Recent Captures</b>
                <span>🔒 Privacy Blur</span>
              </div>
              <div className={styles.shotsGrid}>
                <div className={`${styles.shotThumb} ${styles.shot1}`}>
                  <span>VS Code</span>
                </div>
                <div className={`${styles.shotThumb} ${styles.shot2}`}>
                  <span>Figma UI</span>
                </div>
                <div className={`${styles.shotThumb} ${styles.shot3}`}>
                  <span>Terminal</span>
                </div>
                <div className={`${styles.shotThumb} ${styles.shot4}`}>
                  <span>Postman</span>
                </div>
              </div>
            </section>
          </div>

          <section className={styles.teamCard}>
            <div className={styles.cardHeader}>
              <b>Live Employee Stream</b>
              <span>View All 22</span>
            </div>
            <div className={styles.teamRows}>
              <div className={styles.teamRow}>
                <div className={styles.teamAvatar}>AM</div>
                <div className={styles.teamInfo}>
                  <span className={styles.teamName}>Alex Morgan</span>
                  <span className={styles.teamRole}>Senior Backend Dev • Working on API auth</span>
                </div>
                <span className={styles.teamHours}>6h 18m</span>
                <span className={styles.teamScore}>94% focus</span>
              </div>
              <div className={styles.teamRow}>
                <div className={styles.teamAvatar} style={{ background: '#fdf2f8', color: '#db2777' }}>RW</div>
                <div className={styles.teamInfo}>
                  <span className={styles.teamName}>Riley Wong</span>
                  <span className={styles.teamRole}>Product Designer • Mobile design system</span>
                </div>
                <span className={styles.teamHours}>5h 42m</span>
                <span className={styles.teamScore}>89% focus</span>
              </div>
              <div className={styles.teamRow}>
                <div className={styles.teamAvatar} style={{ background: '#f0fdf4', color: '#16a34a' }}>JS</div>
                <div className={styles.teamInfo}>
                  <span className={styles.teamName}>Jordan Smith</span>
                  <span className={styles.teamRole}>Fullstack Engineer • Timesheet exports</span>
                </div>
                <span className={styles.teamHours}>4h 56m</span>
                <span className={styles.teamScore}>92% focus</span>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
