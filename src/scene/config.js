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
    accentColor: '#6E9C82',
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
      { x: 1.38, z: -5.45 },
      { x: 1.38, z: -2.8 },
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
    accentColor: '#6E9C82',
    shirtColor: 0x6e9c82,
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

/**
 * Palet Minimalis Premium Pastel Lembut untuk Bilik 3 (Personal).
 */
export const PERSONAL_PALETTE = {
  sage: 0x6e9c82,
  sageHex: '#6E9C82',
  sageDark: 0x3f5d4d,
  sageSoft: 0xcfe0d6,
  cream: 0xf5efe6,
  creamHex: '#F5EFE6',
  oak: 0xd8b892,
  oakHex: '#D8B892',
  gold: 0xd4af37,
  goldHex: '#D4AF37',
};

/**
 * Titik minat / aktiviti autonomi semasa Rehat (selamat melalui sistem waypoints lorong utama).
 * Setiap titik mempunyai `corridorPath` bermula dari lorong utama (z = 0.0) hingga ke lokasi berdiri.
 */
export const COMMON_ACTIVITY_SPOTS = [
  {
    id: 'lounge_water_cooler',
    label: 'Rehat · Minum Air',
    walkLabel: 'Ke Dispenser',
    sidebarDetail: 'Sedang berehat — mengambil air di dispenser lounge.',
    walkDetail: 'Sedang berjalan ke dispenser air di lounge...',
    pose: 'drink',
    position: { x: 2.15, z: 5.45, rotY: Math.PI / 2 },
    corridorPath: [
      { x: 2.25, z: 0.0 },
      { x: 2.25, z: 3.75 },
      { x: 2.15, z: 5.45 },
    ],
  },
];

export const ROOM_ACTIVITY_SPOTS = {
  aiman: [
    {
      id: 'srm_org_board',
      label: 'Rehat · Carta SRM',
      walkLabel: 'Ke Carta SRM',
      sidebarDetail: 'Sedang berehat — meninjau papan carta organisasi SRM.',
      walkDetail: 'Sedang berjalan meninjau papan carta organisasi SRM...',
      pose: 'inspect',
      position: { x: -6.7, z: -6.55, rotY: Math.PI },
      corridorPath: [
        { x: -4.4, z: 0.0 },
        { x: -4.4, z: -1.2 },
        { x: -4.6, z: -6.55 },
        { x: -6.7, z: -6.55 },
      ],
    },
    {
      id: 'srm_file_cabinet',
      label: 'Rehat · Fail SRM',
      walkLabel: 'Ke Kabinet Fail',
      sidebarDetail: 'Sedang berehat — menyemak kabinet fail rasmi SRM.',
      walkDetail: 'Sedang berjalan ke kabinet fail rasmi SRM...',
      pose: 'inspect',
      position: { x: -8.35, z: -4.75, rotY: -Math.PI / 2 },
      corridorPath: [
        { x: -4.4, z: 0.0 },
        { x: -4.4, z: -1.2 },
        { x: -4.6, z: -2.7 },
        { x: -8.35, z: -2.7 },
        { x: -8.35, z: -4.75 },
      ],
    },
  ],
  haziq: [
    {
      id: 'sjk_gantt_board',
      label: 'Rehat · Semak Gantt',
      walkLabel: 'Ke Carta Gantt',
      sidebarDetail: 'Sedang berehat — menyemak papan putih Carta Gantt SJK 2.0.',
      walkDetail: 'Sedang berjalan menyemak Carta Gantt SJK 2.0...',
      pose: 'inspect',
      position: { x: -0.1, z: -6.55, rotY: Math.PI },
      corridorPath: [
        { x: 0.0, z: 0.0 },
        { x: 0.0, z: -1.2 },
        { x: 1.38, z: -2.8 },
        { x: 1.38, z: -6.55 },
        { x: -0.1, z: -6.55 },
      ],
    },
    {
      id: 'sjk_logistics_table',
      label: 'Rehat · Logistik SJK',
      walkLabel: 'Ke Meja SJK',
      sidebarDetail: 'Sedang berehat — meneliti kotak fail & logistik SJK 2.0.',
      walkDetail: 'Sedang berjalan ke meja logistik SJK 2.0...',
      pose: 'inspect',
      position: { x: 2.45, z: -4.85, rotY: Math.PI },
      corridorPath: [
        { x: 0.0, z: 0.0 },
        { x: 0.0, z: -1.2 },
        { x: 1.38, z: -2.8 },
        { x: 2.45, z: -4.85 },
      ],
    },
  ],
  aina: [
    {
      id: 'personal_display_shelf',
      label: 'Rehat · Rak Koleksi',
      walkLabel: 'Ke Rak Koleksi',
      sidebarDetail: 'Sedang berehat — melihat rak pameran buku, manga & LEGO.',
      walkDetail: 'Sedang berjalan ke rak pameran koleksi Personal...',
      pose: 'inspect',
      position: { x: 8.38, z: -5.1, rotY: Math.PI / 2 },
      corridorPath: [
        { x: 4.5, z: 0.0 },
        { x: 4.5, z: -1.2 },
        { x: 4.6, z: -2.85 },
        { x: 8.38, z: -2.85 },
        { x: 8.38, z: -5.1 },
      ],
    },
    {
      id: 'personal_schedule_board',
      label: 'Rehat · Semak Jadual',
      walkLabel: 'Ke Papan Jadual',
      sidebarDetail: 'Sedang berehat — menyemak papan jadual mingguan Personal.',
      walkDetail: 'Sedang berjalan ke papan jadual Personal...',
      pose: 'inspect',
      position: { x: 5.35, z: -6.55, rotY: Math.PI },
      corridorPath: [
        { x: 4.5, z: 0.0 },
        { x: 4.5, z: -1.2 },
        { x: 4.6, z: -6.55 },
        { x: 5.35, z: -6.55 },
      ],
    },
  ],
  lina: [
    {
      id: 'studio_ring_light',
      label: 'Rehat · Tinjau Studio',
      walkLabel: 'Ke Ring Light',
      sidebarDetail: 'Sedang berehat — memeriksa pencahayaan ring light Studio.',
      walkDetail: 'Sedang berjalan memeriksa ring light di Studio...',
      pose: 'inspect',
      position: { x: -4.65, z: 4.95, rotY: -0.55 },
      corridorPath: [
        { x: -4.7, z: 0.0 },
        { x: -4.7, z: 1.2 },
        { x: -4.65, z: 4.95 },
      ],
    },
    {
      id: 'studio_tripod',
      label: 'Rehat · Semak Tripod',
      walkLabel: 'Ke Tripod',
      sidebarDetail: 'Sedang berehat — melaras sudut tripod kamera di Studio.',
      walkDetail: 'Sedang berjalan ke tripod kamera di Studio...',
      pose: 'inspect',
      position: { x: -6.05, z: 6.55, rotY: -1.69 },
      corridorPath: [
        { x: -4.7, z: 0.0 },
        { x: -4.7, z: 1.2 },
        { x: -4.45, z: 4.95 },
        { x: -4.45, z: 6.55 },
        { x: -6.05, z: 6.55 },
      ],
    },
  ],
  mira: [
    {
      id: 'archive_preview_screen',
      label: 'Rehat · Tonton Skrin',
      walkLabel: 'Ke Skrin Media',
      sidebarDetail: 'Sedang berehat — menonton pratonton pada skrin besar Media.',
      walkDetail: 'Sedang berjalan ke skrin tontonan besar Arkib Media...',
      pose: 'inspect',
      position: { x: 8.05, z: 2.95, rotY: Math.PI },
      corridorPath: [
        { x: 4.7, z: 0.0 },
        { x: 4.7, z: 1.2 },
        { x: 5.1, z: 2.85 },
        { x: 8.05, z: 2.95 },
      ],
    },
    {
      id: 'archive_storage_rack',
      label: 'Rehat · Semak Arkib',
      walkLabel: 'Ke Rak Arkib',
      sidebarDetail: 'Sedang berehat — menyemak susunan rak arkib media.',
      walkDetail: 'Sedang berjalan ke rak arkib media...',
      pose: 'inspect',
      position: { x: 8.55, z: 4.95, rotY: Math.PI / 2 },
      corridorPath: [
        { x: 4.7, z: 0.0 },
        { x: 4.7, z: 1.2 },
        { x: 5.1, z: 2.85 },
        { x: 8.55, z: 2.85 },
        { x: 8.55, z: 4.95 },
      ],
    },
  ],
};
