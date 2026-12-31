# Pelan Projek: AI-OFFICE
- Stack: Vite + Vanilla JavaScript + Three.js + Netlify Functions
- Fasa 1: Bilik pejabat isometrik 3D, meja, sofa, 3 karakter, dan butang simulasi Kerja/Rehat.[x]
- Fasa 2: Fungsi klik karakter (Raycaster) untuk buka panel tugas & kotak input arahan.[x]
- Fasa 3: Sambung ke AI API (Gemini API / webhook) supaya karakter bergerak automatik ikut status proses.[x]
- Fasa 4: Persediaan deployment Netlify (`netlify.toml`, serverless function `netlify/functions/gemini.js`, mod produksi/pembangunan pada `src/services/aiService.js`) serta penambahbaikan antaramuka responsif mesra telefon.[x]
- Fasa 5: Naik taraf kepada Ibu Pejabat AI 5-Bilik + Zon Rehat Tengah (dinding pemisah kaca separuh tinggi, 5 bilik bertema SRM / SJK 2.0 / Personal / Studio / Arkib Media + Lounge Sofa L), 5 Staf AI khusus (Aiman, Haziq, Aina, Lina, Mira) dengan sistem waypoints lorong utama, Bar Navigasi Bilik dengan peluncuran kamera isometrik lancar, serta pautan Google Drive & paparan Markdown selamat dalam panel sisi.[x]
- Fasa 6: Integrasi Google Drive, Calendar & Tasks melalui Gemini Function Calling (`netlify/functions/gemini.js` dengan 7 alat Workspace & gelung panggilan fungsi sehingga 4 pusingan ke Apps Script Bridge), peta `roomKey` 5 staf & zon waktu Malaysia (+08:00), penghantaran konteks bilik/masa dari `src/services/aiService.js`, paparan lencana tindakan (`actionsExecuted`), pautan Markdown/URL boleh klik selamat, dan arahan pantas Workspace dalam panel sisi.[x]
