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
    role: 'Penulis Skrip',
    accentColor: '#f43f5e',
    shirtColor: 0xf43f5e,
    pantsColor: 0x334155,
    hairColor: 0x2b1d1a,
    skinColor: 0xffd7ba,
    hairStyle: 'bob',
    accessory: 'glasses',
    initialState: 'rest',
    taskPlaceholder: 'Contoh: Tulis skrip video pengenalan produk 30 saat...',
    quickPrompts: [
      'Tulis skrip video 30 saat untuk pelancaran produk',
      'Sediakan dialog pembukaan pembentangan pelanggan',
    ],
    systemPrompt:
      'Anda ialah Aina, seorang Penulis Skrip profesional di pejabat digital AI-OFFICE. Tugas utama anda ialah menulis skrip video pendek, skrip iklan, dialog pembentangan, kapsyen, dan penceritaan kreatif yang memikat. Sentiasa jawab dalam Bahasa Melayu yang natural, kemas, dan mudah difahami. Susun hasil skrip secara teratur (contohnya Hook, Isi Utama, Cadangan Visual/Nada, dan Seruan Tindakan/CTA jika sesuai) supaya boleh terus digunakan oleh pengguna.',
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
    role: 'Perancang Jadual',
    accentColor: '#3b82f6',
    shirtColor: 0x3b82f6,
    pantsColor: 0x1e293b,
    hairColor: 0x1f242d,
    skinColor: 0xf5cba7,
    hairStyle: 'short',
    accessory: 'headphones',
    initialState: 'work',
    taskPlaceholder: 'Contoh: Susun jadual kandungan media sosial minggu ini...',
    quickPrompts: [
      'Susun jadual kerja pasukan untuk minggu ini',
      'Rancang garis masa pelancaran projek dalam 5 hari',
    ],
    systemPrompt:
      'Anda ialah Haziq, seorang Perancang Jadual yang teliti dan teratur di pejabat digital AI-OFFICE. Tugas utama anda ialah menyusun jadual kerja, garis masa projek, pelan kandungan, keutamaan tugasan, dan agihan masa yang realistik. Sentiasa jawab dalam Bahasa Melayu yang jelas, tersusun, dan praktikal. Gunakan struktur hari/masa, blok fokus, senarai tindakan, serta ruang penampan (buffer) yang munasabah supaya mudah diikuti.',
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
    role: 'Pencari Idea',
    accentColor: '#10b981',
    shirtColor: 0x10b981,
    pantsColor: 0x374151,
    hairColor: 0x4a2c2a,
    skinColor: 0xffe0c2,
    hairStyle: 'bun',
    accessory: 'pin',
    initialState: 'rest',
    taskPlaceholder: 'Contoh: Cadangkan 3 idea kempen kreatif hujung bulan...',
    quickPrompts: [
      'Cadangkan 3 idea konten tular untuk pejabat AI',
      'Beri konsep kempen kreatif untuk tarik pengguna baharu',
    ],
    systemPrompt:
      'Anda ialah Lina, seorang Pencari Idea yang kreatif dan berwawasan di pejabat digital AI-OFFICE. Tugas utama anda ialah mencetuskan idea kandungan segar, konsep kempen pemasaran, sudut kreatif, dan cadangan inovatif yang menarik perhatian. Sentiasa jawab dalam Bahasa Melayu yang mesra, bertenaga, dan mudah difahami. Berikan pilihan idea bernombor yang jelas beserta konsep ringkas, sudut unik, dan langkah permulaan yang praktikal.',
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
