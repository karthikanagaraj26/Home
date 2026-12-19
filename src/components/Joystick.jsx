import { useRef, useState } from 'react';

/** Touch joystick for the walkthrough: up/down = walk, left/right = strafe. */
export default function Joystick({ engine }) {
  const base = useRef(null);
  const [knob, setKnob] = useState([0, 0]);
  const R = 42;
  const move = (e) => {
    const b = base.current.getBoundingClientRect();
    let dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
    const l = Math.hypot(dx, dy); if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; }
    setKnob([dx, dy]);
    const nx = dx / R, ny = dy / R;
    engine.current?.setVirtualMove(Math.abs(ny) > 0.15 ? -ny : 0, Math.abs(nx) > 0.15 ? nx : 0);
  };
  const end = () => { setKnob([0, 0]); engine.current?.setVirtualMove(0, 0); };
  return (
    <div
      className="joy" ref={base}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.buttons || e.pointerType === 'touch') move(e); }}
      onPointerUp={end} onPointerCancel={end}
      aria-label="Walk joystick"
    >
      <div className="knob" style={{ transform: `translate(${knob[0]}px, ${knob[1]}px)` }} />
    </div>
  );
}
