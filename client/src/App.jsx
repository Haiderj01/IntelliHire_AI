import React, { useEffect, useState } from 'react';
import api from './api.js';
import Auth from './pages/Auth.jsx';
import ResumeUpload from './pages/ResumeUpload.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Aptitude from './pages/Aptitude.jsx';
import Interview from './pages/Interview.jsx';
import Report from './pages/Report.jsx';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [view, setView] = useState('auth');   // auth | resume | dashboard | aptitude | interview | report
  const [profile, setProfile] = useState({ name: '', resumeSummary: null, aptitude: null });
  const [domain, setDomain] = useState('');
  const [report, setReport] = useState(null);
  const [reportMeta, setReportMeta] = useState(null);

  useEffect(() => {
    (async () => {
      if (!token) { setBooting(false); return; }
      try {
        const { data } = await api.get('/me');
        setProfile({ name: data.name, resumeSummary: data.resumeSummary, aptitude: data.aptitude });
        setView(data.hasResume ? 'dashboard' : 'resume');
      } catch (err) {
        localStorage.removeItem('token'); setToken(null); setView('auth');
      }
      setBooting(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAuthenticated = (data) => {
    localStorage.setItem('token', data.token);
    setToken(data.token);
    setProfile({ name: data.name, resumeSummary: data.resumeSummary, aptitude: data.aptitude || null });
    setView(data.hasResume ? 'dashboard' : 'resume');
  };

  const handleLogout = () => {
    localStorage.removeItem('token'); setToken(null);
    setProfile({ name: '', resumeSummary: null, aptitude: null });
    setView('auth');
  };

  const handleInterviewFinished = (finalReport, meta) => {
    setReport(finalReport); setReportMeta(meta);
    setProfile((p) => ({ ...p, aptitude: null }));       // server resets it: every interview needs a fresh aptitude pass
    setView('report');
  };

  if (booting) {
    return <div className="min-h-screen flex items-center justify-center font-mono text-xs tracking-[0.2em] uppercase text-[var(--ink-mute)]">Loading…</div>;
  }

  if (view === 'auth') return <Auth onAuthenticated={handleAuthenticated} />;
  if (view === 'resume') return <ResumeUpload name={profile.name} onLogout={handleLogout} onParsed={(resumeSummary) => { setProfile((p) => ({ ...p, resumeSummary })); setView('dashboard'); }} />;
  if (view === 'dashboard') {
    return (
      <Dashboard
        name={profile.name}
        resumeSummary={profile.resumeSummary}
        aptitude={profile.aptitude}
        onLogout={handleLogout}
        onEditResume={() => setView('resume')}
        onTakeAptitude={() => setView('aptitude')}
        onStartInterview={(d) => { setDomain(d); setReport(null); setView('interview'); }}
      />
    );
  }
  if (view === 'aptitude') {
    return <Aptitude name={profile.name} onLogout={handleLogout} onBack={() => setView('dashboard')} onPassed={(result) => { setProfile((p) => ({ ...p, aptitude: result })); setView('dashboard'); }} />;
  }
  if (view === 'interview') return <Interview domain={domain} onFinished={handleInterviewFinished} />;
  if (view === 'report') return <Report report={report} meta={reportMeta} onReturn={() => setView('dashboard')} />;
  return null;
}