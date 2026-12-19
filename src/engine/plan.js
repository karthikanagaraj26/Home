/**
 * PLAN DATA — single source of truth for the architecture, transcribed from the
 * client's GROUND FLOOR PLAN / FIRST FLOOR PLAN drawing (22′ × 100′ plot, 20′ × 43′-5″ building).
 *
 * Units: metres (feet values from the drawing noted in comments).
 * Axes: x → right when facing the front elevation, z → towards the front (road), y → up.
 * Origin: rear-left OUTER corner of the building. Wall coordinates are wall CENTRE-LINES.
 *
 * Wall build-up used to reconcile the drawing's clear room sizes with its overall sizes:
 *   20′-0″ width  = 9″ + 18′-6″ (living) + 9″
 *   43′-5″ depth  = 9″ + 10′ (dining/kitchen) + 9″ + 16′ (living) + 9″ + 4′ (C.toilet) + 4½″ + 10′ (guest) + 9″
 */

const FT = 0.3048;
export const ft = (f, i = 0) => (f + i / 12) * FT;

export const H = {
  plinth: 0.45,
  f2f: 3.15, // floor-to-floor (≈10′-4″) — not shown on drawing (assumed)
  slab: 0.15,
  clear: 3.0,
  parapet: 0.9,
  mumty: 2.55, // stair head-room cabin on the terrace
  ext: 0.229, // 9″
  int: 0.114, // 4½″
  doorHead: 2.1,
  winSill: 0.9,
  winHead: 2.1,
};

export const LEVEL_Y = [0, H.f2f];
export const ROOF_Y = 2 * H.f2f;
export const BUILDING = { x0: 0, x1: ft(20), z0: 0, z1: ft(43, 5) }; // 6.096 × 13.233
export const PLOT = { x0: -ft(1), x1: ft(21), z0: -ft(16), z1: ft(43, 5) + ft(40, 7) }; // 22′ × 100′

// Key centre-lines / faces (m)
const XL = 0.114, XR = 5.982; // left / right external wall centre-lines
const ZR = 0.114, ZF = 13.119; // rear / front external wall centre-lines

// ---------------------------------------------------------------- rooms
// rects: [x0, z0, x1, z1] clear (inside-face) dimensions
export const ROOMS = [
  // ---------------- Ground floor
  { id: 'dining', level: 0, name: 'Dining', dims: "8′1″ × 10′0″", rects: [[0.229, 0.229, 2.692, 3.277]], floor: 'vitrified', wall: 'paint', paint: 'paintClay', ceil: 'cove', curtains: true },
  { id: 'kitchen', level: 0, name: 'Kitchen', dims: "10′0″ × 10′0″", rects: [[2.807, 0.229, 5.867, 3.277]], floor: 'kitchenFloor', wall: 'paint', paint: 'paintSageLight', ceil: 'plain' },
  { id: 'living', level: 0, name: 'Living Hall', dims: "18′6″ × 16′0″", rects: [[0.229, 3.505, 5.867, 8.382]], floor: 'vitrified', wall: 'paint', paint: 'paintGreige', ceil: 'plain', curtains: true },
  { id: 'foyer', level: 0, name: 'Foyer', dims: "6′9″ × 6′5″", rects: [[0.229, 8.611, 2.286, 10.567]], floor: 'vitrified', wall: 'paint', paint: 'paintWarm', ceil: 'plain' },
  { id: 'passage', level: 0, name: 'Passage', dims: "3′8″ × 4′0″", rects: [[2.515, 8.611, 3.632, 9.83]], floor: 'vitrified', wall: 'paint', paint: 'paintWarm', ceil: 'plain' },
  { id: 'ctoilet', level: 0, name: 'C. Toilet', dims: "7′0″ × 4′0″", rects: [[3.747, 8.611, 5.867, 9.83]], floor: 'bathFloor', wall: 'bath', ceil: 'plain' },
  { id: 'guest', level: 0, name: 'Guest Bedroom', dims: "11′0″ × 10′0″", rects: [[2.515, 9.944, 5.867, 12.99]], floor: 'woodFloor', wall: 'paint', paint: 'paintDustyBlue', ceil: 'plain', curtains: true },
  { id: 'sitout', level: 0, name: 'Sit-out', dims: "7′6″ × 6′0″", rects: [[0, 10.795, 2.286, 12.624]], floor: 'stoneFloor', wall: 'outdoor', ceil: 'plain', outdoor: true },
  // ---------------- First floor
  { id: 'balconyR', level: 1, name: 'Balcony (rear)', dims: "6′6″ × 5′0″", rects: [[0, 0, 2.21, 1.753]], floor: 'deckFloor', wall: 'outdoor', ceil: 'plain', outdoor: true },
  { id: 'atoilet', level: 1, name: 'Attached Toilet (bedroom)', dims: "6′2″ × 5′0″", rects: [[0.229, 1.867, 2.21, 3.277]], floor: 'bathFloor', wall: 'bath', ceil: 'plain' },
  { id: 'bedroom', level: 1, name: 'Bedroom', dims: "12′0″ × 10′0″", rects: [[2.324, 0.229, 5.867, 3.277]], floor: 'woodFloor', wall: 'paint', paint: 'paintTeal', ceil: 'plain', curtains: true },
  { id: 'hall', level: 1, name: 'Upper Hall', dims: "8′10″ × 16′0″", rects: [[3.175, 3.505, 5.867, 8.382], [1.143, 7.214, 3.175, 8.382], [2.823, 3.505, 3.175, 4.42]], floor: 'vitrified', wall: 'paint', paint: 'paintGreige', ceil: 'plain', curtains: true },
  { id: 'mtoilet', level: 1, name: 'Attached Toilet (master)', dims: "7′2″ × 6′0″", rects: [[0.229, 8.611, 2.286, 10.44]], floor: 'bathFloor', wall: 'bath', ceil: 'plain' },
  { id: 'master', level: 1, name: 'Master Bedroom', dims: "11′0″ × 14′5″", rects: [[2.515, 8.611, 5.867, 12.99]], floor: 'woodFloor', wall: 'paint', paint: 'paintMocha', ceil: 'cove', curtains: true },
  { id: 'balconyF', level: 1, name: 'Balcony (front)', dims: "7′7″ × 8′5″", rects: [[0, 10.554, 2.286, 13.233]], floor: 'deckFloor', wall: 'outdoor', ceil: 'plain', outdoor: true },
  // ---------------- Terrace
  { id: 'terrace', level: 2, name: 'Terrace', dims: "20′ × 43′5″", rects: [[0.114, 0.114, 5.982, 13.119]], floor: 'terraceFloor', wall: 'outdoor', ceil: 'plain', outdoor: true },
];

// Areas shown on the minimap that are not rooms
export const STAIR_ZONES = {
  0: [[0.229, 3.505, 1.143, 8.06], [1.143, 3.505, 2.823, 4.42]],
  1: [[0.229, 3.505, 1.143, 8.06], [1.143, 3.505, 2.823, 4.42]],
};
export const CUTOUT = [1.143, 4.42, 3.175, 7.214]; // 6′8″ × 9′2″ double-height opening over the living hall

// ---------------------------------------------------------------- walls
// opening: { at: distance from `a` to the opening centre, w, kind, sill?, head?, swing?: +1|-1 (side of the
// wall's left-normal the leaf opens into), hinge?: 'a'|'b' }
// kind: door | mainDoor | bathDoor | window | vent | opening | slider | rearDoor
const E = H.ext, I = H.int;
export const WALLS = {
  0: [
    // ---- external
    { a: [XL, ZR], b: [XR, ZR], t: E, ext: true, openings: [
      { at: 2.02, w: 0.914, kind: 'rearDoor', swing: -1, hinge: 'a' }, // dining → rear step (drawn on plan)
      { at: 4.22, w: 1.2, kind: 'window', sill: 1.05 }, // kitchen sink window
    ] },
    { a: [XL, ZR], b: [XL, 10.681], t: E, ext: true, openings: [
      { at: 1.64, w: 1.2, kind: 'window' }, // dining
      { at: 5.6, w: 0.9, kind: 'window', sill: 1.95, head: 2.8 }, // stair light
      { at: 9.49, w: 0.9, kind: 'window' }, // foyer
    ] },
    { a: [XR, ZR], b: [XR, ZF], t: E, ext: true, openings: [
      { at: 1.64, w: 1.2, kind: 'window', sill: 1.05 }, // kitchen
      { at: 4.15, w: 1.2, kind: 'window' }, // living
      { at: 7.65, w: 0.9, kind: 'window' }, // living
      { at: 9.11, w: 0.6, kind: 'vent' }, // C.toilet
      { at: 10.5, w: 0.9, kind: 'window' }, // guest
    ] },
    { a: [2.4, ZF], b: [XR, ZF], t: E, ext: true, openings: [{ at: 1.7, w: 1.8, kind: 'window', sill: 0.6, head: 2.4 }] }, // guest front — enlarged picture window (client request)
    // ---- internal
    { a: [XL, 3.391], b: [2.806, 3.391], t: E, openings: [] }, // living | dining (solid)
    // living ↔ kitchen: fully open-plan kitchen, wall removed (client request; drawing shows a 3′ doorway)
    // dining ↔ kitchen: open plan, partition removed (client request; drawing shows a 4½″ wall with a 3′ opening)
    { a: [XL, 8.496], b: [XR, 8.496], t: E, openings: [
      { at: 1.636, w: 1.0, kind: 'opening' }, // foyer → living
      { at: 2.96, w: 1.0, kind: 'opening' }, // living → passage
    ] },
    { a: [2.4, 8.496], b: [2.4, ZF], t: E, openings: [] }, // foyer/sit-out | passage/guest
    { a: [XL, 10.681], b: [2.4, 10.681], t: E, openings: [{ at: 1.143, w: 1.07, kind: 'mainDoor', swing: 1, hinge: 'a' }] },
    { a: [3.689, 8.496], b: [3.689, 9.887], t: I, openings: [{ at: 0.724, w: 0.75, kind: 'bathDoor', swing: 1, hinge: 'a' }] },
    { a: [2.4, 9.887], b: [XR, 9.887], t: I, openings: [{ at: 0.674, w: 0.9, kind: 'door', swing: -1, hinge: 'a' }] },
  ],
  1: [
    // ---- external
    { a: [2.267, ZR], b: [XR, ZR], t: E, ext: true, openings: [{ at: 1.13, w: 1.2, kind: 'window' }] }, // bedroom rear
    { a: [XL, 1.81], b: [XL, 10.497], t: E, ext: true, openings: [
      { at: 0.79, w: 0.6, kind: 'vent' }, // attached toilet
      { at: 3.79, w: 0.9, kind: 'window', sill: 1.95, head: 2.8 }, // stair light
      { at: 7.69, w: 0.6, kind: 'vent' }, // master toilet
    ] },
    { a: [XR, ZR], b: [XR, ZF], t: E, ext: true, openings: [
      { at: 4.15, w: 1.0, kind: 'window' }, // hall
      { at: 7.65, w: 1.0, kind: 'window' }, // hall
      { at: 9.19, w: 1.2, kind: 'window' }, // master
    ] },
    { a: [2.4, ZF], b: [XR, ZF], t: E, ext: true, openings: [{ at: 0.9, w: 1.2, kind: 'window' }] }, // master front
    // ---- internal
    { a: [XL, 3.391], b: [XR, 3.391], t: E, openings: [{ at: 5.186, w: 0.9, kind: 'door', swing: 1, hinge: 'b' }] }, // bedroom
    { a: [2.267, ZR], b: [2.267, 3.391], t: I, openings: [
      { at: 0.886, w: 0.9, kind: 'door', swing: -1, hinge: 'a' }, // bedroom → rear balcony
      { at: 2.47, w: 0.75, kind: 'bathDoor', swing: -1, hinge: 'a' }, // bedroom → toilet
    ] },
    { a: [XL, 1.81], b: [2.267, 1.81], t: I, openings: [] }, // balcony | toilet
    { a: [XL, 8.496], b: [XR, 8.496], t: E, openings: [{ at: 2.986, w: 0.9, kind: 'door', swing: -1, hinge: 'a' }] }, // master
    { a: [2.4, 8.496], b: [2.4, ZF], t: E, openings: [
      { at: 1.404, w: 0.75, kind: 'bathDoor', swing: -1, hinge: 'a' }, // master → toilet
      { at: 3.404, w: 1.5, kind: 'slider' }, // master → front balcony
    ] },
    { a: [XL, 10.497], b: [2.4, 10.497], t: I, openings: [] }, // toilet | balcony
  ],
  2: [
    // stair cabin (mumty) on the terrace
    { a: [XL, 3.391], b: [3.29, 3.391], t: I, openings: [] },
    { a: [XL, 3.391], b: [XL, 6.6], t: I, openings: [] },
    { a: [3.29, 3.391], b: [3.29, 6.6], t: I, openings: [{ at: 0.57, w: 0.85, kind: 'door', swing: 1, hinge: 'a' }] },
    { a: [XL, 6.6], b: [3.29, 6.6], t: I, openings: [] },
  ],
};

// Balcony / sit-out low walls & railings: [x0,z0,x1,z1, level, type]
export const RAILS = [
  { level: 1, a: [0, 0.06], b: [2.267, 0.06], type: 'glass' },
  { level: 1, a: [0.06, 0], b: [0.06, 1.81], type: 'glass' },
  { level: 1, a: [0, 13.17], b: [2.4, 13.17], type: 'glass' },
  { level: 1, a: [0.06, 10.497], b: [0.06, 13.233], type: 'glass' },
  { level: 0, a: [0.06, 10.795], b: [0.06, 12.624], type: 'parapet' },
];

// ---------------------------------------------------------------- staircase (quarter-turn, L-shaped, 3′ wide)
// Flight A rises toward the rear along the left wall (UP arrow at the living-hall/foyer side),
// quarter landing in the rear-left corner, flight B rises toward +x along the living-hall rear wall.
// The same stair repeats from the first floor to the terrace (UP arrow on the first-floor plan).
export const STAIR = {
  xa0: 0.229, xa1: 1.143, // flight A strip
  zb0: 3.505, zb1: 4.42, // flight B strip (also landing depth)
  zA0: 8.06, // first riser of flight A
  nA: 14, // risers in flight A (to landing)
  nB: 7, // risers in flight B (to floor)
  tread: 0.28,
  riser: H.f2f / 21, // 0.15
  get landY() { return this.nA * this.riser; }, // 2.1
  get xB1() { return this.xa1 + (this.nB - 1) * this.tread; }, // 2.823 arrival
};

// Holes in slabs at level y: [x0, z0, x1, z1]
export const SLAB_HOLES = {
  1: [[0.229, 3.505, 2.823, 4.42], [0.229, 4.42, 1.143, 8.06], CUTOUT],
  2: [[0.229, 3.505, 2.823, 4.42], [0.229, 4.42, 1.143, 6.5]],
};

export const ASSUMPTIONS = [
  'Client changes (not on the drawing): the kitchen is fully open to both the living hall and the dining (walls removed; slim beams and granite threshold strips mark the old wall lines), and the guest-bedroom front window is enlarged to 6′ × 6′ (sill 2′).',
  'Furniture is sized to each room: 4-seat dining table (8′1″ room), 5′ × 6′6″ queen beds in the 10′ bedrooms, king bed in the master; every room keeps a clear 2′ (0.6 m) walking path from its door(s).',
  'Room sizes, positions, staircase and cut-out are transcribed from the supplied drawing; walls taken as 9″ external / main bearing lines and 4½″ partitions so the clear room sizes add up to the drawing\'s 20′ × 43′-5″ overall.',
  'Floor-to-floor height is not on the drawing: 3.15 m (≈10′-4″) assumed, 150 mm slab, 450 mm plinth.',
  'Staircase width ≈ 3′-0″ (what remains of 20′ after the 6′-8″ cut-out and 8′-10″ hall). 21 risers of 150 mm, 280 mm treads, quarter landing in the rear-left corner. Continues to the terrace as drawn ("UP" on FF); a stair cabin (mumty) is added on the roof for head-room.',
  'Door swings and exact door / window positions are not legible on the photo; placed in the gaps visible in the wall lines, otherwise at conservative locations. Window sizes assumed (sill 0.9 m, head 2.1 m).',
  'Rear-left FF toilet drawn 6′2″ × 5′0″; with the 9″ walls it fits as ≈ 6′5″ × 4′8″ clear (≈ 3″ difference, flagged).',
  'Sit-out is open to the front with a low parapet on the left side; steps lead down to the front yard. Rear step from the dining as drawn.',
  'Plot 22′ × 100′ with 1′ side margins, 16′ rear and 40′-7″ front open space, as dimensioned on the drawing. Landscaping, compound wall and gate are assumptions.',
  'Flat RCC roof (terrace) with 900 mm parapet — no roof plan supplied.',
];

// ---------------------------------------------------------------- helpers
export function roomsOf(level) { return ROOMS.filter((r) => r.level === level); }

export function roomAt(level, x, z) {
  for (const r of ROOMS) {
    if (r.level !== level) continue;
    for (const [x0, z0, x1, z1] of r.rects) if (x >= x0 - 0.06 && x <= x1 + 0.06 && z >= z0 - 0.06 && z <= z1 + 0.06) return r;
  }
  return null;
}

export function roomCenter(room) {
  let best = room.rects[0], ba = 0;
  for (const rc of room.rects) { const a = (rc[2] - rc[0]) * (rc[3] - rc[1]); if (a > ba) { ba = a; best = rc; } }
  return [(best[0] + best[2]) / 2, (best[1] + best[3]) / 2];
}

export function roomArea(room) { return room.rects.reduce((s, [x0, z0, x1, z1]) => s + (x1 - x0) * (z1 - z0), 0); }

const inRect = (x, z, r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3];
const inBuilding = (x, z) => x >= BUILDING.x0 && x <= BUILDING.x1 && z >= BUILDING.z0 && z <= BUILDING.z1;

/** Height of the stair walking surface (continuous ramp approximation) for a flight set starting at `base`. */
function stairHeight(x, z, base) {
  const S = STAIR;
  if (x >= S.xa0 && x <= S.xa1 && z >= S.zb0 && z <= S.zb1) return base + S.landY; // landing
  if (x >= S.xa0 && x <= S.xa1 && z > S.zb1 && z <= S.zA0 + 0.02) {
    const t = (S.zA0 - z) / (S.zA0 - S.zb1);
    return base + Math.min(S.landY, t * (S.landY - S.riser) + S.riser * 0.5);
  }
  if (x > S.xa1 && x <= S.xB1 && z >= S.zb0 && z <= S.zb1) {
    const t = (x - S.xa1) / (S.xB1 - S.xa1);
    return base + S.landY + t * (H.f2f - S.landY - S.riser) + S.riser * 0.5;
  }
  return null;
}

/** Walking-surface height under (x,z) for a walker whose feet are at y. Picks the highest surface reachable. */
export function groundAt(x, z, y) {
  const cands = [];
  if (inBuilding(x, z)) {
    cands.push(z > 12.624 && x < 2.4 ? -0.15 : 0); // sit-out front step
    for (let lv = 1; lv <= 2; lv++) {
      const holes = SLAB_HOLES[lv] || [];
      if (!holes.some((h) => inRect(x, z, h))) cands.push(LEVEL_Y[lv] ?? ROOF_Y);
    }
  } else {
    cands.push(-H.plinth);
    if (x < 2.4 && z > BUILDING.z1 && z < BUILDING.z1 + 0.3) cands.push(-0.3);
    if (x > 1.45 && x < 2.8 && z < 0 && z >= -0.45) cands.push(0);
    if (x > 1.45 && x < 2.8 && z < -0.45 && z >= -0.75) cands.push(-0.225);
  }
  for (const base of [0, H.f2f]) { const h = stairHeight(x, z, base); if (h !== null) cands.push(h); }
  let best = -Infinity;
  for (const c of cands) if (c <= y + 0.42 && c > best) best = c;
  return best === -Infinity ? Math.min(...cands) : best;
}
