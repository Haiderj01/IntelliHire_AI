import React, { useRef, useState } from 'react';
import api from '../api.js';
import Frame, { PageTitle } from '../components/Frame.jsx';

export default function ResumeUpload({ name, onParsed, onLogout }) {
  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | analyzing | done | error
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const inputRef = useRef(null);

  const pick = (f) => { if (f) { setFile(f); setError(''); } };

  const upload = async () => {
    if (!file) return;
    setError(''); setStatus('analyzing');
    const form = new FormData();
    form.append('resume', file);
    try {
      const { data } = await api.post('/api/resume/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSummary(data.resumeSummary); setStatus('done');
    } catch (err) {
      setError(err.response?.data?.error || 'Upload failed. Please try again.'); setStatus('error');
    }
  };

  return (
    <Frame cells={[name]} action={{ label: 'Logout', onClick: onLogout }}>
      <PageTitle
        eyebrow="§ 01 — Resume intake"
        title={`${name ? name.split(' ')[0] : 'Hello'}, drop your resume`}
        sub="Aegis reads your real projects, skills and claims. The aptitude test and every interview question are built from this document."
      />
      <div className="grid lg:grid-cols-2 flex-1">
        <div className="p-6 md:p-10 lg:border-r border-[var(--line-strong)]">
          {status !== 'done' ? (
            <div
              className={`cell cell-dash p-10 text-center cursor-pointer animate-fade-up ${dragging ? 'bg-[var(--accent-soft)]' : ''}`}
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); pick(e.dataTransfer.files?.[0]); }}
            >
              <input ref={inputRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              <div className="font-display text-7xl font-extrabold leading-none mb-4">+</div>
              {file ? (<><p className="font-medium">{file.name}</p><p className="mono-label text-[var(--ink-mute)] mt-1">{(file.size / 1024).toFixed(0)} KB · click to replace</p></>)
                : (<><p className="font-medium">Drop your resume here, or click to browse</p><p className="mono-label text-[var(--ink-mute)] mt-1">PDF · DOCX · TXT · max 8 MB</p></>)}
              {error && <p className="mono-label text-[var(--danger)] mt-5 normal-case">{error}</p>}
              <button onClick={(e) => { e.stopPropagation(); upload(); }} disabled={!file || status === 'analyzing'} className="btn btn-accent mt-7">
                {status === 'analyzing' ? 'Reading your resume…' : 'Analyze resume'} <span>→</span>
              </button>
            </div>
          ) : (
            <div className="cell p-7 animate-fade-up">
              <p className="mono-label text-[var(--ok)] mb-4">● Resume parsed</p>
              {summary?.headline && <p className="text-[var(--ink-dim)] mb-5">{summary.headline}</p>}
              <button onClick={() => onParsed(summary)} className="btn btn-accent w-full">Continue <span>→</span></button>
            </div>
          )}
        </div>

        <div className="p-6 md:p-10">
          {status === 'done' && summary ? (
            <div className="animate-fade-up space-y-6">
              {!!summary.skills?.length && (
                <div><p className="mono-label text-[var(--ink-mute)] mb-3">Skills detected</p>
                  <div className="flex flex-wrap gap-2">{summary.skills.slice(0, 18).map((s, i) => <span key={i} className="mono-label border border-[var(--line-strong)] px-2.5 py-1 normal-case">{s}</span>)}</div></div>
              )}
              {!!summary.projects?.length && (
                <div><p className="mono-label text-[var(--ink-mute)] mb-3">Projects Aegis will question ({summary.projects.length})</p>
                  <div className="space-y-3">{summary.projects.slice(0, 5).map((p, i) => (
                    <div key={i} className="border-l-2 border-[var(--accent)] pl-4"><p className="font-semibold">{p.name}</p><p className="text-sm text-[var(--ink-mute)]">{p.description}</p></div>))}</div></div>
              )}
            </div>
          ) : (
            <div className="callout max-w-xs">ID 0001 · RESUME REQUIRED.<br />NO RESUME, NO TEST.</div>
          )}
        </div>
      </div>
    </Frame>
  );
}