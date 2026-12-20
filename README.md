# FINDIT

Sistem Informasi Pelaporan Barang Hilang dan Temuan Berbasis Website.

## Teknologi
- Frontend: Vue 3 + Vite
- Backend: Hono + Cloudflare Workers
- Styling: CSS murni

## Struktur
- `frontend/`: aplikasi Vue 3
- `backend/`: API Hono

## Menjalankan proyek

### Backend
```bash
cd backend
npm install
npm run dev
```
Backend berjalan di `http://localhost:8787`.

### Frontend
Buka terminal baru:
```bash
cd frontend
npm install
npm run dev
```
Frontend berjalan di alamat yang ditampilkan Vite (biasanya `http://localhost:5173`).

Frontend menggunakan proxy Vite untuk meneruskan permintaan `/api` ke backend.
