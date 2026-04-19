import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import SourceCard from './SourceCard';
import { sendMessage, getHistory } from '../utils/api';

const SUGGESTIONS = [
  { icon: '🫁', text: 'Latest treatment for lung cancer' },
  { icon: '🩸', text: 'Clinical trials for diabetes type 2' },
  { icon: '🧠', text: 'Recent Alzheimer\'s disease research' },
  { icon: '❤️', text: 'Heart disease prevention studies' },
  { icon: '💊', text: 'Deep brain stimulation outcomes' },
  { icon: '🔬', text: 'Immunotherapy breakthroughs 2024' }
];

function TypingIndicator() {
  return (
    <div className="fade-up" style={{ display:'flex', alignItems:'center', gap:'12px', padding:'14px 0' }}>
      <div style={{
        width:36, height:36, borderRadius:'10px',
        background:'linear-gradient(135deg, #00c896, #00a07a)',
        display:'flex', alignItems:'center', justifyContent:'center', fontSize:'16px',
        boxShadow:'0 0 16px rgba(0,200,150,0.4)', flexShrink:0
      }}>⚕</div>
      <div style={{
        display:'flex', alignItems:'center', gap:'12px',
        background:'rgba(10,31,26,0.8)', border:'1px solid rgba(0,200,150,0.15)',
        borderRadius:'4px 14px 14px 14px', padding:'12px 18px'
      }}>
        <div style={{ display:'flex', gap:'5px', alignItems:'center' }}>
          {[0,1,2].map(i => (
            <div key={i} style={{
              width:7, height:7, borderRadius:'50%', background:'var(--emerald)',
              animation:`typingDot 1.4s ease ${i*0.2}s infinite`
            }} />
          ))}
        </div>
        <span style={{ fontSize:'0.78rem', color:'var(--text-muted)', fontStyle:'italic' }}>
          Searching PubMed · OpenAlex · ClinicalTrials...
        </span>
      </div>
    </div>
  );
}

function Message({ msg, delay = 0 }) {
  const isUser = msg.role === 'user';
  const pubs = (msg.sources||[]).filter(s=>s.type==='publication');
  const trials = (msg.sources||[]).filter(s=>s.type==='trial');

  return (
    <div className={isUser ? '' : 'fade-up'} style={{
      display:'flex', flexDirection: isUser ? 'row-reverse' : 'row',
      gap:'10px', marginBottom:'24px', alignItems:'flex-start',
      animationDelay: `${delay}ms`
    }}>
      {/* Avatar */}
      <div style={{
        width:36, height:36, borderRadius:'10px', flexShrink:0,
        background: isUser
          ? 'linear-gradient(135deg, #4488ff, #7c3aed)'
          : 'linear-gradient(135deg, #00c896, #00a07a)',
        display:'flex', alignItems:'center', justifyContent:'center', fontSize:'15px',
        boxShadow: isUser ? '0 0 16px rgba(68,136,255,0.35)' : '0 0 16px rgba(0,200,150,0.35)'
      }}>
        {isUser ? '👤' : '⚕'}
      </div>

      <div style={{ maxWidth: isUser ? '65%' : '100%', flex: isUser ? 'none' : 1 }}>
        {/* Bubble */}
        <div style={{
          padding:'13px 17px',
          background: isUser
            ? 'linear-gradient(135deg, rgba(68,136,255,0.15), rgba(124,58,237,0.12))'
            : 'linear-gradient(135deg, rgba(10,31,26,0.95), rgba(7,22,18,0.98))',
          border: `1px solid ${isUser ? 'rgba(68,136,255,0.25)' : 'rgba(0,200,150,0.15)'}`,
          borderRadius: isUser ? '14px 4px 14px 14px' : '4px 14px 14px 14px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
          position:'relative', overflow:'hidden'
        }}>
          {!isUser && (
            <div style={{
              position:'absolute', top:0, right:0, width:120, height:120,
              background:'radial-gradient(circle, rgba(0,200,150,0.04) 0%, transparent 70%)',
              pointerEvents:'none'
            }} />
          )}
          {isUser ? (
            <p style={{ fontSize:'0.9rem', color:'var(--text-bright)', lineHeight:1.6 }}>{msg.content}</p>
          ) : (
            <div className="markdown-content"><ReactMarkdown>{msg.content}</ReactMarkdown></div>
          )}
        </div>

        {/* Sources */}
        {!isUser && msg.sources?.length > 0 && (
          <div style={{ marginTop:'14px' }} className="fade-up">
            {pubs.length > 0 && (
              <div style={{ marginBottom:'12px' }}>
                <SectionHeader icon="📄" label="PUBLICATIONS" count={pubs.length} color="var(--sapphire)" />
                <div style={{ display:'grid', gap:'8px', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))' }}>
                  {pubs.map((s,i) => <SourceCard key={i} source={s} index={i} />)}
                </div>
              </div>
            )}
            {trials.length > 0 && (
              <div>
                <SectionHeader icon="🧪" label="CLINICAL TRIALS" count={trials.length} color="var(--emerald)" />
                <div style={{ display:'grid', gap:'8px', gridTemplateColumns:'repeat(auto-fill, minmax(260px, 1fr))' }}>
                  {trials.map((s,i) => <SourceCard key={i} source={s} index={i} />)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Stats row */}
        {!isUser && msg.retrievalStats && (
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginTop:'10px' }}>
            <StatPill icon="📊" label={`${msg.retrievalStats.totalPublicationsRetrieved||0} papers retrieved`} />
            <StatPill icon="🧪" label={`${msg.retrievalStats.totalTrialsRetrieved||0} trials found`} />
            {msg.expandedQuery && <StatPill icon="🔍" label={`"${msg.expandedQuery}"`} gold />}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionHeader({ icon, label, count, color }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'10px' }}>
      <span>{icon}</span>
      <span style={{ fontSize:'0.68rem', fontWeight:700, letterSpacing:'0.1em', color }}>{label}</span>
      <div style={{ flex:1, height:'1px', background:`linear-gradient(90deg, ${color}40, transparent)` }} />
      <span style={{ fontSize:'0.65rem', color:'var(--text-muted)', background:'rgba(255,255,255,0.05)', padding:'1px 7px', borderRadius:'10px' }}>{count}</span>
    </div>
  );
}

function StatPill({ icon, label, gold }) {
  return (
    <div style={{
      display:'flex', alignItems:'center', gap:'5px',
      fontSize:'0.68rem', color: gold ? 'var(--gold-dim)' : 'var(--text-muted)',
      background: gold ? 'rgba(240,192,64,0.07)' : 'rgba(255,255,255,0.04)',
      border:`1px solid ${gold ? 'rgba(240,192,64,0.2)' : 'var(--border-subtle)'}`,
      borderRadius:'5px', padding:'3px 9px'
    }}>
      <span>{icon}</span><span>{label}</span>
    </div>
  );
}

export default function ChatInterface({ sessionId, patientContext, blurred }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!sessionId) return;
    getHistory(sessionId).then(d => { if (d.messages?.length > 0) setMessages(d.messages); }).catch(()=>{});
  }, [sessionId]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages, loading]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 140) + 'px';
    }
  }, [input]);

  const handleSend = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput(''); setError('');
    setMessages(prev => [...prev, { role:'user', content:msg }]);
    setLoading(true);
    try {
      const res = await sendMessage({ message:msg, sessionId, patientContext });
      setMessages(prev => [...prev, {
        role:'assistant', content:res.message,
        sources:res.sources||[], retrievalStats:res.retrievalStats, expandedQuery:res.expandedQuery
      }]);
    } catch {
      setError('Connection error. Please try again.');
      setMessages(prev => prev.slice(0,-1));
    } finally { setLoading(false); inputRef.current?.focus(); }
  };

  const isEmpty = messages.length === 0;

  return (
    <div style={{
      flex:1, display:'flex', flexDirection:'column', height:'100%', overflow:'hidden',
      filter: blurred ? 'blur(4px)' : 'none',
      pointerEvents: blurred ? 'none' : 'auto',
      transition:'filter 0.3s', position:'relative', zIndex:1
    }}>
      {/* Messages */}
      <div style={{ flex:1, overflowY:'auto', padding:'28px 28px 12px' }}>
        {isEmpty ? <WelcomeScreen patientContext={patientContext} onSuggestion={handleSend} /> : (
          <>
            {messages.map((m,i) => <Message key={i} msg={m} delay={0} />)}
            {loading && <TypingIndicator />}
          </>
        )}
        {error && (
          <div style={{
            background:'rgba(255,107,138,0.1)', border:'1px solid rgba(255,107,138,0.25)',
            borderRadius:'10px', padding:'12px 16px', marginBottom:'12px',
            fontSize:'0.83rem', color:'#ff9eb5', display:'flex', alignItems:'center', gap:'8px'
          }}>⚠ {error}</div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div style={{
        padding:'16px 28px 20px',
        borderTop:'1px solid rgba(0,200,150,0.1)',
        background:'linear-gradient(180deg, rgba(5,18,15,0.95) 0%, rgba(2,11,8,0.98) 100%)',
        backdropFilter:'blur(20px)', position:'relative'
      }}>
        {/* Top glow */}
        <div style={{ position:'absolute', top:0, left:'10%', right:'10%', height:'1px', background:'linear-gradient(90deg, transparent, rgba(0,200,150,0.3), transparent)' }} />

        {/* Suggestion chips */}
        {isEmpty && (
          <div style={{ display:'flex', gap:'8px', flexWrap:'wrap', marginBottom:'14px' }}>
            {SUGGESTIONS.slice(0,4).map((s,i) => (
              <button key={i} onClick={()=>handleSend(s.text)} style={{
                background:'rgba(0,200,150,0.05)', border:'1px solid rgba(0,200,150,0.15)',
                color:'var(--text-muted)', padding:'7px 14px', borderRadius:'20px',
                cursor:'pointer', fontSize:'0.78rem', fontFamily:'var(--font-body)',
                fontWeight:500, transition:'all 0.25s', display:'flex', alignItems:'center', gap:'6px'
              }}
              onMouseEnter={e=>{ e.currentTarget.style.background='rgba(0,200,150,0.12)'; e.currentTarget.style.color='var(--emerald)'; e.currentTarget.style.borderColor='rgba(0,200,150,0.35)'; e.currentTarget.style.transform='translateY(-2px)'; }}
              onMouseLeave={e=>{ e.currentTarget.style.background='rgba(0,200,150,0.05)'; e.currentTarget.style.color='var(--text-muted)'; e.currentTarget.style.borderColor='rgba(0,200,150,0.15)'; e.currentTarget.style.transform='translateY(0)'; }}>
                <span>{s.icon}</span><span>{s.text}</span>
              </button>
            ))}
          </div>
        )}

        {/* Input row */}
        <div style={{ display:'flex', gap:'10px', alignItems:'flex-end' }}>
          <div style={{ flex:1, position:'relative' }}>
            <textarea ref={el=>{textareaRef.current=el; inputRef.current=el;}}
              value={input} onChange={e=>setInput(e.target.value)}
              onKeyDown={e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); handleSend(); } }}
              placeholder="Ask about treatments, clinical trials, research findings..."
              rows={1}
              style={{
                width:'100%', padding:'13px 18px',
                background:'rgba(0,200,150,0.05)',
                border:'1px solid rgba(0,200,150,0.2)',
                borderRadius:'12px', color:'var(--text-bright)',
                fontSize:'0.9rem', fontFamily:'var(--font-body)',
                outline:'none', resize:'none', lineHeight:1.5,
                boxSizing:'border-box', transition:'all 0.25s',
                boxShadow:'inset 0 2px 8px rgba(0,0,0,0.2)'
              }}
              onFocus={e=>{ e.target.style.borderColor='var(--emerald)'; e.target.style.background='rgba(0,200,150,0.08)'; e.target.style.boxShadow='0 0 0 3px rgba(0,200,150,0.1), inset 0 2px 8px rgba(0,0,0,0.2)'; }}
              onBlur={e=>{ e.target.style.borderColor='rgba(0,200,150,0.2)'; e.target.style.background='rgba(0,200,150,0.05)'; e.target.style.boxShadow='inset 0 2px 8px rgba(0,0,0,0.2)'; }}
            />
          </div>

          {/* Send button */}
          <button onClick={()=>handleSend()} disabled={!input.trim()||loading} style={{
            width:48, height:48, borderRadius:'12px', border:'none', flexShrink:0,
            background: input.trim()&&!loading
              ? 'linear-gradient(135deg, #00c896, #00a07a)'
              : 'rgba(0,200,150,0.08)',
            cursor: input.trim()&&!loading ? 'pointer' : 'not-allowed',
            display:'flex', alignItems:'center', justifyContent:'center',
            boxShadow: input.trim()&&!loading ? '0 4px 16px rgba(0,200,150,0.35)' : 'none',
            transition:'all 0.25s', fontSize:'18px'
          }}
          onMouseEnter={e=>{ if(input.trim()&&!loading){ e.currentTarget.style.transform='translateY(-2px)'; e.currentTarget.style.boxShadow='0 8px 24px rgba(0,200,150,0.45)'; } }}
          onMouseLeave={e=>{ e.currentTarget.style.transform='translateY(0)'; e.currentTarget.style.boxShadow=input.trim()&&!loading?'0 4px 16px rgba(0,200,150,0.35)':'none'; }}>
            {loading
              ? <div style={{ width:18, height:18, border:'2px solid rgba(0,200,150,0.3)', borderTopColor:'var(--emerald)', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
              : <span style={{ color: input.trim() ? '#fff' : 'var(--text-muted)' }}>↑</span>
            }
          </button>
        </div>

        <p style={{ textAlign:'center', fontSize:'0.66rem', color:'var(--text-muted)', marginTop:'10px', letterSpacing:'0.04em' }}>
          Powered by <span style={{ color:'var(--emerald)' }}>Llama 3.3 70B</span> · PubMed · OpenAlex · ClinicalTrials.gov · Research purposes only
        </p>
      </div>
    </div>
  );
}

function WelcomeScreen({ patientContext, onSuggestion }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', textAlign:'center', padding:'40px 20px' }}>
      {/* Main icon */}
      <div style={{ position:'relative', marginBottom:'28px' }}>
        <div style={{
          width:80, height:80, borderRadius:'20px',
          background:'linear-gradient(135deg, #00c896 0%, #00a07a 60%, #007a5c 100%)',
          display:'flex', alignItems:'center', justifyContent:'center', fontSize:'36px',
          boxShadow:'0 0 60px rgba(0,200,150,0.4), 0 20px 40px rgba(0,0,0,0.4)',
          animation:'orbFloat 4s ease infinite'
        }}>⚕</div>
        {/* Ring */}
        <div style={{
          position:'absolute', inset:-8, borderRadius:'28px',
          border:'1px solid rgba(0,200,150,0.2)',
          animation:'pulse 3s ease infinite'
        }} />
        <div style={{
          position:'absolute', inset:-18, borderRadius:'38px',
          border:'1px solid rgba(0,200,150,0.08)',
          animation:'pulse 3s ease 1s infinite'
        }} />
      </div>

      <h1 style={{
        fontFamily:'var(--font-display)', fontSize:'2.2rem', fontWeight:900,
        background:'linear-gradient(135deg, #e8f5f0 0%, #00c896 50%, #f0c040 100%)',
        WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent',
        marginBottom:'10px', letterSpacing:'-0.02em'
      }}>
        {patientContext?.name ? `Welcome, ${patientContext.name.split(' ')[0]}` : 'Welcome to CuraLink'}
      </h1>

      <p style={{ color:'var(--text-body)', maxWidth:480, lineHeight:1.8, marginBottom:'14px', fontSize:'0.9rem' }}>
        Your AI-powered medical research companion. I simultaneously search{' '}
        <span style={{ color:'#ff9eb5', fontWeight:600 }}>PubMed</span>,{' '}
        <span style={{ color:'#88aaff', fontWeight:600 }}>OpenAlex</span>, and{' '}
        <span style={{ color:'var(--emerald)', fontWeight:600 }}>ClinicalTrials.gov</span>{' '}
        to deliver structured, source-backed medical insights.
      </p>

      {patientContext?.disease && (
        <div style={{
          background:'rgba(0,200,150,0.08)', border:'1px solid rgba(0,200,150,0.2)',
          borderRadius:'10px', padding:'10px 20px', marginBottom:'28px',
          fontSize:'0.85rem', color:'var(--text-body)', display:'flex', alignItems:'center', gap:'10px'
        }}>
          <span>🎯</span>
          <span>Focused on: <strong style={{ color:'var(--emerald)' }}>{patientContext.disease}</strong>
          {patientContext.additionalQuery && <span style={{ color:'var(--text-muted)' }}> · {patientContext.additionalQuery}</span>}</span>
        </div>
      )}

      {/* Feature pills */}
      <div style={{ display:'flex', gap:'10px', flexWrap:'wrap', justifyContent:'center', marginBottom:'32px' }}>
        {[
          { icon:'🔍', label:'160+ sources retrieved' },
          { icon:'🤖', label:'AI-ranked results' },
          { icon:'📋', label:'Structured insights' },
          { icon:'💬', label:'Multi-turn memory' }
        ].map((f,i) => (
          <div key={i} style={{
            background:'rgba(0,200,150,0.05)', border:'1px solid rgba(0,200,150,0.12)',
            borderRadius:'20px', padding:'6px 14px', fontSize:'0.75rem', color:'var(--text-muted)',
            display:'flex', alignItems:'center', gap:'6px', animation:`fadeUp 0.5s ease ${i*0.1}s both`
          }}>
            <span>{f.icon}</span><span>{f.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
