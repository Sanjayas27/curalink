import React, { useState, useEffect } from 'react';
import ChatInterface from './components/ChatInterface';
import PatientPanel from './components/PatientPanel';
import Header from './components/Header';
import { newSession } from './utils/api';

export default function App() {
  const [sessionId, setSessionId] = useState(null);
  const [patientContext, setPatientContext] = useState({
    name: '', disease: '', location: '', additionalQuery: ''
  });
  const [showPanel, setShowPanel] = useState(true);
  const [sessionStarted, setSessionStarted] = useState(false);

  useEffect(() => {
    // Restore session from localStorage
    const saved = localStorage.getItem('curalink_session');
    if (saved) {
      const { sessionId: sid, patientContext: ctx } = JSON.parse(saved);
      setSessionId(sid);
      setPatientContext(ctx || {});
      setSessionStarted(true);
      setShowPanel(false);
    }
  }, []);

  const handleStartSession = async (context) => {
    try {
      const { sessionId: sid } = await newSession(context);
      setSessionId(sid);
      setPatientContext(context);
      setSessionStarted(true);
      setShowPanel(false);
      localStorage.setItem('curalink_session', JSON.stringify({ sessionId: sid, patientContext: context }));
    } catch (err) {
      // Fallback: generate client-side session ID
      const sid = crypto.randomUUID();
      setSessionId(sid);
      setPatientContext(context);
      setSessionStarted(true);
      setShowPanel(false);
      localStorage.setItem('curalink_session', JSON.stringify({ sessionId: sid, patientContext: context }));
    }
  };

  const handleNewSession = () => {
    localStorage.removeItem('curalink_session');
    setSessionId(null);
    setPatientContext({ name: '', disease: '', location: '', additionalQuery: '' });
    setSessionStarted(false);
    setShowPanel(true);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-primary)' }}>
      <Header
        patientContext={patientContext}
        sessionStarted={sessionStarted}
        onNewSession={handleNewSession}
        onEditContext={() => setShowPanel(true)}
      />
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex' }}>
        {showPanel && (
          <PatientPanel
            context={patientContext}
            onChange={setPatientContext}
            onStart={handleStartSession}
            sessionStarted={sessionStarted}
            onClose={() => sessionStarted && setShowPanel(false)}
          />
        )}
        {sessionStarted && (
          <ChatInterface
            sessionId={sessionId}
            patientContext={patientContext}
            blurred={showPanel}
          />
        )}
        {!sessionStarted && !showPanel && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <button onClick={() => setShowPanel(true)} style={{
              background: 'var(--accent-primary)', color: '#000', border: 'none',
              padding: '12px 28px', borderRadius: '8px', cursor: 'pointer',
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1rem'
            }}>Get Started</button>
          </div>
        )}
      </div>
    </div>
  );
}
