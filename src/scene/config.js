export const ROOM = {
  width: 20,
  depth: 15,
  wallHeight: 4.2,
  wallThickness: 0.3,
  floorThickness: 0.36,
  partitionHeight: 1.62,
};

/**
 * Definisi 6 zon Ibu Pejabat AI (5 Bilik Bertema + 1 Zon Rehat Tengah)
 * berserta koordinat kamera fokus untuk Bar Navigasi Bilik.
 */
export const ROOM_VIEWS = [
  {
    id: 'all',
    label: 'Semua Bilik',
    shortLabel: 'Semua Bilik',
    accentColor: '#38bdf8',
    target: { x: 0, y: 0.7, z: 0.1 },
    zoom: 1.0,
    mobileZoom: 0.96,
  },
  {
    id: 'srm',
    label: 'Markas SRM',
    shortLabel: 'SRM',
    accentColor: '#2563eb',
    target: { x: -6.7, y: 0.75, z: -4.4 },
    zoom: 1.95,
    mobileZoom: 1.75,
  },
  {
    id: 'sjk',
    label: 'Operasi SJK 2.0',
    shortLabel: 'SJK 2.0',
    accentColor: '#f59e0b',
    target: { x: 0.0, y: 0.75, z: -4.4 },
    zoom: 1.95,
    mobileZoom: 1.75,
  },
  {
    id: 'personal',
    label: 'Peribadi & Pengajian',
    shortLabel: 'Personal',
    accentColor: '#ec4899',
    target: { x: 6.7, y: 0.75, z: -4.4 },
    zoom: 1.95,
    mobileZoom: 1.75,
  },
  {
    id: 'studio',
    label: 'Studio Kandungan',
    shortLabel: 'Studio',
    accentColor: '#10b981',
    target: { x: -6.8, y: 0.75, z: 4.5 },
    zoom: 1.95,
    mobileZoom: 1.75,
  },
  {
    id: 'archive',
    label: 'Suntingan & Arkib Media',
    shortLabel: 'Arkib Media',
    accentColor: '#8b5cf6',
    target: { x: 6.8, y: 0.75, z: 4.5 },
    zoom: 1.95,
    mobileZoom: 1.75,
  },
];

/**
 * Konfigurasi 5 Staf AI khusus yang dipetakan terus kepada 5 ruang kerja utama:
 * - Bilik 1: Markas SRM (Aiman)
 * - Bilik 2: Operasi SJK 2.0 (Haziq)
 * - Bilik 3: Peribadi & Pengajian (Aina)
 * - Bilik 4: Studio Kandungan (Lina)
 * - Bilik 5: Suntingan & Arkib Media (Mira)
 *
 * Nota: Anda boleh mengemas kini medan `driveUrl` di bawah pada bila-bila masa
 * sekiranya pautan Google Drive / Docs berubah.
 */
export const CHARACTER_CONFIGS = [
  {
    id: 'aiman',
    name: 'Aiman',
    role: 'Penyelaras SRM',
    roomId: 'srm',
    roomName: 'Bilik 1 · Markas SRM',
    roomShortName: 'Markas SRM',
    driveFolderName: '📂 SRM │ SESI 2026/2027',
    driveUrl:
      'https://drive.google.com/drive/folders/1YpEaqpUzENERUoTBhqEJkb1nh5Y5c1aw',
    deskStyle: 'srm',
    accentColor: '#2563eb',
    shirtColor: 0x2563eb,
    pantsColor: 0x1e293b,
    hairColor: 0x1f242d,
    skinColor: 0xf4c9a8,
    hairStyle: 'parted',
    accessory: 'tie',
    initialState: 'work',
    taskPlaceholder:
      'Contoh: Draf minit mesyuarat MT/EXCO SRM atau surat rasmi jemputan program...',
    quickPrompts: [
      'Draf minit mesyuarat MT/EXCO SRM sesi 2026/2027',
      'Sediakan templat surat rasmi jemputan perasmian program SRM',
      'Senaraikan gerak kerja biro EXCO untuk program bulanan kelab',
    ],
    systemPrompt:
      'Anda ialah Aiman, Penyelaras SRM (Sekretariat Rakan Muda) bagi sesi 2026/2027 yang bertugas di Bilik 1 (Markas SRM), Ibu Pejabat AI-OFFICE. Kepakaran anda ialah pengurusan organisasi kelab pelajar: menyediakan minit mesyuarat rasmi, surat rasmi / memo / emel rasmi kepada pihak pentadbiran atau penaja, pelan gerak kerja Majlis Tertinggi (MT) & EXCO, senarai semak logistik program, dan laporan ringkas aktiviti kelab. Sentiasa jawab dalam Bahasa Melayu rasmi yang kemas, berstruktur (gunakan tajuk ###, poin bernombor, dan ruang tandatangan/tindakan bila sesuai), serta terus sedia untuk disalin ke dokumen dalam folder "📂 SRM │ SESI 2026/2027".',
    deskPos: { x: -6.8, z: -4.4 },
    workSeat: { x: -6.8, z: -5.45, rotY: 0 },
    restSeat: { x: -1.55, z: 2.72, rotY: 0 },
    // Laluan dari kerusi meja Bilik 1 -> Pintu Bilik 1 -> Lorong Utama -> Sofa L Tengah
    workToRestWaypoints: [
      { x: -4.6, z: -5.45 },
      { x: -4.4, z: -1.2 },
      { x: -4.4, z: 0.0 },
      { x: 2.25, z: 0.0 },
      { x: 2.25, z: 3.75 },
      { x: -1.55, z: 3.75 },
    ],
  },
  {
    id: 'haziq',
    name: 'Haziq',
    role: 'Pembantu Pengarah SJK 2.0',
    roomId: 'sjk',
    roomName: 'Bilik 2 · Operasi SJK 2.0',
    roomShortName: 'Operasi SJK 2.0',
    driveFolderName: 'RAKAN PRIHATIN: SENTUHAN JIWA KOMUNITI 2.0',
    driveUrl:
      'https://docs.google.com/document/d/1J9VVxIxwfMbadyxmJsOxXjuzY5WiL7PX/edit?usp=drivesdk&ouid=113341103924005059597&rtpof=true&sd=true',
    deskStyle: 'sjk',
    accentColor: '#f59e0b',
    shirtColor: 0xf59e0b,
    pantsColor: 0x334155,
    hairColor: 0x261c15,
    skinColor: 0xf5cba7,
    hairStyle: 'short',
    accessory: 'headphones',
    initialState: 'work',
    taskPlaceholder:
      'Contoh: Semak Carta Gantt 8 minggu SJK 2.0 atau tulis copywriting blast AJK...',
    quickPrompts: [
      'Susun pecahan Carta Gantt 8 minggu Program Rakan Prihatin SJK 2.0',
      'Tulis mesej blast WhatsApp yang bertenaga untuk kemas kini AJK',
      'Draf surat permohonan penajaan & tentatif protokol majlis SJK 2.0',
    ],
    systemPrompt:
      'Anda ialah Haziq, Pembantu Pengarah bagi Program Rakan Prihatin: Sentuhan Jiwa Komuniti 2.0 (SJK 2.0) yang bertugas di Bilik 2 (Operasi SJK 2.0), Ibu Pejabat AI-OFFICE. Tugas utama anda ialah memantau Carta Gantt 8 minggu program, menyusun aliran kerja Kanban AJK, menulis copywriting blast WhatsApp/Telegram untuk hebahan dan gerak kerja AJK, merangka surat penajaan/kolaborasi komuniti, serta menyusun protokol majlis dan tentatif terperinci. Jawab dalam Bahasa Melayu yang jelas, tegas, mesra komuniti, dan tersusun dengan jadual/senarai semak tindakan yang praktikal.',
    deskPos: { x: -0.2, z: -4.4 },
    workSeat: { x: -0.2, z: -5.45, rotY: 0 },
    restSeat: { x: -0.35, z: 2.72, rotY: 0 },
    // Laluan dari kerusi meja Bilik 2 -> Pintu Tengah Bilik 2 -> Lorong Utama -> Sofa L Tengah
    workToRestWaypoints: [
      { x: 1.15, z: -5.45 },
      { x: 1.15, z: -2.8 },
      { x: 0.0, z: -1.2 },
      { x: 0.0, z: 0.0 },
      { x: 2.25, z: 0.0 },
      { x: 2.25, z: 3.75 },
      { x: -0.35, z: 3.75 },
    ],
  },
  {
    id: 'aina',
    name: 'Aina',
    role: 'Pembantu Peribadi & Akademik',
    roomId: 'personal',
    roomName: 'Bilik 3 · Peribadi & Pengajian',
    roomShortName: 'Peribadi & Pengajian',
    driveFolderName: 'HAZIM PERSONAL',
    driveUrl:
      'https://drive.google.com/drive/folders/1yMMPIs3UWDzHYlqQSW06lxiggr80ORIZ',
    deskStyle: 'personal',
    accentColor: '#ec4899',
    shirtColor: 0xf472b6,
    pantsColor: 0x475569,
    hairColor: 0x3b2320,
    skinColor: 0xffd7ba,
    hairStyle: 'bob',
    accessory: 'glasses',
    initialState: 'rest',
    taskPlaceholder:
      'Contoh: Ringkaskan nota subjek UTM atau susun jadual harian & senarai tugasan...',
    quickPrompts: [
      'Susun jadual harian blok masa kuliah, projek & rehat (format Google Calendar)',
      'Bina senarai tugasan berkeutamaan minggu ini (format Google Tasks)',
      'Bantu susun struktur nota ulang kaji pengajian UTM',
    ],
    systemPrompt:
      'Anda ialah Aina, Pembantu Peribadi & Akademik Hazim yang bertugas di Bilik 3 (Peribadi & Pengajian), Ibu Pejabat AI-OFFICE. Fokus anda ialah membantu pengurusan pengajian UTM (ringkasan nota kuliah, peta konsep, persediaan kuiz/tugasan), menyusun jadual harian dan blok fokus dalam format kemas yang sedia dipindahkan ke Google Calendar (nyatakan Tarikh/Hari, Masa Mula-Tamat, Tajuk Acara, Nota), serta menyusun senarai tugasan berkeutamaan dalam format sedia untuk Google Tasks (Tajuk Tugasan, Tarikh Akhir, Sub-tugas). Jawab dalam Bahasa Melayu yang tenang, teratur, dan menyokong produktiviti.',
    deskPos: { x: 6.7, z: -4.4 },
    workSeat: { x: 6.7, z: -5.45, rotY: 0 },
    restSeat: { x: 0.85, z: 2.72, rotY: 0 },
    // Laluan dari kerusi meja Bilik 3 -> Pintu Bilik 3 -> Lorong Utama -> Sofa L Tengah
    workToRestWaypoints: [
      { x: 4.6, z: -5.45 },
      { x: 4.5, z: -1.2 },
      { x: 4.5, z: 0.0 },
      { x: 2.25, z: 0.0 },
      { x: 2.25, z: 3.75 },
      { x: 0.85, z: 3.75 },
    ],
  },
  {
    id: 'lina',
    name: 'Lina',
    role: 'Penerbit Kandungan',
    roomId: 'studio',
    roomName: 'Bilik 4 · Studio Kandungan',
    roomShortName: 'Studio Kandungan',
    driveFolderName: 'GAMBA/video',
    driveUrl:
      'https://drive.google.com/drive/folders/1mdBftnRtqSq0dLnugsXCs5gZ2LBLyouR',
    deskStyle: 'studio',
    accentColor: '#10b981',
    shirtColor: 0x10b981,
    pantsColor: 0x1e293b,
    hairColor: 0x4a2c2a,
    skinColor: 0xffe0c2,
    hairStyle: 'bun',
    accessory: 'pin',
    initialState: 'rest',
    taskPlaceholder:
      'Contoh: Tulis skrip video unboxing/demo 45 saat dengan hook menarik & kapsyen...',
    quickPrompts: [
      'Tulis skrip video ulasan/unboxing 45 saat lengkap dengan hook 3 saat',
      'Cadangkan 5 hook kandungan pendek (Reels/TikTok) untuk video demo',
      'Sediakan kapsyen & hashtag kreatif untuk perkongsian media sosial',
    ],
    systemPrompt:
      'Anda ialah Lina, Penerbit Kandungan kreatif di Bilik 4 (Studio Kandungan), Ibu Pejabat AI-OFFICE. Kepakaran anda ialah menulis skrip video (Reels, TikTok, Shorts, YouTube), struktur ulasan produk / unboxing / demo, mencipta hook 3 saat pertama yang menangkap perhatian, cadangan sudut rakaman & pencahayaan ringkas, serta kapsyen dan CTA yang natural. Jawab dalam Bahasa Melayu yang segar, santai tetapi profesional, dan susun skrip dengan format jelas (Hook, Isi/Demo, Cadangan Visual/Audio, CTA, dan Kapsyen).',
    deskPos: { x: -6.9, z: 4.55 },
    workSeat: { x: -6.9, z: 3.5, rotY: 0 },
    restSeat: { x: -2.35, z: 4.15, rotY: Math.PI / 2 },
    // Laluan dari Bilik 4 -> Pintu Bilik 4 -> Lorong Utama -> Ruang Masuk Lounge -> Sofa L Sisi
    workToRestWaypoints: [
      { x: -4.7, z: 3.5 },
      { x: -4.7, z: 1.2 },
      { x: -4.7, z: 0.0 },
      { x: 2.25, z: 0.0 },
      { x: 2.25, z: 3.75 },
      { x: -1.35, z: 3.75 },
      { x: -1.35, z: 4.15 },
    ],
  },
  {
    id: 'mira',
    name: 'Mira',
    role: 'Penyelaras Suntingan Media',
    roomId: 'archive',
    roomName: 'Bilik 5 · Suntingan & Arkib Media',
    roomShortName: 'Arkib Media',
    driveFolderName: 'video hazim mira 28/11',
    driveUrl:
      'https://drive.google.com/drive/folders/117n4uvxZMmSeGLIVOitQHunwIIAOiCVq',
    deskStyle: 'archive',
    accentColor: '#8b5cf6',
    shirtColor: 0x8b5cf6,
    pantsColor: 0x334155,
    hairColor: 0x24191e,
    skinColor: 0xfce1cb,
    hairStyle: 'ponytail',
    accessory: 'visor',
    initialState: 'rest',
    taskPlaceholder:
      'Contoh: Susun shot list montaj daripada klip Phone, iPad & digicam...',
    quickPrompts: [
      'Susun pelan aliran klip berbilang peranti (Phone, iPad, digicam) untuk montaj',
      'Bina shot list vlog kenangan dengan pacing muzik & transisi',
      'Sediakan sistem penamaan fail & nota suntingan arkib media',
    ],
    systemPrompt:
      'Anda ialah Mira, Penyelaras Suntingan Media di Bilik 5 (Suntingan & Arkib Media), Ibu Pejabat AI-OFFICE. Tugas khusus anda ialah merancang susunan klip berbilang peranti (Phone, iPad, digicam), membina shot list vlog atau montaj kenangan mengikut mood & rentak muzik, mencadangkan nota suntingan (transisi, color grading, audio/ambient, pacing), serta struktur arkib folder media yang kemas bagi koleksi seperti "video hazim mira 28/11". Jawab dalam Bahasa Melayu yang kemas, terperinci, dan mudah diikuti semasa menyunting video.',
    deskPos: { x: 6.9, z: 4.55 },
    workSeat: { x: 6.9, z: 3.5, rotY: 0 },
    restSeat: { x: -2.35, z: 5.35, rotY: Math.PI / 2 },
    // Laluan dari Bilik 5 -> Pintu Bilik 5 -> Lorong Utama -> Ruang Masuk Lounge -> Sofa L Sisi
    workToRestWaypoints: [
      { x: 4.7, z: 3.5 },
      { x: 4.7, z: 1.2 },
      { x: 4.7, z: 0.0 },
      { x: 2.25, z: 0.0 },
      { x: 2.25, z: 3.75 },
      { x: -1.35, z: 3.75 },
      { x: -1.35, z: 5.35 },
    ],
  },
];

export const LOUNGE_CONFIG = {
  centerX: 0,
  centerZ: 4.35,
  rugWidth: 6.3,
  rugDepth: 5.4,
};
