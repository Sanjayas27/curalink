import React, { useState } from 'react';

function PublicationCard({ source, index }) {
  const [expanded, setExpanded] = useState(false);
  const isPubMed = source.platform === 'PubMed';

  return (
    <div onClick={() => setExpanded(!expanded)} style={{
      background: 'linear-gradient(135deg, rgba(10,31,26,0.9) 0%, rgba(7,22,18,0.95) 100%)',
      border: `1px solid ${expanded ? 'rgba(0,200,150,0.4)' : 'rgba(0,200,150,0.12)'}`,
      borderRadius: '12px', padding: '14px',
      cursor: 'pointer', transition: 'all 0.3s',
      position: 'relative', overflow: 'hidden'
    }}
    onMouseEnter={e => { e.currentTarget.style.borderColor='rgba(0,200,150,0.35)'; e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(0,0,0,0.4)'; }}
    onMouseLeave={e => { if(!expanded){ e.currentTarget.style.borderColor='rgba(0,200,150,0.12)'; } e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='none'; }}>

      {/* Left accent */}
      <div style={{
        position:'absolute', left:0, top:0, bottom:0, width:'2px',
        background: isPubMed
          ? 'linear-gradient(180deg, #ff6b8a, #ff9e6b)'
          : 'linear-gradient(180deg, #4488ff, #a855f7)',
        borderRadius:'0 2px 2px 0'
      }} />

      <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'8px', paddingLeft:'8px' }}>
        <span style={{
          fontSize:'0.6rem', fontWeight:700, letterSpacing:'0.08em', padding:'2px 8px',
          borderRadius:'5px', background: isPubMed ? 'rgba(255,107,138,0.15)' : 'rgba(68,136,255,0.15)',
          color: isPubMed ? '#ff9eb5' : '#88aaff', border: `1px solid ${isPubMed ? 'rgba(255,107,138,0.25)' : 'rgba(68,136,255,0.25)'}`
        }}>{source.platform || 'PUB'}</span>
        <span style={{ fontSize:'0.65rem', color:'var(--text-muted)' }}>#{index+1}</span>
        {source.year && <span style={{ fontSize:'0.65rem', color:'var(--gold-dim)', marginLeft:'auto', background:'rgba(240,192,64,0.08)', padding:'1px 6px', borderRadius:'4px' }}>{source.year}</span>}
        <span style={{ fontSize:'0.65rem', color:'var(--text-muted)' }}>{expanded ? '▲' : '▼'}</span>
      </div>

      <p style={{
        fontSize:'0.82rem', fontWeight:500, color:'var(--text-bright)', lineHeight:1.45,
        marginBottom:'6px', paddingLeft:'8px',
        display:'-webkit-box', WebkitLineClamp: expanded ? 'unset' : 2,
        WebkitBoxOrient:'vertical', overflow:'hidden'
      }}>{source.title}</p>

      {source.authors?.length > 0 && (
        <p style={{ fontSize:'0.7rem', color:'var(--text-muted)', paddingLeft:'8px', marginBottom: expanded ? '8px' : 0 }}>
          {source.authors.slice(0,3).join(', ')}{source.authors.length > 3 ? ' et al.' : ''}
        </p>
      )}

      {expanded && source.snippet && (
        <div style={{
          paddingLeft:'8px', marginTop:'10px',
          borderTop:'1px solid rgba(0,200,150,0.1)', paddingTop:'10px',
          animation:'fadeUp 0.3s ease'
        }}>
          <p style={{ fontSize:'0.78rem', color:'var(--text-body)', lineHeight:1.65, marginBottom:'10px' }}>{source.snippet}</p>
          {source.url && (
            <a href={source.url} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}
              style={{ fontSize:'0.73rem', color:'var(--emerald)', textDecoration:'none', display:'inline-flex', alignItems:'center', gap:'4px', fontWeight:500 }}
              onMouseEnter={e=>e.target.style.textDecoration='underline'}
              onMouseLeave={e=>e.target.style.textDecoration='none'}>
              View full paper ↗
            </a>
          )}
        </div>
      )}

      {!expanded && source.url && (
        <a href={source.url} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}
          style={{ fontSize:'0.7rem', color:'var(--emerald)', textDecoration:'none', paddingLeft:'8px', opacity:0.7 }}>
          View ↗
        </a>
      )}
    </div>
  );
}

function TrialCard({ source, index }) {
  const statusConfig = {
    RECRUITING: { color:'#00c896', bg:'rgba(0,200,150,0.12)', label:'● RECRUITING' },
    COMPLETED: { color:'#9dbfb5', bg:'rgba(157,191,181,0.1)', label:'✓ COMPLETED' },
    ACTIVE_NOT_RECRUITING: { color:'#f0c040', bg:'rgba(240,192,64,0.1)', label:'◐ ACTIVE' }
  };
  const sc = statusConfig[source.status] || { color:'var(--text-muted)', bg:'rgba(255,255,255,0.05)', label:source.status };

  return (
    <div style={{
      background:'linear-gradient(135deg, rgba(7,26,21,0.95) 0%, rgba(5,18,15,0.98) 100%)',
      border:'1px solid rgba(0,200,150,0.18)',
      borderRadius:'12px', padding:'14px',
      position:'relative', overflow:'hidden',
      transition:'all 0.3s'
    }}
    onMouseEnter={e=>{ e.currentTarget.style.borderColor='rgba(0,200,150,0.4)'; e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(0,0,0,0.4)'; }}
    onMouseLeave={e=>{ e.currentTarget.style.borderColor='rgba(0,200,150,0.18)'; e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow='none'; }}>

      <div style={{
        position:'absolute', left:0, top:0, bottom:0, width:'2px',
        background:'linear-gradient(180deg, var(--emerald), var(--gold))'
      }} />
      <div style={{
        position:'absolute', top:0, right:0, width:80, height:80,
        background:'radial-gradient(circle, rgba(0,200,150,0.05) 0%, transparent 70%)'
      }} />

      <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'8px', paddingLeft:'8px' }}>
        <span style={{ fontSize:'0.6rem', fontWeight:700, letterSpacing:'0.1em', padding:'2px 8px', borderRadius:'5px', background:'rgba(0,200,150,0.1)', color:'var(--emerald)', border:'1px solid rgba(0,200,150,0.2)' }}>TRIAL</span>
        <span style={{ fontSize:'0.65rem', fontWeight:600, color:sc.color, background:sc.bg, padding:'2px 8px', borderRadius:'4px' }}>{sc.label}</span>
      </div>

      <p style={{
        fontSize:'0.82rem', fontWeight:500, color:'var(--text-bright)', lineHeight:1.45,
        marginBottom:'8px', paddingLeft:'8px',
        display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden'
      }}>{source.title}</p>

      {source.snippet && (
        <p style={{ fontSize:'0.72rem', color:'var(--text-muted)', paddingLeft:'8px', marginBottom:'8px', lineHeight:1.5 }}>{source.snippet}</p>
      )}

      {source.url && (
        <a href={source.url} target="_blank" rel="noopener noreferrer"
          style={{ fontSize:'0.73rem', color:'var(--emerald)', textDecoration:'none', paddingLeft:'8px', fontWeight:500, display:'inline-flex', alignItems:'center', gap:'3px' }}
          onMouseEnter={e=>e.target.style.textDecoration='underline'}
          onMouseLeave={e=>e.target.style.textDecoration='none'}>
          View trial ↗
        </a>
      )}
    </div>
  );
}

export default function SourceCard({ source, index }) {
  if (source.type === 'trial') return <TrialCard source={source} index={index} />;
  return <PublicationCard source={source} index={index} />;
}
