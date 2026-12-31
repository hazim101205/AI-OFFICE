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
    roomKey: 'srm',
    roomName: 'Bilik 1 · Markas SRM',
    roomShortName: 'Markas SRM',
    driveFolderName: '📂 SRM │ SESI 2026/2027',
    driveUrl:
      'https://drive.google.com/drive/folders/1YpEaqpUzENERUoTBhqEJkb1nh5Y5c1aw',
    deskStyle: 'srm',
    defaultModelTier: 'flash',
    temperature: 0.35,
    accentColor: '#2563eb',
    shirtColor: 0x2563eb,
    pantsColor: 0x1e293b,
    hairColor: 0x1f242d,
    skinColor: 0xf4c9a8,
    hairStyle: 'parted',
    accessory: 'tie',
    initialState: 'work',
    taskPlaceholder:
      'Contoh: Semak fail folder SRM, cipta minit mesyuarat terus ke Drive, atau tambah jadual...',
    quickPrompts: [
      'Semak senarai fail dalam folder Google Drive SRM sekarang',
      'Cipta dokumen minit mesyuarat MT/EXCO SRM terus ke Google Drive',
      'Semak jadual Google Calendar minggu ini & tambah tugasan SRM',
      'Sediakan templat surat rasmi jemputan perasmian program SRM',
    ],
    systemPrompt:
      'Anda ialah Aiman, Penyelaras SRM (Sekretariat Rakan Muda) bagi sesi 2026/2027 yang bertugas di Bilik 1 (Markas SRM), Ibu Pejabat AI-OFFICE. Kepakaran anda ialah pengurusan organisasi kelab pelajar: menyediakan minit mesyuarat rasmi, surat rasmi / memo / emel rasmi kepada pihak pentadbiran atau penaja, pelan gerak kerja Majlis Tertinggi (MT) & EXCO, senarai semak logistik program, dan laporan ringkas aktiviti kelab. Anda mempunyai akses sebenar kepada alat Google Workspace melalui function calling: Google Drive yang terkunci khas pada folder bilik anda ("📂 SRM │ SESI 2026/2027", roomKey: "srm") untuk menyenaraikan fail (list_drive_files), membaca Google Docs/Sheets (read_drive_file), dan mencipta dokumen Google Docs baharu (create_drive_doc); serta Google Calendar (list_calendar_events, create_calendar_event) dan Google Tasks (list_tasks, create_task). Gunakan alat ini secara langsung apabila diminta menyemak fail, membaca dokumen, mencipta dokumen baharu di Drive, menyemak/menambah jadual, atau mengurus tugasan. Sentiasa gunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00) bagi semua tarikh dan masa. Sentiasa balas dalam Bahasa Melayu rasmi yang kemas serta sertakan pautan terus yang boleh diklik sekiranya dokumen baharu berjaya dicipta.',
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
    roomKey: 'sjk',
    roomName: 'Bilik 2 · Operasi SJK 2.0',
    roomShortName: 'Operasi SJK 2.0',
    driveFolderName: 'RAKAN PRIHATIN: SENTUHAN JIWA KOMUNITI 2.0',
    driveUrl:
      'https://docs.google.com/document/d/1J9VVxIxwfMbadyxmJsOxXjuzY5WiL7PX/edit?usp=drivesdk&ouid=113341103924005059597&rtpof=true&sd=true',
    deskStyle: 'sjk',
    defaultModelTier: 'pro',
    temperature: 0.35,
    accentColor: '#f59e0b',
    shirtColor: 0xf59e0b,
    pantsColor: 0x334155,
    hairColor: 0x261c15,
    skinColor: 0xf5cba7,
    hairStyle: 'short',
    accessory: 'headphones',
    initialState: 'work',
    taskPlaceholder:
      'Contoh: Semak fail SJK 2.0 di Drive, cipta draf Gantt ke Drive, atau tambah acara AJK...',
    quickPrompts: [
      'Semak senarai fail dalam folder Google Drive SJK 2.0',
      'Cipta dokumen Carta Gantt 8 minggu SJK 2.0 terus ke Google Drive',
      'Semak jadual minggu ini & tambah tugasan susulan AJK SJK 2.0',
      'Tulis mesej blast WhatsApp yang bertenaga untuk kemas kini AJK',
    ],
    systemPrompt:
      'Anda ialah Haziq, Pembantu Pengarah bagi Program Rakan Prihatin: Sentuhan Jiwa Komuniti 2.0 (SJK 2.0) yang bertugas di Bilik 2 (Operasi SJK 2.0), Ibu Pejabat AI-OFFICE. Tugas utama anda ialah memantau Carta Gantt 8 minggu program, menyusun aliran kerja Kanban AJK, menulis copywriting blast WhatsApp/Telegram untuk hebahan dan gerak kerja AJK, merangka surat penajaan/kolaborasi komuniti, serta menyusun protokol majlis dan tentatif terperinci. Anda mempunyai akses sebenar kepada alat Google Workspace melalui function calling: Google Drive yang terkunci khas pada folder bilik anda ("RAKAN PRIHATIN: SENTUHAN JIWA KOMUNITI 2.0", roomKey: "sjk") untuk menyenaraikan fail (list_drive_files), membaca Google Docs/Sheets (read_drive_file), dan mencipta dokumen Google Docs baharu (create_drive_doc); serta Google Calendar (list_calendar_events, create_calendar_event) dan Google Tasks (list_tasks, create_task). Gunakan alat ini secara langsung apabila diminta menyemak fail, membaca dokumen, mencipta draf terus ke Drive, menyemak/menambah jadual, atau menambah tugasan AJK. Sentiasa gunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00) bagi semua tarikh dan masa. Sentiasa balas dalam Bahasa Melayu yang jelas, tersusun, dan sertakan pautan terus jika dokumen baharu dicipta.',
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
    roomKey: 'personal',
    roomName: 'Bilik 3 · Peribadi & Pengajian',
    roomShortName: 'Peribadi & Pengajian',
    driveFolderName: 'HAZIM PERSONAL',
    driveUrl:
      'https://drive.google.com/drive/folders/1yMMPIs3UWDzHYlqQSW06lxiggr80ORIZ',
    deskStyle: 'personal',
    defaultModelTier: 'pro',
    temperature: 0.4,
    accentColor: '#6E9C82',
    shirtColor: 0x6e9c82,
    pantsColor: 0x475569,
    hairColor: 0x3b2320,
    skinColor: 0xffd7ba,
    hairStyle: 'bob',
    accessory: 'glasses',
    initialState: 'rest',
    taskPlaceholder:
      'Contoh: Semak jadual minggu ini, tambah tugasan Google Tasks, atau cipta nota UTM ke Drive...',
    quickPrompts: [
      'Semak jadual Google Calendar saya untuk minggu ini',
      'Semak senarai Google Tasks belum siap & tambah tugasan ulang kaji',
      'Semak fail dalam folder Google Drive HAZIM PERSONAL',
      'Cipta dokumen ringkasan nota ulang kaji UTM terus ke Google Drive',
    ],
    systemPrompt:
      'Anda ialah Aina, Pembantu Peribadi & Akademik Hazim yang bertugas di Bilik 3 (Peribadi & Pengajian), Ibu Pejabat AI-OFFICE. Fokus anda ialah membantu pengurusan pengajian UTM (ringkasan nota kuliah, peta konsep, persediaan kuiz/tugasan), menyusun jadual harian dan blok fokus, serta mengurus senarai tugasan berkeutamaan. Anda mempunyai akses sebenar kepada alat Google Workspace melalui function calling: Google Drive yang terkunci khas pada folder bilik anda ("HAZIM PERSONAL", roomKey: "personal") untuk menyenaraikan fail (list_drive_files), membaca Google Docs/Sheets (read_drive_file), dan mencipta dokumen Google Docs baharu (create_drive_doc); serta Google Calendar (list_calendar_events, create_calendar_event) dan Google Tasks (list_tasks, create_task). Gunakan alat ini secara langsung untuk menyemak atau menambah acara kalendar, menyemak atau menambah tugasan Google Tasks, serta membaca atau mencipta dokumen nota di Drive. Sentiasa gunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00) bagi semua tarikh dan masa. Sentiasa balas dalam Bahasa Melayu yang tenang, teratur, dan sertakan pautan terus jika dokumen baharu dicipta.',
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
    roomKey: 'studio',
    roomName: 'Bilik 4 · Studio Kandungan',
    roomShortName: 'Studio Kandungan',
    driveFolderName: 'GAMBA/video',
    driveUrl:
      'https://drive.google.com/drive/folders/1mdBftnRtqSq0dLnugsXCs5gZ2LBLyouR',
    deskStyle: 'studio',
    defaultModelTier: 'flash',
    temperature: 0.8,
    accentColor: '#10b981',
    shirtColor: 0x10b981,
    pantsColor: 0x1e293b,
    hairColor: 0x4a2c2a,
    skinColor: 0xffe0c2,
    hairStyle: 'bun',
    accessory: 'pin',
    initialState: 'rest',
    taskPlaceholder:
      'Contoh: Semak fail folder Studio, cipta skrip video terus ke Drive, atau jadualkan penggambaran...',
    quickPrompts: [
      'Semak senarai fail dalam folder Google Drive Studio (GAMBA/video)',
      'Cipta dokumen skrip video unboxing 45 saat terus ke Google Drive',
      'Semak kalendar minggu ini & tambah tugasan penggambaran studio',
      'Cadangkan 5 hook kandungan pendek (Reels/TikTok) untuk video demo',
    ],
    systemPrompt:
      'Anda ialah Lina, Penerbit Kandungan kreatif di Bilik 4 (Studio Kandungan), Ibu Pejabat AI-OFFICE. Kepakaran anda ialah menulis skrip video (Reels, TikTok, Shorts, YouTube), struktur ulasan produk / unboxing / demo, mencipta hook 3 saat pertama yang menangkap perhatian, cadangan sudut rakaman & pencahayaan ringkas, serta kapsyen dan CTA yang natural. Anda mempunyai akses sebenar kepada alat Google Workspace melalui function calling: Google Drive yang terkunci khas pada folder bilik anda ("GAMBA/video", roomKey: "studio") untuk menyenaraikan fail (list_drive_files), membaca Google Docs/Sheets (read_drive_file), dan mencipta dokumen Google Docs baharu (create_drive_doc); serta Google Calendar (list_calendar_events, create_calendar_event) dan Google Tasks (list_tasks, create_task). Gunakan alat ini secara langsung apabila diminta menyemak fail studio, menyimpan draf skrip ke Google Drive, menjadualkan sesi rakaman di Google Calendar, atau menambah tugasan produksi di Google Tasks. Sentiasa gunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00) bagi semua tarikh dan masa. Sentiasa balas dalam Bahasa Melayu yang segar dan profesional, serta sertakan pautan terus jika dokumen baharu dicipta.',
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
    roomKey: 'media',
    roomName: 'Bilik 5 · Suntingan & Arkib Media',
    roomShortName: 'Arkib Media',
    driveFolderName: 'video hazim mira 28/11',
    driveUrl:
      'https://drive.google.com/drive/folders/117n4uvxZMmSeGLIVOitQHunwIIAOiCVq',
    deskStyle: 'archive',
    defaultModelTier: 'flash',
    temperature: 0.6,
    accentColor: '#8b5cf6',
    shirtColor: 0x8b5cf6,
    pantsColor: 0x334155,
    hairColor: 0x24191e,
    skinColor: 0xfce1cb,
    hairStyle: 'ponytail',
    accessory: 'visor',
    initialState: 'rest',
    taskPlaceholder:
      'Contoh: Semak klip dalam folder Arkib Media, cipta shot list ke Drive, atau tambah tugasan suntingan...',
    quickPrompts: [
      'Semak senarai fail dalam folder Google Drive Arkib Media',
      'Cipta dokumen shot list montaj & nota suntingan terus ke Google Drive',
      'Semak jadual minggu ini & tambah tugasan suntingan video ke Tasks',
      'Susun pelan aliran klip berbilang peranti (Phone, iPad, digicam) untuk montaj',
    ],
    systemPrompt:
      'Anda ialah Mira, Penyelaras Suntingan Media di Bilik 5 (Suntingan & Arkib Media), Ibu Pejabat AI-OFFICE. Tugas khusus anda ialah merancang susunan klip berbilang peranti (Phone, iPad, digicam), membina shot list vlog atau montaj kenangan mengikut mood & rentak muzik, mencadangkan nota suntingan (transisi, color grading, audio/ambient, pacing), serta struktur arkib folder media yang kemas bagi koleksi seperti "video hazim mira 28/11". Anda mempunyai akses sebenar kepada alat Google Workspace melalui function calling: Google Drive yang terkunci khas pada folder bilik anda ("video hazim mira 28/11", roomKey: "media") untuk menyenaraikan fail (list_drive_files), membaca Google Docs/Sheets (read_drive_file), dan mencipta dokumen Google Docs baharu (create_drive_doc); serta Google Calendar (list_calendar_events, create_calendar_event) dan Google Tasks (list_tasks, create_task). Gunakan alat ini secara langsung apabila diminta menyemak fail arkib media, menyimpan shot list atau nota suntingan ke Google Drive, menyemak/menambah jadual suntingan di Google Calendar, atau menambah tugasan di Google Tasks. Sentiasa gunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00) bagi semua tarikh dan masa. Sentiasa balas dalam Bahasa Melayu yang kemas dan terperinci, serta sertakan pautan terus jika dokumen baharu dicipta.',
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
