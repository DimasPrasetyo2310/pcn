# Peta file per project

Halaman web tetap di `public/` agar alamat link tim tidak berubah.

## Monitoring (termasuk YTD)
- Halaman: `public/monitoring.html`, `public/ytd.html`
- Skrip & gaya: `public/js/monitoring.js`, `mtd_ppt.js`, `ytd.js`, `ytd_ppt.js`, `salesync.js`, `deck_icons.js`, `public/ytd_ppt.css`, `public/deck_anim.css`
- SQL: `supabase/monitoring/`

## Salesperson
- Halaman: `public/dashboard.html`, `public/salesperson.html`
- Halaman dengan project Supabase terpisah: `public/salesperson-app/`
- Skrip: `public/js/dashboard.js`, `salesperson.js`, `salin_data.js`, `shot.js`
- SQL: `supabase/salesperson/`

## Bersama
- Halaman: `public/index.html`, `public/login.html`, `public/config.js`
- Skrip: `public/js/` selain yang disebut di atas
- SQL: `supabase/bersama/` (akun, login, keamanan, lisensi store, popup brand yang dipakai keduanya, catatan penghapusan Follow Up)
