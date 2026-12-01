const app = require('./src/app');
const db = require('./src/config/db');
const dotenv = require('dotenv');

dotenv.config();

const PORT = process.env.PORT || 5000;

async function ensurePeminjamanNameColumns(connection) {
  try {
    const [cols] = await connection.query('SHOW COLUMNS FROM peminjaman');
    const colNames = cols.map((c) => c.Field);
    let altered = false;

    if (!colNames.includes('loker_name')) {
      await connection.query('ALTER TABLE peminjaman ADD COLUMN loker_name VARCHAR(50) NULL AFTER loker_id');
      altered = true;
    }
    if (!colNames.includes('member_name')) {
      await connection.query('ALTER TABLE peminjaman ADD COLUMN member_name VARCHAR(100) NULL AFTER member_id');
      altered = true;
    }

    if (altered) {
      await connection.query(`
        UPDATE peminjaman p
        LEFT JOIN lokers l ON l.id = p.loker_id
        LEFT JOIN v_anggota a ON a.member_id = p.member_id
        SET p.loker_name = COALESCE(p.loker_name, l.nomor),
            p.member_name = COALESCE(p.member_name, a.member_name)
      `);
      console.log('[Database] Kolom loker_name & member_name pada tabel peminjaman berhasil disinkronkan.');
    }
  } catch (err) {
    console.warn('[Database Warning] Gagal sinkronisasi kolom nama pada peminjaman:', err.message);
  }
}

async function startServer() {
  try {
    // Tes koneksi database
    const connection = await db.getConnection();
    console.log(`[Database] Terhubung ke MySQL Database (${process.env.DB_NAME || 'loker_db'})`);
    await ensurePeminjamanNameColumns(connection);
    connection.release();

    app.listen(PORT, () => {
      console.log(`[Server] Backend API berjalan di http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Database Error] Gagal terhubung ke MySQL:', err.message);
    console.log('[Info] Pastikan MySQL berjalan (XAMPP/Laragon) dan database sudah di-import.');
    
    // Tetap jalankan server agar developer bisa melihat status di frontend
    app.listen(PORT, () => {
      console.log(`[Server] Backend API berjalan di http://localhost:${PORT} (Mode Warning: Database belum terhubung)`);
    });
  }
}

startServer();

