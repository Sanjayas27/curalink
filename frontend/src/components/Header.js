import React, { useState, useEffect } from 'react';

export default function Header({ patientContext, sessionStarted, onNewSession, onEditContext }) {
  const [time, setTime] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);

  return (
    <header style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 28px', height: '64px',
      background: 'linear-gradient(90deg, rgba(10,31,26,0.98) 0%, rgba(7,26,21,0.98) 100%)',
      borderBottom: '1px solid rgba(0,200,150,0.15)',
      backdropFilter: 'blur(20px)',
      position: 'relative', zIndex: 100,
      flexShrink: 0
    }}>
      {/* Scan line */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: '1px',
        background: 'linear-gradient(90deg, transparent, var(--emerald), var(--gold), var(--emerald), transparent)',
        backgroundSize: '200% 100%',
        animation: 'borderScan 4s ease infinite'
      }} />

      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{
          width: 40, height: 40, borderRadius: '10px',
          background: 'linear-gradient(135deg, #00c896 0%, #00a07a 50%, #f0c040 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '20px', boxShadow: '0 0 20px rgba(0,200,150,0.4)',
          animation: 'glowPulse 3s ease infinite'
        }}>⚕</div>
        <div>
          <div style={{
            fontFamily: 'var(--font-display)', fontWeight: 900, fontSize: '1.3rem',
            background: 'linear-gradient(90deg, #00c896, #f0c040)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            letterSpacing: '-0.02em'
          }}>CuraLink</div>
          <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', letterSpacing: '0.15em', marginTop: '-2px' }}>
            AI MEDICAL RESEARCH
          </div>
        </div>
      </div>

      {/* Center badge */}
      {sessionStarted && patientContext?.disease && (
        <div onClick={onEditContext} style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          background: 'rgba(0,200,150,0.07)',
          border: '1px solid rgba(0,200,150,0.2)',
          borderRadius: '30px', padding: '6px 16px',
          cursor: 'pointer', transition: 'all 0.3s',
          animation: 'fadeIn 0.5s ease'
        }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,200,150,0.13)'; e.currentTarget.style.borderColor = 'rgba(0,200,150,0.4)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(0,200,150,0.07)'; e.currentTarget.style.borderColor = 'rgba(0,200,150,0.2)'; }}>
          <div style={{ position: 'relative', width: 8, height: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00c896' }} />
            <div style={{
              position: 'absolute', inset: -3,
              border: '2px solid rgba(0,200,150,0.4)', borderRadius: '50%',
              animation: 'pulse 2s ease infinite'
            }} />
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-body)' }}>
            {patientContext.name && <span style={{ color: 'var(--emerald)', fontWeight: 600 }}>{patientContext.name} · </span>}
            {patientContext.disease}
          </span>
          <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>✎</span>
        </div>
      )}

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--emerald)', fontWeight: 500, letterSpacing: '0.05em' }}>
            {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div style={{ fontSize: '0.6rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
            {time.toLocaleDateString([], { month: 'short', day: 'numeric' })}
          </div>
        </div>
        {sessionStarted && (
          <button onClick={onNewSession} style={{
            background: 'transparent',
            border: '1px solid rgba(0,200,150,0.25)',
            color: 'var(--text-body)', padding: '7px 16px', borderRadius: '8px',
            cursor: 'pointer', fontSize: '0.78rem', fontFamily: 'var(--font-body)',
            fontWeight: 500, letterSpacing: '0.03em',
            transition: 'all 0.25s'
          }}
          onMouseEnter={e => { e.target.style.borderColor = 'var(--emerald)'; e.target.style.color = 'var(--emerald)'; e.target.style.background = 'var(--emerald-glow)'; }}
          onMouseLeave={e => { e.target.style.borderColor = 'rgba(0,200,150,0.25)'; e.target.style.color = 'var(--text-body)'; e.target.style.background = 'transparent'; }}>
            + New Session
          </button>
        )}
      </div>
    </header>
  );
}
