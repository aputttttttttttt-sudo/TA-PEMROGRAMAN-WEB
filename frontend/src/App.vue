<script setup>
import { onMounted, ref } from 'vue'

const status = ref('Menghubungkan ke server...')
const serverMessage = ref('')
const reports = ref([])

onMounted(async () => {
  try {
    const response = await fetch('/api/testing')
    if (!response.ok) throw new Error('Server memberikan respons yang tidak berhasil')
    const data = await response.json()
    status.value = 'Backend terhubung'
    serverMessage.value = data.message
    reports.value = data.sampleReports ?? []
  } catch (error) {
    status.value = 'Backend belum terhubung'
    serverMessage.value = 'Jalankan server backend pada port 8787, lalu muat ulang halaman.'
    console.error(error)
  }
})
</script>

<template>
  <main class="page">
    <header class="topbar">
      <a class="brand" href="/">FINDIT<span>.</span></a>
      <span class="tagline">Temukan. Laporkan. Bantu sesama.</span>
    </header>

    <section class="hero">
      <p class="eyebrow">SISTEM INFORMASI BARANG HILANG & TEMUAN</p>
      <h1>Barang hilang?<br /><span>Mari temukan bersama.</span></h1>
      <p class="intro">FINDIT membantu pengguna melaporkan barang hilang dan barang temuan melalui satu platform.</p>
      <div class="actions">
        <button type="button" @click="status = 'Fitur laporan akan dibuat pada tahap berikutnya.'">Laporkan Barang</button>
        <a href="#laporan">Lihat Laporan Contoh</a>
      </div>
    </section>

    <section class="connection" aria-live="polite">
      <span class="dot" :class="{ online: status === 'Backend terhubung' }"></span>
      <div><strong>{{ status }}</strong><p>{{ serverMessage }}</p></div>
    </section>

    <section id="laporan" class="reports">
      <div class="section-heading">
        <div><p class="eyebrow">DATA UJI COBA</p><h2>Contoh laporan</h2></div>
        <span class="count">{{ reports.length }} laporan</span>
      </div>
      <article v-for="report in reports" :key="report.id" class="report-card">
        <div class="report-icon">⌕</div>
        <div><strong>{{ report.namaBarang }}</strong><p>{{ report.lokasi }} · {{ report.jenis }}</p></div>
        <span class="state">{{ report.status }}</span>
      </article>
      <p v-if="reports.length === 0" class="empty">Data contoh akan tampil setelah backend berhasil terhubung.</p>
    </section>

    <footer>© 2026 FINDIT · Proyek Tugas Akhir</footer>
  </main>
</template>
