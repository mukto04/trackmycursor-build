export default function CompanyAdminLoading() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }}>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes tmcShimmer {
              0% { background-position: -200% 0; }
              100% { background-position: 200% 0; }
            }
            .tmc-skel {
              background: linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%);
              background-size: 200% 100%;
              animation: tmcShimmer 1.25s infinite ease-in-out;
              border-radius: 12px;
            }
          `,
        }}
      />
      <div className="tmc-skel" style={{ height: '72px', width: '100%' }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="tmc-skel" style={{ height: '124px' }} />
        <div className="tmc-skel" style={{ height: '124px' }} />
        <div className="tmc-skel" style={{ height: '124px' }} />
        <div className="tmc-skel" style={{ height: '124px' }} />
      </div>
      <div className="tmc-skel" style={{ height: '340px', width: '100%' }} />
    </div>
  );
}
