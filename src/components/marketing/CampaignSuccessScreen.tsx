import React from 'react';

interface Props {
  title?: string;
  mode?: 'created' | 'updated';
}

const CampaignSuccessScreen: React.FC<Props> = ({ title, mode = 'created' }) => (
  <>
    <style>{`
      @keyframes css-ring  { 0%{transform:scale(0.6);opacity:0} 60%{transform:scale(1.12)} 100%{transform:scale(1);opacity:1} }
      @keyframes css-check { 0%{stroke-dashoffset:60} 100%{stroke-dashoffset:0} }
      @keyframes css-bar   { 0%{width:0%} 100%{width:100%} }
      @keyframes css-fade  { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
      @keyframes css-pulse { 0%,100%{opacity:0.4;transform:scale(1)} 50%{opacity:0.15;transform:scale(1.35)} }

      .css-ring  { animation: css-ring  0.45s cubic-bezier(0.34,1.56,0.64,1) forwards; }
      .css-check { stroke-dasharray:60; stroke-dashoffset:60; animation: css-check 0.4s 0.4s ease forwards; }
      .css-bar   { animation: css-bar   2s linear forwards; }
      .css-text  { animation: css-fade  0.4s 0.5s ease both; }
      .css-blob  { animation: css-pulse 3s ease-in-out infinite; }
    `}</style>

    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'linear-gradient(135deg, #0f5c28 0%, #1a8a3c 55%, #22c55e 100%)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
    }}>
      {/* Decorative blobs */}
      <div className="css-blob" style={{ position: 'absolute', top: '-10%', right: '-10%', width: 340, height: 340, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
      <div className="css-blob" style={{ position: 'absolute', bottom: '-8%', left: '-8%', width: 280, height: 280, borderRadius: '50%', background: 'rgba(255,255,255,0.06)', animationDelay: '1.2s' }} />

      {/* Checkmark circle */}
      <div className="css-ring" style={{
        width: 100, height: 100, borderRadius: '50%',
        background: 'rgba(255,255,255,0.18)',
        border: '3px solid rgba(255,255,255,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        marginBottom: 32, backdropFilter: 'blur(6px)',
      }}>
        <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
          <polyline
            className="css-check"
            points="12,26 22,36 40,17"
            stroke="#ffffff"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      </div>

      {/* Text */}
      <div className="css-text" style={{ textAlign: 'center', padding: '0 28px', maxWidth: 360 }}>
        <div style={{ fontSize: 28, fontWeight: 800, color: '#fff', letterSpacing: '-0.03em', lineHeight: 1.15, marginBottom: 8 }}>
          {mode === 'created' ? 'Campaign Launched! 🚀' : 'Campaign Updated! ✅'}
        </div>
        {title && (
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', fontWeight: 500, marginBottom: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </div>
        )}
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', marginTop: 4 }}>
          Taking you to your campaigns…
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ marginTop: 40, width: 200, height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
        <div className="css-bar" style={{ height: '100%', background: '#fff', borderRadius: 3 }} />
      </div>
    </div>
  </>
);

export default CampaignSuccessScreen;
