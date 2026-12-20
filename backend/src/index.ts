import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Report = {
  id: number
  namaBarang: string
  jenis: 'Hilang' | 'Temuan'
  lokasi: string
  status: string
}

const app = new Hono()

app.use('/api/*', cors())

const sampleReports: Report[] = [
  { id: 1, namaBarang: 'Dompet hitam', jenis: 'Hilang', lokasi: 'Area perpustakaan', status: 'Menunggu verifikasi' },
  { id: 2, namaBarang: 'Botol minum biru', jenis: 'Temuan', lokasi: 'Gedung kelas', status: 'Terverifikasi' },
  { id: 3, namaBarang: 'Kunci motor', jenis: 'Temuan', lokasi: 'Area parkir', status: 'Terverifikasi' }
]

app.get('/', (c) => c.json({ message: 'FINDIT API aktif' }))

app.get('/api/testing', (c) => {
  return c.json({
    success: true,
    message: 'Koneksi frontend dan backend FINDIT berhasil.',
    sampleReports
  })
})

app.get('/api/laporan', (c) => {
  return c.json({ success: true, data: sampleReports })
})

// Endpoint latihan awal; data ruangan hanya untuk pengujian API.
app.get('/api/ruangan', (c) => {
  return c.json({
    success: true,
    data: [
      { id: 1, nama: 'Laboratorium Komputer', kapasitas: 30 },
      { id: 2, nama: 'Ruang Kelas A', kapasitas: 25 }
    ]
  })
})

export default app
