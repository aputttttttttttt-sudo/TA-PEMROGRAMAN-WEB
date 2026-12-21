
import {
  sqliteTable,
  integer,
  text
} from "drizzle-orm/sqlite-core";

// Tabel pengguna
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nama: text("nama").notNull(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  role: text("role", {
    enum: ["user", "admin"]
  }).notNull().default("user"),
  createdAt: text("created_at").notNull()
});

// Tabel kategori barang
export const kategori = sqliteTable("kategori", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nama: text("nama").notNull().unique()
});

// Tabel laporan barang
export const laporan = sqliteTable("laporan", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  kategoriId: integer("kategori_id")
    .notNull()
    .references(() => kategori.id),
  judul: text("judul").notNull(),
  deskripsi: text("deskripsi").notNull(),
  jenis: text("jenis", {
    enum: ["hilang", "temuan"]
  }).notNull(),
  lokasi: text("lokasi").notNull(),
  tanggalKejadian: text("tanggal_kejadian").notNull(),
  status: text("status", {
    enum: ["menunggu", "disetujui", "ditolak"]
  }).notNull().default("menunggu"),
  createdAt: text("created_at").notNull()
});
