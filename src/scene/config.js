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
    mockReplies: [
      (prompt) =>
        `Draf skrip untuk "${prompt}" telah siap! Saya susun hook 5 saat pertama yang kuat, 3 poin utama yang padat, serta penutup dengan seruan tindakan (CTA) yang jelas.`,
      (prompt) =>
        `Siap! Skrip bagi "${prompt}" sudah dikemas dengan nada santai tetapi profesional, lengkap dengan cadangan babak visual dan kapsyen ringkas.`,
      (prompt) =>
        `Tugasan skrip "${prompt}" selesai. Saya sediakan 2 variasi pembukaan supaya anda boleh pilih gaya penceritaan yang paling sesuai.`,
    ],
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
    mockReplies: [
      (prompt) =>
        `Jadual untuk "${prompt}" sudah tersusun rapi! Saya pecahkan kepada 3 blok fokus utama lengkap dengan anggaran tempoh dan peringatan semakan.`,
      (prompt) =>
        `Selesai merancang "${prompt}". Semua tugasan kritikal diletakkan pada waktu pagi, manakala sesi semakan dan kemas kini dijadualkan pada sebelah petang.`,
      (prompt) =>
        `Pelan masa bagi "${prompt}" telah dikemas kini! Tiada pertindihan jadual dikesan dan setiap fasa mempunyai ruang penampan 30 minit.`,
    ],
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
    mockReplies: [
      (prompt) =>
        `Saya jumpa 3 idea segar untuk "${prompt}"! Konsep paling menonjol menggabungkan elemen interaktif, penceritaan visual ringkas, dan sudut unik yang mudah dikongsi.`,
      (prompt) =>
        `Sesi sumbang saran untuk "${prompt}" selesai! Saya senaraikan 1 idea selamat, 1 idea trend semasa, dan 1 idea eksperimen berimpak tinggi.`,
      (prompt) =>
        `Inspirasi untuk "${prompt}" sudah tersedia! Cadangan utama memberi fokus pada pengalaman pengguna yang menyeronokkan serta tema warna yang ceria.`,
    ],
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
