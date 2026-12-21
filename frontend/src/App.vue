
<script setup>
import { onMounted, ref } from 'vue'

const status = ref('Menghubungkan ke server...')
const serverMessage = ref('')

const categories = ref([])
const reports = ref([])
const myReports = ref([])

const token = ref('')
const currentUser = ref(null)

const authMode = ref('login')
const showAuth = ref(false)
const showReportForm = ref(false)

const authForm = ref({
  nama: '',
  email: '',
  password: ''
})

const reportForm = ref({
  kategoriId: '',
  judul: '',
  deskripsi: '',
  jenis: 'hilang',
  lokasi: '',
  tanggalKejadian: ''
})

const loading = ref(false)
const message = ref('')
const errorMessage = ref('')

async function apiRequest(url, options = {}, authenticated = false) {
  const headers = {
    ...(options.headers || {})
  }

  if (options.body) {
    headers['Content-Type'] = 'application/json'
  }

  if (authenticated && token.value) {
    headers.Authorization = `Bearer ${token.value}`
  }

  const response = await fetch(url, {
    ...options,
    headers
  })

  const result = await response.json()

  if (!response.ok || result.success === false) {
    throw new Error(result.message || 'Terjadi kesalahan pada server.')
  }

  return result
}

async function loadCategories() {
  const result = await apiRequest('/api/kategori')
  categories.value = result.data || []
}

async function loadPublicReports() {
  const result = await apiRequest('/api/laporan')
  reports.value = result.data || []
}

async function loadMyReports() {
  if (!token.value) return

  const result = await apiRequest('/api/laporan/saya', {}, true)
  myReports.value = result.data || []
}

async function checkBackend() {
  try {
    await loadCategories()
    await loadPublicReports()

    status.value = 'Backend terhubung'
    serverMessage.value =
      'FINDIT berhasil terhubung dengan backend Hono dan database D1.'
  } catch (error) {
    status.value = 'Backend belum terhubung'
    serverMessage.value = error.message
    console.error(error)
  }
}

async function register() {
  message.value = ''
  errorMessage.value = ''

  if (!authForm.value.nama || !authForm.value.email || !authForm.value.password) {
    errorMessage.value = 'Semua kolom registrasi wajib diisi.'
    return
  }

  loading.value = true

  try {
    const result = await apiRequest('/api/register', {
      method: 'POST',
      body: JSON.stringify(authForm.value)
    })

    message.value = result.message || 'Registrasi berhasil. Silakan login.'
    authMode.value = 'login'
    authForm.value.password = ''
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    loading.value = false
  }
}

async function login() {
  message.value = ''
  errorMessage.value = ''
  loading.value = true

  try {
    const result = await apiRequest('/api/login', {
      method: 'POST',
      body: JSON.stringify({
        email: authForm.value.email,
        password: authForm.value.password
      })
    })

    if (!result.token) {
      throw new Error('Token login tidak ditemukan dari server.')
    }

    token.value = result.token

    const profile = await apiRequest('/api/profile', {}, true)
    currentUser.value = profile.data

    await loadMyReports()

    message.value = `Selamat datang, ${currentUser.value.nama}.`
    showAuth.value = false
    authForm.value.password = ''
  } catch (error) {
    token.value = ''
    currentUser.value = null
    errorMessage.value = error.message
  } finally {
    loading.value = false
  }
}

function logout() {
  token.value = ''
  currentUser.value = null
  myReports.value = []
  showReportForm.value = false
  message.value = 'Kamu berhasil keluar dari akun.'
  errorMessage.value = ''
}

async function submitReport() {
  message.value = ''
  errorMessage.value = ''

  if (!token.value) {
    errorMessage.value = 'Silakan login terlebih dahulu.'
    showAuth.value = true
    return
  }

  loading.value = true

  try {
    const payload = {
      kategoriId: Number(reportForm.value.kategoriId),
      judul: reportForm.value.judul,
      deskripsi: reportForm.value.deskripsi,
      jenis: reportForm.value.jenis,
      lokasi: reportForm.value.lokasi,
      tanggalKejadian: reportForm.value.tanggalKejadian
    }

    const result = await apiRequest('/api/laporan', {
      method: 'POST',
      body: JSON.stringify(payload)
    }, true)

    message.value = result.message || 'Laporan berhasil ditambahkan.'
    showReportForm.value = false

    reportForm.value = {
      kategoriId: '',
      judul: '',
      deskripsi: '',
      jenis: 'hilang',
      lokasi: '',
      tanggalKejadian: ''
    }

    await loadMyReports()
    await loadPublicReports()
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    loading.value = false
  }
}

function openReportForm() {
  if (!token.value) {
    showAuth.value = true
    authMode.value = 'login'
    errorMessage.value = 'Login terlebih dahulu untuk membuat laporan.'
    return
  }

  showReportForm.value = !showReportForm.value
  showAuth.value = false
  message.value = ''
  errorMessage.value = ''
}

function formatDate(date) {
  if (!date) return '-'

  return new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })
}

onMounted(checkBackend)
</script>

<template>
  <main class="page">
    <header class="topbar">
      <a class="brand" href="#">FINDIT<span>.</span></a>
      <span class="tagline">Temukan. Laporkan. Bantu sesama.</span>

      <div class="account-actions">
        <template v-if="currentUser">
          <span class="user-name">{{ currentUser.nama }}</span>
          <button class="button-outline small-button" @click="logout">
            Keluar
          </button>
        </template>
        <template v-else>
          <button class="button-outline small-button" @click="showAuth = true">
            Login
          </button>
          <button class="small-button" @click="authMode = 'register'; showAuth = true">
            Daftar
          </button>
        </template>
      </div>
    </header>

    <section class="hero">
      <p class="eyebrow">SISTEM INFORMASI BARANG HILANG & TEMUAN</p>
      <h1>Barang hilang?<br /><span>Mari temukan bersama.</span></h1>
      <p class="intro">
        FINDIT membantu pengguna melaporkan barang hilang dan barang temuan
        melalui satu platform yang mudah digunakan.
      </p>

      <div class="actions">
        <button @click="openReportForm">Laporkan Barang</button>
        <a href="#laporan">Lihat Laporan</a>
      </div>
    </section>

    <section class="connection" aria-live="polite">
      <span class="dot" :class="{ online: status === 'Backend terhubung' }"></span>
      <div>
        <strong>{{ status }}</strong>
        <p>{{ serverMessage }}</p>
      </div>
    </section>

    <div v-if="message" class="alert success-alert" role="status">
      {{ message }}
    </div>

    <div v-if="errorMessage" class="alert error-alert" role="alert">
      {{ errorMessage }}
    </div>

    <!-- FORM LOGIN DAN REGISTRASI -->
    <section v-if="showAuth" class="form-section">
      <div class="form-heading">
        <div>
          <p class="eyebrow">AKUN FINDIT</p>
          <h2>{{ authMode === 'login' ? 'Login pengguna' : 'Buat akun baru' }}</h2>
        </div>
        <button class="close-button" @click="showAuth = false">Tutup</button>
      </div>

      <form @submit.prevent="authMode === 'login' ? login() : register()">
        <div v-if="authMode === 'register'" class="field">
          <label>Nama lengkap</label>
          <input v-model="authForm.nama" type="text" placeholder="Masukkan nama lengkap" required />
        </div>

        <div class="field">
          <label>Email</label>
          <input v-model="authForm.email" type="email" placeholder="nama@email.com" required />
        </div>

        <div class="field">
          <label>Password</label>
          <input v-model="authForm.password" type="password" placeholder="Minimal 8 karakter" minlength="8" required />
        </div>

        <button type="submit" :disabled="loading">
          {{ loading ? 'Memproses...' : authMode === 'login' ? 'Login' : 'Daftar Sekarang' }}
        </button>
      </form>

      <p class="switch-auth">
        {{ authMode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?' }}
        <button
          class="text-button"
          type="button"
          @click="authMode = authMode === 'login' ? 'register' : 'login'; errorMessage = ''; message = ''"
        >
          {{ authMode === 'login' ? 'Daftar di sini' : 'Login di sini' }}
        </button>
      </p>
    </section>

    <!-- FORM TAMBAH LAPORAN -->
    <section v-if="showReportForm" class="form-section">
      <div class="form-heading">
        <div>
          <p class="eyebrow">LAPORAN BARANG</p>
          <h2>Tambah laporan baru</h2>
        </div>
        <button class="close-button" @click="showReportForm = false">Tutup</button>
      </div>

      <form @submit.prevent="submitReport">
        <div class="field">
          <label>Jenis laporan</label>
          <select v-model="reportForm.jenis" required>
            <option value="hilang">Barang hilang</option>
            <option value="temuan">Barang temuan</option>
          </select>
        </div>

        <div class="field">
          <label>Kategori barang</label>
          <select v-model="reportForm.kategoriId" required>
            <option value="" disabled>Pilih kategori</option>
            <option v-for="category in categories" :key="category.id" :value="category.id">
              {{ category.nama }}
            </option>
          </select>
        </div>

        <div class="field">
          <label>Nama barang / judul laporan</label>
          <input v-model="reportForm.judul" type="text" placeholder="Contoh: HP Samsung warna hitam" required />
        </div>

        <div class="field">
          <label>Deskripsi barang</label>
          <textarea v-model="reportForm.deskripsi" rows="4" placeholder="Jelaskan ciri-ciri barang..." required></textarea>
        </div>

        <div class="field">
          <label>Lokasi kejadian</label>
          <input v-model="reportForm.lokasi" type="text" placeholder="Contoh: Area kampus" required />
        </div>

        <div class="field">
          <label>Tanggal kejadian</label>
          <input v-model="reportForm.tanggalKejadian" type="date" required />
        </div>

        <button type="submit" :disabled="loading || categories.length === 0">
          {{ loading ? 'Mengirim...' : 'Kirim Laporan' }}
        </button>
      </form>

      <p class="form-note">
        Laporan baru akan berstatus menunggu dan perlu diverifikasi admin.
      </p>
    </section>

    <!-- LAPORAN MILIK PENGGUNA -->
    <section v-if="currentUser" class="reports">
      <div class="section-heading">
        <div>
          <p class="eyebrow">AKUN SAYA</p>
          <h2>Laporan saya</h2>
        </div>
        <span class="count">{{ myReports.length }} laporan</span>
      </div>

      <article v-for="report in myReports" :key="report.id" class="report-card">
        <div class="report-icon">
          {{ report.jenis === 'hilang' ? 'H' : 'T' }}
        </div>
        <div class="report-info">
          <strong>{{ report.judul }}</strong>
          <p>{{ report.lokasi }} · {{ report.jenis }}</p>
          <p>{{ formatDate(report.tanggalKejadian) }}</p>
        </div>
        <span class="state" :class="report.status">
          {{ report.status }}
        </span>
      </article>

      <p v-if="myReports.length === 0" class="empty">
        Kamu belum membuat laporan.
      </p>
    </section>

    <!-- LAPORAN PUBLIK -->
    <section id="laporan" class="reports">
      <div class="section-heading">
        <div>
          <p class="eyebrow">LAPORAN TERVERIFIKASI</p>
          <h2>Daftar laporan publik</h2>
        </div>
        <span class="count">{{ reports.length }} laporan</span>
      </div>

      <article v-for="report in reports" :key="report.id" class="report-card">
        <div class="report-icon">
          {{ report.jenis === 'hilang' ? 'H' : 'T' }}
        </div>
        <div class="report-info">
          <strong>{{ report.judul }}</strong>
          <p>{{ report.lokasi }} · {{ report.jenis }}</p>
          <p>{{ formatDate(report.tanggalKejadian) }}</p>
        </div>
        <span class="state disetujui">Disetujui</span>
      </article>

      <p v-if="reports.length === 0" class="empty">
        Belum ada laporan yang disetujui admin.
      </p>
    </section>

    <footer>© 2026 FINDIT · Proyek Tugas Akhir</footer>
  </main>
</template>
