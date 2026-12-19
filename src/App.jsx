import { useEffect, useRef, useState } from 'react';
import { HouseEngine, VIEWPOINTS, QUALITY } from './engine/Engine.js';
import { ASSUMPTIONS, ROOMS, roomArea } from './engine/plan.js';
import Minimap from './components/Minimap.jsx';
import PerfPanel from './components/PerfPanel.jsx';
import Joystick from './components/Joystick.jsx';

const VIEWS = [
  { id: 'exterior', label: 'Complete House', short: 'House' },
  { id: 'ground', label: 'Ground Floor', short: 'Ground' },
  { id: 'first', label: 'First Floor', short: 'First' },
  { id: 'walk', label: 'Walkthrough', short: 'Walk' },
];

const GROUPS = [
  { title: 'Outside', ids: ['gate', 'sitout', 'terrace'] },
  { title: 'Ground floor', ids: ['foyer', 'living', 'living2', 'stairs', 'dining', 'kitchen', 'ctoilet', 'guest'] },
  { title: 'First floor', ids: ['hall', 'cutout', 'master', 'mtoilet', 'balconyF', 'bedroom', 'atoilet', 'balconyR'] },
];

const phoneQuery = '(max-width: 600px)';
const isPhone = () => matchMedia(phoneQuery).matches;
const useMedia = (q) => {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q); const f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
};

export default function App() {
  const mount = useRef(null);
  const engine = useRef(null);
  const phone = useMedia(phoneQuery);
  const [progress, setProgress] = useState({ p: 0, msg: 'Loading' });
  const [ready, setReady] = useState(false);
  const [detail, setDetail] = useState(null);
  const [bench, setBench] = useState(null);
  const [roomsOpen, setRoomsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(() => !isPhone());
  const [mode, setMode] = useState('exterior');
  const [evening, setEvening] = useState(false);
  const [quality, setQuality] = useState('balanced');
  const [room, setRoom] = useState(null);
  const [touring, setTouring] = useState(false);
  const [panel, setPanel] = useState(null); // 'plan' | 'notes' | null
  const [showHelp, setShowHelp] = useState(() => !isPhone());
  const [showPerf, setShowPerf] = useState(() => !isPhone());

  useEffect(() => {
    const e = new HouseEngine(mount.current, {
      onProgress: (p, msg) => setProgress({ p, msg }),
      onReady: () => { setReady(true); setQuality(e.quality); },
      onDetail: setDetail,
      onBench: setBench,
      onMode: setMode,
      onRoom: setRoom,
      onTour: setTouring,
    });
    engine.current = e;
    e.init().catch((err) => { console.error(err); setProgress({ p: 0, msg: 'Error: ' + err.message }); });
    return () => e.dispose();
  }, []);

  const view = (id) => { engine.current?.setView(id); setMode(id); };
  const toggleTime = () => { const v = !evening; setEvening(v); engine.current?.setTime(v ? 1 : 0); };
  const pickQuality = (q) => { setQuality(q); engine.current?.setQuality(q); };
  const tour = () => { if (touring) engine.current?.stopTour(); else engine.current?.startTour(); if (phone) setRoomsOpen(false); };
  useEffect(() => { if (phone) { setShowPerf(false); setMapOpen(false); } }, [phone]);
  const go = (id) => { engine.current?.goTo(id); if (phone) setRoomsOpen(false); };

  const vp = Object.fromEntries(VIEWPOINTS.map((v) => [v.id, v]));
  const totalArea = (lv) => ROOMS.filter((r) => r.level === lv && !r.outdoor).reduce((s, r) => s + roomArea(r), 0);

  return (
    <div className={'app' + (phone ? ' phone' : '')}>
      <div className="viewport" ref={mount} />

      {!ready && (
        <div className="loader">
          <div className="loader-card">
            <div className="brand">Karthika Residence</div>
            <div className="sub">Preparing the 3D model…</div>
            <div className="bar"><div style={{ width: `${Math.round(progress.p * 100)}%` }} /></div>
            <div className="msg">{progress.msg}</div>
          </div>
        </div>
      )}

      {ready && (
        <>
          <header className="topbar">
            <div className="title">
              <span className="brand">Karthika Residence</span>
              <span className="meta">20′ × 43′5″ house · 22′ × 100′ plot</span>
            </div>
            <nav className="seg" aria-label="View">
              {VIEWS.map((v) => (
                <button key={v.id} className={mode === v.id ? 'on' : ''} onClick={() => view(v.id)}>{phone ? v.short : v.label}</button>
              ))}
            </nav>
            <div className="actions">
              <button className={'pill' + (evening ? ' on' : '')} onClick={toggleTime} title="Toggle daylight / evening lighting">{evening ? '☾ Evening' : '☀ Day'}</button>
              <select className="pill" value={quality} onChange={(e) => pickQuality(e.target.value)} aria-label="Graphics quality" title="Graphics quality">
                {Object.entries(QUALITY).map(([k, q]) => <option key={k} value={k}>{q.label}</option>)}
              </select>
              <button className={'pill' + (panel === 'plan' ? ' on' : '')} onClick={() => setPanel(panel === 'plan' ? null : 'plan')}>{phone ? 'Plan' : 'Floor plan'}</button>
              <button className={'pill' + (panel === 'notes' ? ' on' : '')} onClick={() => setPanel(panel === 'notes' ? null : 'notes')}>Notes</button>
              <button className={'pill' + (showPerf ? ' on' : '')} onClick={() => setShowPerf(!showPerf)}>Stats</button>
            </div>
          </header>

          {phone && (
            <div className="fabs">
              <button className={'fab' + (touring ? ' on' : '')} onClick={tour}>{touring ? '■ Stop' : '▶ Tour'}</button>
              <button className={'fab' + (roomsOpen ? ' on' : '')} onClick={() => setRoomsOpen(!roomsOpen)}>Rooms</button>
              <button className={'fab' + (mapOpen ? ' on' : '')} onClick={() => setMapOpen(!mapOpen)}>Map</button>
            </div>
          )}

          {(!phone || roomsOpen) && (
            <aside className={'rooms' + (phone ? ' drawer' : '')}>
              {phone && <div className="drawer-h">Go to a room <button onClick={() => setRoomsOpen(false)} aria-label="Close">×</button></div>}
              {!phone && <button className={'tour' + (touring ? ' on' : '')} onClick={tour}>{touring ? '■ Stop guided tour' : '▶ Guided walkthrough'}</button>}
              <div className="groups">
                {GROUPS.map((g) => (
                  <div key={g.title} className="group">
                    <div className="gtitle">{g.title}</div>
                    {g.ids.map((id) => (
                      <button key={id} className="room" onClick={() => go(id)}>{vp[id]?.label}</button>
                    ))}
                  </div>
                ))}
              </div>
              <div className="areas">GF carpet ≈ {totalArea(0).toFixed(1)} m² · FF ≈ {totalArea(1).toFixed(1)} m²</div>
            </aside>
          )}

          {mapOpen && <Minimap engine={engine} />}
          {showPerf && <PerfPanel engine={engine} bench={bench} compact={phone} onBench={() => engine.current?.benchmark()} />}
          {detail && <div className="detail">{detail}</div>}
          {mode === 'walk' && phone && <Joystick engine={engine} />}

          {mode === 'walk' && room && <div className="roomtag">{room}</div>}

          {showHelp && !phone && (
            <div className="help">
              <button className="x" onClick={() => setShowHelp(false)}>×</button>
              {mode === 'walk' ? (
                <>
                  <b>Walkthrough</b>
                  <div><kbd>W A S D</kbd> / arrows walk · <kbd>Shift</kbd> run</div>
                  <div>Drag to look around · <kbd>Q</kbd>/<kbd>E</kbd> turn · scroll to zoom</div>
                  <div>Walk up the stairs to change floors · pick a room on the left to jump</div>
                </>
              ) : (
                <>
                  <b>Orbit view</b>
                  <div>Drag to rotate · right-drag to pan · scroll to zoom</div>
                  <div><kbd>W A S D</kbd> move the view · choose <i>Walkthrough</i> to go inside</div>
                </>
              )}
            </div>
          )}

          {panel === 'plan' && (
            <div className="sheet plan">
              <div className="sheet-h">Client drawing (reference) <button onClick={() => setPanel(null)}>×</button></div>
              <img src="./floor-plan.png" alt="Ground and first floor plan" />
            </div>
          )}
          {panel === 'notes' && (
            <div className="sheet notes">
              <div className="sheet-h">Modelling notes & assumptions <button onClick={() => setPanel(null)}>×</button></div>
              <ul>{ASSUMPTIONS.map((a, i) => <li key={i}>{a}</li>)}</ul>
              <table>
                <thead><tr><th>Room</th><th>Drawing</th><th>Floor</th></tr></thead>
                <tbody>
                  {ROOMS.filter((r) => r.level < 2).map((r) => (
                    <tr key={r.id}><td>{r.name}</td><td>{r.dims}</td><td>{r.level === 0 ? 'GF' : 'FF'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
