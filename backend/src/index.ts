import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { drizzle } from 'drizzle-orm/d1'
import { eq } from 'drizzle-orm'
import { hash, compare } from 'bcryptjs'
import { sign, verify } from 'hono/jwt'
import type { MiddlewareHandler } from 'hono'
import * as schema from './schema'

// ==========================================
// 1. KONFIGURASI
// ==========================================

type Bindings = {
  DB: D1Database
  JWT_SECRET: string
}

type AuthUser = {
  id: number
  email: string
  role: 'user' | 'admin'
}

type AppEnv = {
  Bindings: Bindings
  Variables: {
    authUser: AuthUser
  }
}

const app = new Hono<AppEnv>()

app.use('/api/*', cors())

// ==========================================
// 2. MIDDLEWARE AUTENTIKASI
// ==========================================

const authMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  try {
    const authorization = c.req.header('Authorization')

    if (!authorization || !authorization.startsWith('Bearer ')) {
      return c.json({
        success: false,
        message: 'Token autentikasi tidak ditemukan.'
      }, 401)
    }

    if (!c.env.JWT_SECRET) {
      return c.json({
        success: false,
        message: 'JWT_SECRET belum dikonfigurasi.'
      }, 500)
    }

    const token = authorization.substring(7)
    const payload = await verify(token, c.env.JWT_SECRET, 'HS256')
    const id = Number(payload.sub)
    const email = payload.email
    const role = payload.role

    if (
      !Number.isInteger(id) ||
      id < 1 ||
      typeof email !== 'string' ||
      (role !== 'user' && role !== 'admin')
    ) {
      return c.json({
        success: false,
        message: 'Token tidak valid.'
      }, 401)
    }

    c.set('authUser', {
      id,
      email,
      role
    })

    await next()
  } catch {
    return c.json({
      success: false,
      message: 'Token tidak valid atau sudah kedaluwarsa.'
    }, 401)
  }
}

const adminMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('authUser')

  if (user.role !== 'admin') {
    return c.json({
      success: false,
      message: 'Akses hanya untuk admin.'
    }, 403)
  }

  await next()
}

// ==========================================
// 3. HALAMAN UTAMA
// ==========================================

app.get('/', (c) => {
  return c.json({
    success: true,
    message: 'FINDIT API aktif'
  })
})

// ==========================================
// 4. TES KONEKSI DATABASE
// ==========================================

app.get('/api/testing', async (c) => {
  try {
    const db = drizzle(c.env.DB, { schema })

    const data = await db.select().from(schema.users)

    return c.json({
      success: true,
      message: 'Backend FINDIT berhasil terhubung ke D1.',
      totalUsers: data.length
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Koneksi database gagal.',
      error: String(error)
    }, 500)
  }
})

// ==========================================
// 5. DATA RUANGAN (ENDPOINT LATIHAN)
// ==========================================

app.get('/api/ruangan', (c) => {
  return c.json({
    success: true,
    data: [
      {
        id: 1,
        nama: 'Laboratorium Komputer',
        kapasitas: 30
      },
      {
        id: 2,
        nama: 'Ruang Kelas A',
        kapasitas: 25
      }
    ]
  })
})

// ==========================================
// 6. DATA KATEGORI
// ==========================================

// Menampilkan kategori
app.get('/api/kategori', async (c) => {
  try {
    const db = drizzle(c.env.DB, { schema })

    const data = await db.select().from(schema.kategori)

    return c.json({
      success: true,
      total: data.length,
      data
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal mengambil kategori.',
      error: String(error)
    }, 500)
  }
})

// Menambahkan kategori (admin)
app.post('/api/kategori', authMiddleware, adminMiddleware, async (c) => {
  try {
    const body = await c.req.json<{ nama?: string }>()
    const nama = body.nama?.trim()

    if (!nama) {
      return c.json({
        success: false,
        message: 'Nama kategori wajib diisi.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    await db.insert(schema.kategori).values({ nama })

    return c.json({
      success: true,
      message: 'Kategori berhasil ditambahkan.'
    }, 201)
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal menambahkan kategori.',
      error: String(error)
    }, 400)
  }
})

// Mengubah kategori (admin)
app.put('/api/kategori/:id', authMiddleware, adminMiddleware, async (c) => {
  try {
    const id = Number(c.req.param('id'))
    const body = await c.req.json<{ nama?: string }>()
    const nama = body.nama?.trim()

    if (!Number.isInteger(id) || id < 1 || !nama) {
      return c.json({
        success: false,
        message: 'ID atau nama kategori tidak valid.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const result = await db.update(schema.kategori)
      .set({ nama })
      .where(eq(schema.kategori.id, id))
      .returning({ id: schema.kategori.id })

    if (result.length === 0) {
      return c.json({
        success: false,
        message: 'Kategori tidak ditemukan.'
      }, 404)
    }

    return c.json({
      success: true,
      message: 'Kategori berhasil diperbarui.'
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal memperbarui kategori.',
      error: String(error)
    }, 400)
  }
})

// Menghapus kategori (admin)
app.delete('/api/kategori/:id', authMiddleware, adminMiddleware, async (c) => {
  try {
    const id = Number(c.req.param('id'))

    if (!Number.isInteger(id) || id < 1) {
      return c.json({
        success: false,
        message: 'ID kategori tidak valid.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const result = await db.delete(schema.kategori)
      .where(eq(schema.kategori.id, id))
      .returning({ id: schema.kategori.id })

    if (result.length === 0) {
      return c.json({
        success: false,
        message: 'Kategori tidak ditemukan.'
      }, 404)
    }

    return c.json({
      success: true,
      message: 'Kategori berhasil dihapus.'
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Kategori tidak dapat dihapus.',
      error: String(error)
    }, 400)
  }
})

// ==========================================
// 7. DATA LAPORAN BARANG
// ==========================================

// Menampilkan laporan yang sudah disetujui
app.get('/api/laporan', async (c) => {
  try {
    const db = drizzle(c.env.DB, { schema })

    const data = await db.select()
      .from(schema.laporan)
      .where(eq(schema.laporan.status, 'disetujui'))

    return c.json({
      success: true,
      total: data.length,
      data
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal mengambil data laporan.',
      error: String(error)
    }, 500)
  }
})

// Menampilkan semua laporan (admin)
app.get('/api/admin/laporan', authMiddleware, adminMiddleware, async (c) => {
  try {
    const db = drizzle(c.env.DB, { schema })

    const data = await db.select().from(schema.laporan)

    return c.json({
      success: true,
      total: data.length,
      data
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal mengambil semua laporan.',
      error: String(error)
    }, 500)
  }
})

// Menampilkan laporan milik pengguna yang login
app.get('/api/laporan/saya', authMiddleware, async (c) => {
  try {
    const user = c.get('authUser')
    const db = drizzle(c.env.DB, { schema })

    const data = await db.select()
      .from(schema.laporan)
      .where(eq(schema.laporan.userId, user.id))

    return c.json({
      success: true,
      total: data.length,
      data
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal mengambil laporan pengguna.',
      error: String(error)
    }, 500)
  }
})

// ==========================================
// 8. MENAMBAHKAN LAPORAN
// ==========================================

app.post('/api/laporan', authMiddleware, async (c) => {
  try {
    const user = c.get('authUser')

    const body = await c.req.json<{
      kategoriId?: number
      judul?: string
      deskripsi?: string
      jenis?: string
      lokasi?: string
      tanggalKejadian?: string
    }>()

    const kategoriId = Number(body.kategoriId)
    const judul = body.judul?.trim()
    const deskripsi = body.deskripsi?.trim()
    const jenis = body.jenis
    const lokasi = body.lokasi?.trim()
    const tanggalKejadian = body.tanggalKejadian

    if (
      !Number.isInteger(kategoriId) ||
      kategoriId < 1 ||
      !judul ||
      !deskripsi ||
      !lokasi ||
      !tanggalKejadian ||
      (jenis !== 'hilang' && jenis !== 'temuan')
    ) {
      return c.json({
        success: false,
        message: 'Data laporan tidak lengkap atau tidak valid.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const result = await db.insert(schema.laporan)
      .values({
        userId: user.id,
        kategoriId,
        judul,
        deskripsi,
        jenis,
        lokasi,
        tanggalKejadian,
        status: 'menunggu',
        createdAt: new Date().toISOString()
      })
      .returning({ id: schema.laporan.id })

    return c.json({
      success: true,
      message: 'Laporan berhasil ditambahkan dan menunggu verifikasi.',
      id: result[0].id
    }, 201)
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal menambahkan laporan.',
      error: String(error)
    }, 400)
  }
})

// ==========================================
// 9. MENGUBAH LAPORAN
// ==========================================

app.put('/api/laporan/:id', authMiddleware, async (c) => {
  try {
    const user = c.get('authUser')
    const id = Number(c.req.param('id'))

    if (!Number.isInteger(id) || id < 1) {
      return c.json({
        success: false,
        message: 'ID laporan tidak valid.'
      }, 400)
    }

    const body = await c.req.json<{
      judul?: string
      deskripsi?: string
      jenis?: string
      lokasi?: string
      tanggalKejadian?: string
    }>()

    if (
      !body.judul?.trim() ||
      !body.deskripsi?.trim() ||
      !body.lokasi?.trim() ||
      !body.tanggalKejadian ||
      (body.jenis !== 'hilang' && body.jenis !== 'temuan')
    ) {
      return c.json({
        success: false,
        message: 'Data laporan tidak lengkap atau tidak valid.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const laporan = await db.select()
      .from(schema.laporan)
      .where(eq(schema.laporan.id, id))
      .limit(1)

    if (laporan.length === 0) {
      return c.json({
        success: false,
        message: 'Laporan tidak ditemukan.'
      }, 404)
    }

    if (laporan[0].userId !== user.id && user.role !== 'admin') {
      return c.json({
        success: false,
        message: 'Kamu tidak memiliki akses untuk mengubah laporan ini.'
      }, 403)
    }

    const result = await db.update(schema.laporan)
      .set({
        judul: body.judul.trim(),
        deskripsi: body.deskripsi.trim(),
        jenis: body.jenis,
        lokasi: body.lokasi.trim(),
        tanggalKejadian: body.tanggalKejadian,
        status: 'menunggu'
      })
      .where(eq(schema.laporan.id, id))
      .returning({ id: schema.laporan.id })

    return c.json({
      success: true,
      message: 'Laporan berhasil diperbarui dan menunggu verifikasi.',
      id: result[0].id
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal memperbarui laporan.',
      error: String(error)
    }, 400)
  }
})

// ==========================================
// 10. MENGHAPUS LAPORAN
// ==========================================

app.delete('/api/laporan/:id', authMiddleware, async (c) => {
  try {
    const user = c.get('authUser')
    const id = Number(c.req.param('id'))

    if (!Number.isInteger(id) || id < 1) {
      return c.json({
        success: false,
        message: 'ID laporan tidak valid.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const laporan = await db.select()
      .from(schema.laporan)
      .where(eq(schema.laporan.id, id))
      .limit(1)

    if (laporan.length === 0) {
      return c.json({
        success: false,
        message: 'Laporan tidak ditemukan.'
      }, 404)
    }

    if (laporan[0].userId !== user.id && user.role !== 'admin') {
      return c.json({
        success: false,
        message: 'Kamu tidak memiliki akses untuk menghapus laporan ini.'
      }, 403)
    }

    await db.delete(schema.laporan)
      .where(eq(schema.laporan.id, id))

    return c.json({
      success: true,
      message: 'Laporan berhasil dihapus.'
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal menghapus laporan.',
      error: String(error)
    }, 400)
  }
})

// ==========================================
// 11. VERIFIKASI LAPORAN (ADMIN)
// ==========================================

app.patch(
  '/api/laporan/:id/status',
  authMiddleware,
  adminMiddleware,
  async (c) => {
    try {
      const id = Number(c.req.param('id'))

      const body = await c.req.json<{
        status?: string
      }>()

      const status = body.status

      if (
        !Number.isInteger(id) ||
        id < 1 ||
        (status !== 'menunggu' &&
          status !== 'disetujui' &&
          status !== 'ditolak')
      ) {
        return c.json({
          success: false,
          message: 'ID atau status laporan tidak valid.'
        }, 400)
      }

      const db = drizzle(c.env.DB, { schema })

      const result = await db.update(schema.laporan)
        .set({
          status
        })
        .where(eq(schema.laporan.id, id))
        .returning({ id: schema.laporan.id })

      if (result.length === 0) {
        return c.json({
          success: false,
          message: 'Laporan tidak ditemukan.'
        }, 404)
      }

      return c.json({
        success: true,
        message: 'Status laporan berhasil diperbarui.',
        status
      })
    } catch (error) {
      return c.json({
        success: false,
        message: 'Gagal memperbarui status laporan.',
        error: String(error)
      }, 400)
    }
  }
)

// ==========================================
// 12. REGISTER PENGGUNA
// ==========================================

app.post('/api/register', async (c) => {
  try {
    const body = await c.req.json<{
      nama?: string
      email?: string
      password?: string
    }>()

    const nama = body.nama?.trim()
    const email = body.email?.trim().toLowerCase()
    const password = body.password

    if (!nama || !email || !password) {
      return c.json({
        success: false,
        message: 'Nama, email, dan password wajib diisi.'
      }, 400)
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return c.json({
        success: false,
        message: 'Format email tidak valid.'
      }, 400)
    }

    if (typeof password !== 'string' || password.length < 8) {
      return c.json({
        success: false,
        message: 'Password minimal 8 karakter.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const existingUser = await db.select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1)

    if (existingUser.length > 0) {
      return c.json({
        success: false,
        message: 'Email sudah terdaftar.'
      }, 409)
    }

    const hashedPassword = await hash(password, 10)

    const result = await db.insert(schema.users)
      .values({
        nama,
        email,
        password: hashedPassword,
        role: 'user',
        createdAt: new Date().toISOString()
      })
      .returning({
        id: schema.users.id,
        nama: schema.users.nama,
        email: schema.users.email,
        role: schema.users.role
      })

    return c.json({
      success: true,
      message: 'Registrasi berhasil.',
      data: result[0]
    }, 201)
  } catch (error) {
    return c.json({
      success: false,
      message: 'Registrasi gagal.',
      error: String(error)
    }, 500)
  }
})

// ==========================================
// 13. LOGIN PENGGUNA
// ==========================================

app.post('/api/login', async (c) => {
  try {
    const body = await c.req.json<{
      email?: string
      password?: string
    }>()

    const email = body.email?.trim().toLowerCase()
    const password = body.password

    if (
      !email ||
      typeof password !== 'string' ||
      !password
    ) {
      return c.json({
        success: false,
        message: 'Email dan password wajib diisi.'
      }, 400)
    }

    const db = drizzle(c.env.DB, { schema })

    const user = await db.select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1)

    if (user.length === 0) {
      return c.json({
        success: false,
        message: 'Email atau password salah.'
      }, 401)
    }

    const passwordValid = await compare(
      password,
      user[0].password
    )

    if (!passwordValid) {
      return c.json({
        success: false,
        message: 'Email atau password salah.'
      }, 401)
    }

    if (!c.env.JWT_SECRET) {
      throw new Error('JWT_SECRET belum dikonfigurasi.')
    }

    const token = await sign({
      sub: String(user[0].id),
      email: user[0].email,
      role: user[0].role,
      exp: Math.floor(Date.now() / 1000) + 86400
    }, c.env.JWT_SECRET)

    return c.json({
      success: true,
      message: 'Login berhasil.',
      token,
      data: {
        id: user[0].id,
        nama: user[0].nama,
        email: user[0].email,
        role: user[0].role
      }
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Login gagal.',
      error: String(error)
    }, 500)
  }
})

// ==========================================
// 14. PROFILE PENGGUNA
// ==========================================

app.get('/api/profile', authMiddleware, async (c) => {
  try {
    const user = c.get('authUser')
    const db = drizzle(c.env.DB, { schema })

    const result = await db.select({
      id: schema.users.id,
      nama: schema.users.nama,
      email: schema.users.email,
      role: schema.users.role,
      createdAt: schema.users.createdAt
    })
      .from(schema.users)
      .where(eq(schema.users.id, user.id))
      .limit(1)

    if (result.length === 0) {
      return c.json({
        success: false,
        message: 'Pengguna tidak ditemukan.'
      }, 404)
    }

    return c.json({
      success: true,
      data: result[0]
    })
  } catch (error) {
    return c.json({
      success: false,
      message: 'Gagal mengambil profil.',
      error: String(error)
    }, 500)
  }
})

// ==========================================
// 15. EXPORT APLIKASI
// ==========================================

export default app