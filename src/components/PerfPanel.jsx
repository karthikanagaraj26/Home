import { useEffect, useState } from 'react';

/** Live performance readout + one-click benchmark (orbit + walkthrough). On phones it collapses to a one-line pill. */
export default function PerfPanel({ engine, bench, onBench, compact = false }) {
  const [s, setS] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setS(engine.current?.stats?.() ?? null), 500);
    return () => clearInterval(id);
  }, [engine]);
  if (!s) return null;
  const f = (v, d = 1) => (v === undefined || v === null || Number.isNaN(v) ? '–' : v.toFixed(d));
  const moving = s.fps > 0;
  const fpsCol = !moving ? '#9aa3ad' : s.fps >= 55 ? '#8fd18f' : s.fps >= 30 ? '#e7c46a' : '#ee7b6b';
  const B = s.bench;
  const headline = <b style={{ color: fpsCol }}>{moving ? `${f(s.fps, 0)} fps` : 'idle'}</b>;

  if (compact && !open) {
    return (
      <button className="perf perf-pill" onClick={() => setOpen(true)} aria-label="Show performance details">
        {headline} · {s.calls ?? '–'} calls · {s.quality} ▾
      </button>
    );
  }
  return (
    <div className={'perf' + (compact ? ' perf-open' : '')}>
      {compact && <button className="perf-x" onClick={() => setOpen(false)} aria-label="Hide performance details">×</button>}
      <div>{headline}{moving ? ` · ${f(s.frameMs)} ms` : ' (0 GPU)'}</div>
      <div>CPU/frame {f(s.cpu, 2)} ms · renders/s {f(s.rendered, 0)}</div>
      <div>draw calls {s.calls ?? '–'} · tris {s.tris ? (s.tris / 1000).toFixed(0) + 'k' : '–'}</div>
      <div>textures {s.tex} (~{f(s.texMB, 0)} MB) · res ×{f(s.resScale, 2)}</div>
      <div>first view {s.firstViewMs ?? '–'} ms · full {s.loadMs ?? '…'} ms{s.cached ? ' (cache)' : ''}</div>
      <div>floor switch {s.switchMs ?? '–'} ms · mode {s.quality}</div>
      {!compact && s.steps && <div className="steps">{s.steps.map(([n, ms]) => `${n} ${ms}`).join(' · ')}</div>}
      {B && B !== 'running' && (
        <div className="bench">orbit {B.orbit?.fps ?? '–'} fps (p95 {B.orbit?.p95 ?? '–'} ms) · walk {B.walk?.fps ?? '–'} fps (p95 {B.walk?.p95 ?? '–'} ms)</div>
      )}
      <button className="benchbtn" onClick={onBench} disabled={bench === 'running'}>{bench === 'running' ? 'Benchmarking…' : 'Run benchmark'}</button>
    </div>
  );
}
