import pool from './db.js';

async function testConnection() {
    try {
        const result = await pool.query(
            //'SELECT current_database() AS database_name'
            'SELECT * FROM products LIMIT 3'
        );

        console.log('Jumlah Data Yang Ditampilkan:', result.rows.length);
        console.table(result.rows);
        //console.log('Koneksi Database Berhasil.');
        //console.log('Database:', result.rows[0].database_name);
    } catch (error) {
        console.error('Gagal Membaca Tabel products')
        //console.error('Koneksi Database Gagal.');
        console.error(error.message);
    } finally {
        await pool.end();
    }
}

testConnection();

