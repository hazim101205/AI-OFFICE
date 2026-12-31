export const ROOM = {
  width: 12,
  depth: 10,
  wallHeight: 4.3,
  wallThickness: 0.28,
  floorThickness: 0.32,
};

/**
 * Konfigurasi 3 karakter chibi, koordinat meja kerja, slot sofa rehat,
 * dan waypoints laluan bebas pelanggaran.
 */
export const CHARACTER_CONFIGS = [
  {
    id: 'aina',
    name: 'Aina',
    role: 'Penyelidik',
    accentColor: '#f43f5e',
    shirtColor: 0xf43f5e,
    pantsColor: 0x334155,
    hairColor: 0x2b1d1a,
    skinColor: 0xffd7ba,
    hairStyle: 'bob',
    accessory: 'glasses',
    initialState: 'work',
    deskPos: { x: -2.8, z: -2.5 },
    workSeat: { x: -2.8, z: -3.55, rotY: 0 },
    restSeat: { x: -4.25, z: 0.7, rotY: Math.PI / 2 },
    // Laluan dari kerusi meja ke sofa (dibalikkan automatik untuk pulang ke meja)
    workToRestWaypoints: [
      { x: -1.25, z: -3.55 },
      { x: -1.25, z: -1.1 },
      { x: -3.05, z: -1.0 },
      { x: -3.15, z: 0.7 },
    ],
  },
  {
    id: 'haziq',
    name: 'Haziq',
    role: 'Pembangun',
    accentColor: '#3b82f6',
    shirtColor: 0x3b82f6,
    pantsColor: 0x1e293b,
    hairColor: 0x1f242d,
    skinColor: 0xf5cba7,
    hairStyle: 'short',
    accessory: 'headphones',
    initialState: 'work',
    deskPos: { x: 0.4, z: -2.5 },
    workSeat: { x: 0.4, z: -3.55, rotY: 0 },
    restSeat: { x: -4.25, z: 1.9, rotY: Math.PI / 2 },
    workToRestWaypoints: [
      { x: 1.95, z: -3.55 },
      { x: 1.95, z: -1.1 },
      { x: -3.05, z: -1.0 },
      { x: -3.15, z: 1.9 },
    ],
  },
  {
    id: 'lina',
    name: 'Lina',
    role: 'Pereka',
    accentColor: '#10b981',
    shirtColor: 0x10b981,
    pantsColor: 0x374151,
    hairColor: 0x4a2c2a,
    skinColor: 0xffe0c2,
    hairStyle: 'bun',
    accessory: 'pin',
    initialState: 'rest',
    deskPos: { x: 3.6, z: -2.5 },
    workSeat: { x: 3.6, z: -3.55, rotY: 0 },
    restSeat: { x: -4.25, z: 3.1, rotY: Math.PI / 2 },
    workToRestWaypoints: [
      { x: 5.05, z: -3.55 },
      { x: 5.05, z: -1.1 },
      { x: -3.05, z: -1.0 },
      { x: -3.15, z: 3.1 },
    ],
  },
];

export const SOFA_CONFIG = {
  x: -4.55,
  z: 1.9,
  length: 4.4,
  depth: 1.25,
};
