import React, { useState } from 'react';

const CONDITIONS = [
  "Parkinson's disease","Lung Cancer","Diabetes Type 2",
  "Alzheimer's disease","Heart Disease","Breast Cancer","Multiple Sclerosis","Arthritis"
];

export default function PatientPanel({ context, onChange, onStart, sessionStarted, onClose }) {
  const [errors, setErrors] = useState({});
  const [focused, setFocused] = useState('');

  const set = (k, v) => { onChange(p => ({ ...p, [k]: v })); if (errors[k]) setErrors(p => ({ ...p, [k]: '' })); };

  const handleSubmit = () => {
    if (!context.disease?.trim()) { setErrors({ disease: 'Please enter a condition' }); return; }
    onStart(context);
  };

  return (
    <div style={{
      position: 'fixed',
      top: 64, left: 0, right: 0, bottom: 0,
      zIndex: 50,
      overflowY: 'auto',
      background: 'rgba(2,11,8,0.92)',
      backdropFilter: 'blur(12px)',
      animation: 'fadeIn 0.3s ease',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      padding: '40px 16px 40px',
    }}>
      {/* Decorative orbs */}
      <div style={{
        position: 'fixed', width: 400, height: 400, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(0,200,150,0.06) 0%, transparent 70%)',
        top: '10%', left: '5%', pointerEvents: 'none',
        animation: 'orbFloat 6s ease infinite'
      }} />
      <div style={{
        position: 'fixed', width: 300, height: 300, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(240,192,64,0.04) 0%, transparent 70%)',
        bottom: '15%', right: '8%', pointerEvents: 'none',
        animation: 'orbFloat 8s ease infinite 2s'
      }} />

      {/* Card */}
      <div className="scale-in" style={{
        width: '100%',
        maxWidth: 560,
        background: 'linear-gradient(145deg, #0a1f1a 0%, #071a15 100%)',
        border: '1px solid rgba(0,200,150,0.2)',
        borderRadius: '20px',
        padding: '36px',
        boxShadow: '0 40px 100px rgba(0,0,0,0.7), inset 0 1px 0 rgba(0,200,150,0.1)',
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
      }}>
        {/* Top scan bar */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '2px',
          background: 'linear-gradient(90deg, transparent, var(--emerald), var(--gold), var(--emerald), transparent)',
          backgroundSize: '200% 100%', animation: 'borderScan 3s ease infinite'
        }} />

        {/* Corner glow */}
        <div style={{
          position: 'absolute', top: 10, right: 10,
          width: 80, height: 80, opacity: 0.12, pointerEvents: 'none',
          background: 'radial-gradient(circle, var(--gold) 0%, transparent 70%)'
        }} />

        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <h2 style={{
                fontFamily: 'var(--font-display)', fontSize: '1.6rem', fontWeight: 900,
                background: 'linear-gradient(135deg, #e8f5f0 0%, #00c896 60%, #f0c040 100%)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                marginBottom: '6px'
              }}>Your Health Context</h2>
              <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Personalize your research session for precise, relevant insights
              </p>
            </div>
            {sessionStarted && (
              <button onClick={onClose} style={{
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                color: 'var(--text-muted)', width: 32, height: 32, borderRadius: '8px',
                cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center',
                justifyContent: 'center', transition: 'all 0.2s', flexShrink: 0, marginLeft: '12px'
              }}
              onMouseEnter={e => { e.currentTarget.style.background='rgba(255,100,100,0.1)'; e.currentTarget.style.color='#ff6b8a'; }}
              onMouseLeave={e => { e.currentTarget.style.background='rgba(255,255,255,0.05)'; e.currentTarget.style.color='var(--text-muted)'; }}>✕</button>
            )}
          </div>
          <div style={{ height: '1px', background: 'linear-gradient(90deg, rgba(0,200,150,0.3), transparent)', marginTop: '16px' }} />
        </div>

        {/* Name */}
        <Field label="Your Name" hint="optional" focused={focused === 'name'}
          input={<input value={context.name||''} onChange={e=>set('name',e.target.value)}
            placeholder="e.g. John Smith" onFocus={()=>setFocused('name')} onBlur={()=>setFocused('')}
            style={inputStyle(focused==='name')} />} />

        {/* Disease */}
        <Field label="Condition / Disease" hint="required" error={errors.disease} focused={focused==='disease'}
          input={<input value={context.disease||''} onChange={e=>set('disease',e.target.value)}
            placeholder="e.g. Parkinson's disease"
            onFocus={()=>setFocused('disease')} onBlur={()=>setFocused('')}
            style={inputStyle(focused==='disease', !!errors.disease)} />} />

        {/* Quick chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '20px' }}>
          {CONDITIONS.map(c => (
            <button key={c} onClick={()=>set('disease',c)} style={{
              background: context.disease===c ? 'rgba(0,200,150,0.18)' : 'rgba(0,200,150,0.04)',
              border: `1px solid ${context.disease===c ? 'var(--emerald)' : 'rgba(0,200,150,0.15)'}`,
              color: context.disease===c ? 'var(--emerald)' : 'var(--text-muted)',
              padding: '5px 12px', borderRadius: '20px', cursor: 'pointer',
              fontSize: '0.73rem', fontFamily: 'var(--font-body)', fontWeight: 500,
              transition: 'all 0.2s'
            }}
            onMouseEnter={e=>{ if(context.disease!==c){ e.target.style.borderColor='rgba(0,200,150,0.35)'; e.target.style.color='var(--text-body)'; }}}
            onMouseLeave={e=>{ if(context.disease!==c){ e.target.style.borderColor='rgba(0,200,150,0.15)'; e.target.style.color='var(--text-muted)'; }}}>
              {c}
            </button>
          ))}
        </div>

        {/* Two cols */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '28px' }}>
          <Field label="Specific Focus" hint="optional" focused={focused==='aq'} compact
            input={<input value={context.additionalQuery||''} onChange={e=>set('additionalQuery',e.target.value)}
              placeholder="e.g. Deep Brain Stimulation"
              onFocus={()=>setFocused('aq')} onBlur={()=>setFocused('')}
              style={inputStyle(focused==='aq')} />} />
          <Field label="Location" hint="for trials" focused={focused==='loc'} compact
            input={<input value={context.location||''} onChange={e=>set('location',e.target.value)}
              placeholder="e.g. Toronto, Canada"
              onFocus={()=>setFocused('loc')} onBlur={()=>setFocused('')}
              style={inputStyle(focused==='loc')} />} />
        </div>

        {/* Submit */}
        <button onClick={handleSubmit} style={{
          width: '100%', padding: '15px',
          background: 'linear-gradient(135deg, #00c896 0%, #00a07a 50%, #007a5c 100%)',
          border: 'none', borderRadius: '12px', cursor: 'pointer',
          fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem',
          color: '#fff', letterSpacing: '0.02em',
          boxShadow: '0 8px 32px rgba(0,200,150,0.3)',
          transition: 'all 0.3s'
        }}
        onMouseEnter={e=>{ e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 12px 40px rgba(0,200,150,0.45)'; }}
        onMouseLeave={e=>{ e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='0 8px 32px rgba(0,200,150,0.3)'; }}>
          {sessionStarted ? '✓ Update Context' : 'Begin Research Session →'}
        </button>

        <p style={{ textAlign:'center', fontSize:'0.68rem', color:'var(--text-muted)', marginTop:'14px' }}>
          ⚕ Research purposes only — not a substitute for professional medical advice
        </p>
      </div>
    </div>
  );
}

function Field({ label, hint, error, focused, input, compact }) {
  return (
    <div style={{ marginBottom: compact ? 0 : '16px' }}>
      <div style={{ display:'flex', alignItems:'center', gap:'6px', marginBottom:'7px' }}>
        <label style={{ fontSize:'0.78rem', fontWeight:600, color: focused ? 'var(--emerald)' : 'var(--text-body)', transition:'color 0.2s' }}>{label}</label>
        {hint && <span style={{ fontSize:'0.65rem', color:'var(--text-muted)', background:'rgba(255,255,255,0.05)', padding:'1px 6px', borderRadius:'4px' }}>{hint}</span>}
      </div>
      {input}
      {error && <p style={{ color:'#ff6b8a', fontSize:'0.72rem', marginTop:'4px' }}>{error}</p>}
    </div>
  );
}

const inputStyle = (focused, error) => ({
  width:'100%', padding:'10px 14px',
  background: focused ? 'rgba(0,200,150,0.07)' : 'rgba(0,200,150,0.03)',
  border: `1px solid ${error ? '#ff6b8a' : focused ? 'var(--emerald)' : 'rgba(0,200,150,0.15)'}`,
  borderRadius:'9px', color:'var(--text-bright)',
  fontSize:'0.875rem', fontFamily:'var(--font-body)',
  outline:'none', transition:'all 0.25s', boxSizing:'border-box',
  boxShadow: focused ? '0 0 0 3px rgba(0,200,150,0.1)' : 'none'
});
