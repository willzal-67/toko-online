import express from 'express';
import cors from 'cors';
import pool from './db.js';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Endpoint utama untuk mengecek apakah server backend berjalan di Vercel
app.get('/', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Server Backend Toko Online Berhasil Berjalan!'
    });
});

// Helper menghitung tanggal berakhir diskon dari jumlah hari
async function resolveDiscountEndAt(idDiscount, discountDays) {
    if (!idDiscount || Number(idDiscount) <= 0) return null;

    const discCheck = await pool.query(
        'SELECT percentage FROM discounts WHERE id_discount = $1',
        [Number(idDiscount)]
    );

    if (discCheck.rows.length === 0 || Number(discCheck.rows[0].percentage) <= 0) {
        return null;
    }

    const days = Number(discountDays);
    if (days > 0) {
        const msInDay = 24 * 60 * 60 * 1000;
        return new Date(Date.now() + days * msInDay);
    }

    return null;
}

// ==========================================
// 1. ENDPOINT AUTENTIKASI & PROFIL PENGGUNA
// ==========================================

// Register Akun Pembeli
app.post('/api/register', async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
        return res.status(400).json({ message: 'Nama, email, dan kata sandi wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    try {
        const checkUser = await pool.query('SELECT id_user FROM users WHERE email = $1', [cleanEmail]);
        if (checkUser.rows.length > 0) {
            return res.status(409).json({ message: 'Email sudah terdaftar! Silakan langsung login.' });
        }

        await pool.query(
            `SELECT setval(
                pg_get_serial_sequence('users', 'id_user'),
                COALESCE((SELECT MAX(id_user) FROM users), 0) + 1,
                false
            )`
        );

        const result = await pool.query(
            `INSERT INTO users (name, email, password, role)
             VALUES ($1, $2, $3, 'user')
             RETURNING id_user, name, email, password, role, last_name_change, last_security_change`,
            [name.trim(), cleanEmail, password]
        );

        res.status(201).json({
            message: 'Registrasi berhasil!',
            user: result.rows[0]
        });
    } catch (error) {
        console.error('Gagal registrasi:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat mendaftarkan akun.' });
    }
});

// Login Pengguna / Admin (Otomatis set is_online = TRUE & catat waktu login)
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ message: 'Email dan kata sandi wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    try {
        const result = await pool.query(
            `UPDATE users
             SET last_login = NOW(),
                 last_seen = NOW(),
                 is_online = TRUE
             WHERE email = $1 AND password = $2
             RETURNING id_user, name, email, password, role, last_name_change, last_security_change, last_login, is_online`,
            [cleanEmail, password]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: 'Email atau kata sandi tidak cocok. Jika belum punya akun, silakan daftar.'
            });
        }

        res.status(200).json({
            message: 'Login berhasil!',
            user: result.rows[0]
        });
    } catch (error) {
        console.error('Gagal login:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat masuk ke akun.' });
    }
});

// Logout Pengguna / Admin (Langsung ubah status menjadi Offline)
app.post('/api/logout/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID pengguna tidak valid.' });
    }

    try {
        await pool.query(
            'UPDATE users SET is_online = FALSE WHERE id_user = $1',
            [id]
        );
        res.status(200).json({ message: 'Logout berhasil.' });
    } catch (error) {
        console.error('Gagal logout:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat logout.' });
    }
});

// Heartbeat Aktivitas User (Menjaga status tetap Online selama tab terbuka)
app.post('/api/users/:id/heartbeat', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID pengguna tidak valid.' });
    }

    try {
        await pool.query(
            'UPDATE users SET is_online = TRUE, last_seen = NOW() WHERE id_user = $1',
            [id]
        );
        res.status(200).json({ ok: true });
    } catch (error) {
        res.status(500).json({ ok: false });
    }
});

// Get All Users & Status Online/Offline (Untuk Halaman Admin)
app.get('/api/users', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT id_user,
                    name,
                    email,
                    role,
                    last_login,
                    CASE 
                        WHEN is_online = TRUE AND last_seen >= NOW() - INTERVAL '2 minutes' THEN TRUE
                        ELSE FALSE
                    END AS is_online
             FROM users
             ORDER BY is_online DESC, last_login DESC NULLS LAST, id_user ASC`
        );
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Gagal mengambil daftar pengguna:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat mengambil data pengguna.' });
    }
});

// Get User By ID (Sekaligus memperbarui status aktif pengguna yang sedang login)
app.get('/api/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID pengguna tidak valid.' });
    }

    try {
        const result = await pool.query(
            `UPDATE users
             SET is_online = TRUE,
                 last_seen = NOW()
             WHERE id_user = $1
             RETURNING id_user, name, email, password, role, last_name_change, last_security_change, last_login, is_online`,
            [id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
        }
        res.status(200).json({ user: result.rows[0] });
    } catch (error) {
        console.error('Gagal mengambil data user:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat mengambil data pengguna.' });
    }
});

// Update Profil Pengguna (Nama 7 Hari Sekali, Password 30 Hari Sekali)
app.put('/api/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { name, password } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID pengguna tidak valid.' });
    }

    try {
        const existing = await pool.query('SELECT * FROM users WHERE id_user = $1', [id]);
        if (existing.rows.length === 0) {
            return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
        }

        const current = existing.rows[0];
        if (current.role === 'admin') {
            return res.status(403).json({ message: 'Akses tidak diizinkan untuk admin.' });
        }

        const now = Date.now();
        const MS_PER_DAY = 24 * 60 * 60 * 1000;
        const NAME_COOLDOWN_MS = 7 * MS_PER_DAY;
        const SECURITY_COOLDOWN_MS = 30 * MS_PER_DAY;

        let updatedName = current.name;
        let updatedNameTime = Number(current.last_name_change) || 0;

        if (name !== undefined && name.trim() !== current.name) {
            if (updatedNameTime > 0 && now - updatedNameTime < NAME_COOLDOWN_MS) {
                return res.status(429).json({
                    message: 'Nama belum dapat diubah karena masih dalam masa tunggu 7 hari.'
                });
            }
            updatedName = name.trim();
            updatedNameTime = now;
        }

        let updatedPass = current.password;
        let updatedSecTime = Number(current.last_security_change) || 0;

        if (password !== undefined && password !== current.password) {
            if (updatedSecTime > 0 && now - updatedSecTime < SECURITY_COOLDOWN_MS) {
                return res.status(429).json({
                    message: 'Kata sandi belum dapat diubah karena masih dalam masa tunggu 30 hari.'
                });
            }
            updatedPass = password;
            updatedSecTime = now;
        }

        const result = await pool.query(
            `UPDATE users
             SET name = $1,
                 password = $2,
                 last_name_change = $3,
                 last_security_change = $4
             WHERE id_user = $5
             RETURNING id_user, name, email, password, role, last_name_change, last_security_change`,
            [updatedName, updatedPass, updatedNameTime, updatedSecTime, id]
        );

        res.status(200).json({
            message: 'Profil berhasil diperbarui.',
            user: result.rows[0]
        });
    } catch (error) {
        console.error('Gagal update profil:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat memperbarui profil.' });
    }
});

// Hapus Akun Pengguna (Otomatis menghapus isi keranjang milik user tsb via ON DELETE CASCADE)
app.delete('/api/users/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID pengguna tidak valid.' });
    }

    try {
        const result = await pool.query('DELETE FROM users WHERE id_user = $1 RETURNING *', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
        }
        res.status(200).json({ message: 'Akun berhasil dihapus.' });
    } catch (error) {
        console.error('Gagal menghapus akun:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat menghapus akun.' });
    }
});

// ==========================================
// 2. ENDPOINT KERANJANG & CHECKOUT PER AKUN
// ==========================================

// Ambil Keranjang Milik User Tertentu
app.get('/api/cart/:userId', async (req, res) => {
    const userId = Number(req.params.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(400).json({ message: 'ID user tidak valid.' });
    }

    try {
        const result = await pool.query(
            `SELECT c.id_cart,
                    c.id_user,
                    c.id_product,
                    c.quantity,
                    p.name_product,
                    p.price,
                    p.stock,
                    p.picture,
                    cat.name_category,
                    CASE 
                        WHEN p.discount_end_at IS NOT NULL AND p.discount_end_at <= NOW() THEN 0
                        ELSE COALESCE(d.percentage, 0)
                    END AS discount_percentage
             FROM carts c
             JOIN products p ON c.id_product = p.id_product
             LEFT JOIN categories cat ON p.id_category = cat.id_category
             LEFT JOIN discounts d ON p.id_discount = d.id_discount
             WHERE c.id_user = $1
             ORDER BY c.id_cart ASC`,
            [userId]
        );

        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Gagal mengambil keranjang:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat mengambil keranjang.' });
    }
});

// Tambah Produk ke Keranjang User
app.post('/api/cart', async (req, res) => {
    const { id_user, id_product, quantity = 1 } = req.body;
    const userId = Number(id_user);
    const productId = Number(id_product);
    const addQty = Number(quantity) || 1;

    if (!userId || !productId || addQty <= 0) {
        return res.status(400).json({ message: 'Data keranjang tidak valid.' });
    }

    try {
        // Cek stok produk saat ini
        const prodRes = await pool.query('SELECT name_product, stock FROM products WHERE id_product = $1', [productId]);
        if (prodRes.rows.length === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan.' });
        }

        const maxStock = Number(prodRes.rows[0].stock) || 0;
        if (maxStock <= 0) {
            return res.status(400).json({ message: 'Maaf, stok barang sudah habis!' });
        }

        // Cek apakah produk sudah ada di keranjang user ini
        const cartRes = await pool.query(
            'SELECT quantity FROM carts WHERE id_user = $1 AND id_product = $2',
            [userId, productId]
        );

        const currentQty = cartRes.rows.length > 0 ? Number(cartRes.rows[0].quantity) : 0;
        if (currentQty + addQty > maxStock) {
            return res.status(400).json({
                message: `Maksimal pembelian ${maxStock} item sesuai stok yang tersedia.`
            });
        }

        if (cartRes.rows.length === 0) {
            await pool.query(
                `SELECT setval(
                    pg_get_serial_sequence('carts', 'id_cart'),
                    COALESCE((SELECT MAX(id_cart) FROM carts), 0) + 1,
                    false
                )`
            );
        }

        await pool.query(
            `INSERT INTO carts (id_user, id_product, quantity)
             VALUES ($1, $2, $3)
             ON CONFLICT (id_user, id_product)
             DO UPDATE SET quantity = carts.quantity + EXCLUDED.quantity`,
            [userId, productId, addQty]
        );

        res.status(200).json({
            message: `"${prodRes.rows[0].name_product}" masuk ke keranjang!`
        });
    } catch (error) {
        console.error('Gagal menambah ke keranjang:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat menambah barang ke keranjang.' });
    }
});

// Ubah Jumlah (+/-) Item di Keranjang User
app.put('/api/cart', async (req, res) => {
    const { id_user, id_product, delta } = req.body;
    const userId = Number(id_user);
    const productId = Number(id_product);
    const change = Number(delta);

    if (!userId || !productId || !change) {
        return res.status(400).json({ message: 'Parameter keranjang tidak valid.' });
    }

    try {
        const cartRes = await pool.query(
            'SELECT quantity FROM carts WHERE id_user = $1 AND id_product = $2',
            [userId, productId]
        );
        if (cartRes.rows.length === 0) {
            return res.status(404).json({ message: 'Item tidak ditemukan di keranjang.' });
        }

        const prodRes = await pool.query('SELECT stock FROM products WHERE id_product = $1', [productId]);
        const maxStock = prodRes.rows.length > 0 ? (Number(prodRes.rows[0].stock) || 0) : 0;

        const currentQty = Number(cartRes.rows[0].quantity) || 1;
        const targetQty = currentQty + change;

        if (change > 0 && targetQty > maxStock) {
            if (currentQty > maxStock && maxStock > 0) {
                await pool.query(
                    'UPDATE carts SET quantity = $1 WHERE id_user = $2 AND id_product = $3',
                    [maxStock, userId, productId]
                );
            }
            return res.status(400).json({
                message: `Maksimal pembelian ${maxStock} item sesuai stok yang tersedia!`
            });
        }

        if (targetQty <= 0) {
            await pool.query('DELETE FROM carts WHERE id_user = $1 AND id_product = $2', [userId, productId]);
        } else {
            await pool.query(
                'UPDATE carts SET quantity = $1 WHERE id_user = $2 AND id_product = $3',
                [targetQty, userId, productId]
            );
        }

        res.status(200).json({ message: 'Kuantitas keranjang diperbarui.' });
    } catch (error) {
        console.error('Gagal update kuantitas keranjang:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat memperbarui keranjang.' });
    }
});

// Hapus 1 Item dari Keranjang User
app.delete('/api/cart/:userId/:productId', async (req, res) => {
    const userId = Number(req.params.userId);
    const productId = Number(req.params.productId);

    try {
        await pool.query('DELETE FROM carts WHERE id_user = $1 AND id_product = $2', [userId, productId]);
        res.status(200).json({ message: 'Produk dihapus dari keranjang.' });
    } catch (error) {
        console.error('Gagal hapus item keranjang:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat menghapus item.' });
    }
});

// ==========================================
// ENDPOINT TRANSAKSI & ALUR STATUS PESANAN
// ==========================================

// 1. Checkout Keranjang User -> Buat Pesanan Baru ("Menunggu Diproses")
app.post('/api/checkout/:userId', async (req, res) => {
    const userId = Number(req.params.userId);
    const shippingAddress = (req.body.shipping_address || '').trim();

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(400).json({ message: 'ID user tidak valid.' });
    }
    if (!shippingAddress) {
        return res.status(400).json({ message: 'Alamat pengiriman wajib diisi.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const cartItems = await client.query(
            `SELECT c.id_product,
                    c.quantity,
                    p.name_product,
                    p.price,
                    p.stock,
                    CASE 
                        WHEN p.discount_end_at IS NOT NULL AND p.discount_end_at <= NOW() THEN 0
                        ELSE COALESCE(d.percentage, 0)
                    END AS discount_percentage
             FROM carts c
             JOIN products p ON c.id_product = p.id_product
             LEFT JOIN discounts d ON p.id_discount = d.id_discount
             WHERE c.id_user = $1
             FOR UPDATE OF p`,
            [userId]
        );

        if (cartItems.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Keranjang belanja Anda masih kosong!' });
        }

        let grandTotal = 0;
        const preparedItems = [];

        for (const item of cartItems.rows) {
            const availableStock = Number(item.stock) || 0;
            const buyQty = Number(item.quantity) || 0;

            if (availableStock < buyQty) {
                await client.query('ROLLBACK');
                return res.status(400).json({
                    message: `Stok "${item.name_product}" tidak mencukupi (Tersisa: ${availableStock} item).`
                });
            }

            const basePrice = Number(item.price) || 0;
            const discount = Number(item.discount_percentage) || 0;
            const finalPrice = discount > 0
                ? Math.round(basePrice - (basePrice * discount / 100))
                : basePrice;

            grandTotal += finalPrice * buyQty;
            preparedItems.push({
                id_product: Number(item.id_product),
                product_name: item.name_product,
                price: finalPrice,
                quantity: buyQty
            });
        }

        // Sinkronkan sequence tabel orders & order_items
        await client.query(
            `SELECT setval(
                pg_get_serial_sequence('orders', 'id_order'),
                COALESCE((SELECT MAX(id_order) FROM orders), 0) + 1,
                false
            )`
        );
        await client.query(
            `SELECT setval(
                pg_get_serial_sequence('order_items', 'id_order_item'),
                COALESCE((SELECT MAX(id_order_item) FROM order_items), 0) + 1,
                false
            )`
        );

        // Simpan header transaksi dengan status awal "Menunggu Diproses"
        const orderRes = await client.query(
            `INSERT INTO orders (id_user, total_price, shipping_address, status)
             VALUES ($1, $2, $3, 'Menunggu Diproses')
             RETURNING *`,
            [userId, grandTotal, shippingAddress]
        );
        const newOrder = orderRes.rows[0];

        // Simpan rincian barang & potong stok produk
        for (const item of preparedItems) {
            await client.query(
                `INSERT INTO order_items (id_order, id_product, product_name, price, quantity)
                 VALUES ($1, $2, $3, $4, $5)`,
                [newOrder.id_order, item.id_product, item.product_name, item.price, item.quantity]
            );

            await client.query(
                'UPDATE products SET stock = stock - $1 WHERE id_product = $2',
                [item.quantity, item.id_product]
            );
        }

        // Kosongkan keranjang pembeli
        await client.query('DELETE FROM carts WHERE id_user = $1', [userId]);

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Pesanan berhasil dibuat! Menunggu diproses oleh penjual.',
            order: newOrder
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Gagal membuat pesanan:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat memproses pesanan.' });
    } finally {
        client.release();
    }
});

// 2. Ambil Daftar Pesanan Milik Pembeli Tertentu
app.get('/api/orders/user/:userId', async (req, res) => {
    const userId = Number(req.params.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(400).json({ message: 'ID user tidak valid.' });
    }

    try {
        const result = await pool.query(
            `SELECT o.*,
                    COALESCE(
                        json_agg(
                            json_build_object(
                                'id_product', oi.id_product,
                                'product_name', oi.product_name,
                                'price', oi.price,
                                'quantity', oi.quantity,
                                'picture', p.picture
                            )
                        ) FILTER (WHERE oi.id_order_item IS NOT NULL),
                        '[]'
                    ) AS items
             FROM orders o
             LEFT JOIN order_items oi ON o.id_order = oi.id_order
             LEFT JOIN products p ON oi.id_product = p.id_product
             WHERE o.id_user = $1
             GROUP BY o.id_order
             ORDER BY o.created_at DESC`,
            [userId]
        );
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Gagal mengambil pesanan user:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat mengambil riwayat pesanan.' });
    }
});

// 3. Ambil Semua Pesanan Masuk (Untuk Halaman Admin)
app.get('/api/orders', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.*,
                    u.name AS buyer_name,
                    u.email AS buyer_email,
                    COALESCE(
                        json_agg(
                            json_build_object(
                                'id_product', oi.id_product,
                                'product_name', oi.product_name,
                                'price', oi.price,
                                'quantity', oi.quantity,
                                'picture', p.picture
                            )
                        ) FILTER (WHERE oi.id_order_item IS NOT NULL),
                        '[]'
                    ) AS items
             FROM orders o
             JOIN users u ON o.id_user = u.id_user
             LEFT JOIN order_items oi ON o.id_order = oi.id_order
             LEFT JOIN products p ON oi.id_product = p.id_product
             GROUP BY o.id_order, u.name, u.email
             ORDER BY o.created_at DESC`
        );
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Gagal mengambil semua pesanan:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat mengambil daftar pesanan.' });
    }
});

// 4. Ubah Status Pesanan (Menunggu Diproses -> Diproses -> Barang Diantar -> Selesai / Dibatalkan)
app.put('/api/orders/:orderId/status', async (req, res) => {
    const orderId = Number(req.params.orderId);
    const { status } = req.body;
    const allowedStatuses = [
        'Menunggu Diproses',
        'Diproses',
        'Barang Diantar',
        'Selesai',
        'Dibatalkan'
    ];

    if (!Number.isSafeInteger(orderId) || orderId <= 0 || !allowedStatuses.includes(status)) {
        return res.status(400).json({ message: 'Parameter status pesanan tidak valid.' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const orderRes = await client.query('SELECT * FROM orders WHERE id_order = $1 FOR UPDATE', [orderId]);
        if (orderRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Pesanan tidak ditemukan.' });
        }

        const currentOrder = orderRes.rows[0];

        // Jika dibatalkan dari status aktif, kembalikan stok produk otomatis
        if (status === 'Dibatalkan' && currentOrder.status !== 'Dibatalkan') {
            const itemsRes = await client.query(
                'SELECT id_product, quantity FROM order_items WHERE id_order = $1',
                [orderId]
            );
            for (const item of itemsRes.rows) {
                if (item.id_product) {
                    await client.query(
                        'UPDATE products SET stock = stock + $1 WHERE id_product = $2',
                        [Number(item.quantity), Number(item.id_product)]
                    );
                }
            }
        }

        const updatedRes = await client.query(
            `UPDATE orders
             SET status = $1, updated_at = NOW()
             WHERE id_order = $2
             RETURNING *`,
            [status, orderId]
        );

        await client.query('COMMIT');
        res.status(200).json({
            message: `Status pesanan #${orderId} diubah menjadi "${status}".`,
            order: updatedRes.rows[0]
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Gagal memperbarui status pesanan:', error.message);
        res.status(500).json({ message: 'Terjadi kesalahan saat memperbarui status pesanan.' });
    } finally {
        client.release();
    }
});

// ==========================================
// 3. ENDPOINT DISKON
// ==========================================

// Get DISKON
app.get('/api/discounts', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM discounts ORDER BY percentage ASC');
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ message: 'Terjadi Kesalahan Saat Mengambil Data Diskon' });
    }
});

// ==========================================
// 4. ENDPOINT PRODUK
// ==========================================

// Get PRODUCT
app.get('/api/products', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT p.*, 
                    c.name_category,
                    CASE 
                        WHEN p.discount_end_at IS NOT NULL AND p.discount_end_at <= NOW() THEN 0
                        ELSE COALESCE(d.percentage, 0)
                    END AS discount_percentage
             FROM products p 
             LEFT JOIN categories c ON p.id_category = c.id_category 
             LEFT JOIN discounts d ON p.id_discount = d.id_discount
             ORDER BY p.id_product DESC`
        );
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ message: 'Terjadi Kesalahan Saat Mengambil Data Produk' });
    }
});

// Get PRODUK By ID
app.get('/api/products/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID Produk Harus Berupa Bilangan Bulat Positif' });
    }
    try {
        const result = await pool.query(
            `SELECT p.*, 
                    c.name_category,
                    CASE 
                        WHEN p.discount_end_at IS NOT NULL AND p.discount_end_at <= NOW() THEN 0
                        ELSE COALESCE(d.percentage, 0)
                    END AS discount_percentage
             FROM products p 
             LEFT JOIN categories c ON p.id_category = c.id_category 
             LEFT JOIN discounts d ON p.id_discount = d.id_discount
             WHERE p.id_product = $1`,
            [id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Produk Tidak Ditemukan' });
        }
        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Terjadi Kesalahan Saat Mengambil Data Produk' });
    }
});

app.get('/api/categories', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM categories ORDER BY id_category');
        res.status(200).json(result.rows);
    } catch (error) {
        res.status(500).json({ message: 'Terjadi Kesalahan Saat Mengambil Data Kategori' });
    }
});

app.get('/api/categories/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID Kategori Harus Berupa Bilangan Bulat Positif' });
    }
    try {
        const result = await pool.query('SELECT * FROM categories WHERE id_category = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Kategori Tidak Ditemukan' });
        }
        res.status(200).json(result.rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Terjadi Kesalahan Saat Mengambil Data Kategori' });
    }
});

app.post('/api/products', async (req, res) => {
    const { name_product, desc_product, stock, price, id_category, picture, id_discount, discount_days } = req.body;
    if (!name_product || price < 0 || stock < 0 || !id_category) {
        return res.status(400).json({ message: 'Data produk tidak valid' });
    }
    try {
        await pool.query(
            `SELECT setval(
                pg_get_serial_sequence('products', 'id_product'),
                COALESCE((SELECT MAX(id_product) FROM products), 0) + 1,
                false
            )`
        );

        const parsedDiscountId = id_discount ? Number(id_discount) : null;
        const discountEndAt = await resolveDiscountEndAt(parsedDiscountId, discount_days);

        const result = await pool.query(
            `INSERT INTO products
            (name_product, desc_product, stock, price, id_category, picture, id_discount, discount_end_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *`,
            [
                name_product.trim(),
                (desc_product || '').trim(),
                Number(stock),
                Number(price),
                Number(id_category),
                picture || null,
                parsedDiscountId,
                discountEndAt
            ]
        );
        res.status(201).json({ message: 'Produk berhasil ditambahkan', data: result.rows[0] });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan saat menambahkan produk' });
    }
});

app.post('/api/categories', async (req, res) => {
    const { name_category, desc_category } = req.body;
    if (!name_category || !name_category.trim()) {
        return res.status(400).json({ message: 'Data kategori tidak valid' });
    }
    try {
        await pool.query(
            `SELECT setval(
                pg_get_serial_sequence('categories', 'id_category'),
                COALESCE((SELECT MAX(id_category) FROM categories), 0) + 1,
                false
            )`
        );

        const result = await pool.query(
            `INSERT INTO categories (name_category, desc_category)
             VALUES ($1, $2) RETURNING *`,
            [name_category.trim(), (desc_category || '').trim()]
        );
        res.status(201).json({ message: 'Kategori berhasil ditambahkan', data: result.rows[0] });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan saat menambahkan kategori' });
    }
});

app.put('/api/products/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { name_product, desc_product, stock, price, id_category, picture, id_discount, discount_days } = req.body;
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID produk tidak valid' });
    }
    if (Number(stock) < 0) {
        return res.status(400).json({ message: 'Stok produk tidak mencukupi' });
    }
    try {
        const parsedDiscountId = id_discount ? Number(id_discount) : null;
        const discountEndAt = await resolveDiscountEndAt(parsedDiscountId, discount_days);

        const result = await pool.query(
            `UPDATE products
             SET name_product = $1,
                 desc_product = $2,
                 stock = $3,
                 price = $4,
                 id_category = $5,
                 picture = $6,
                 id_discount = $7,
                 discount_end_at = $8
             WHERE id_product = $9
             RETURNING *`,
            [
                name_product.trim(),
                (desc_product || '').trim(),
                Number(stock),
                Number(price),
                Number(id_category),
                picture || null,
                parsedDiscountId,
                discountEndAt,
                id
            ]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }
        res.status(200).json({ message: 'Produk berhasil diperbarui', data: result.rows[0] });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan saat memperbarui produk' });
    }
});

app.put('/api/categories/:id', async (req, res) => {
    const id = Number(req.params.id);
    const { name_category, desc_category } = req.body;
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID kategori tidak valid' });
    }
    try {
        const result = await pool.query(
            `UPDATE categories SET name_category = $1, desc_category = $2 WHERE id_category = $3 RETURNING *`,
            [name_category.trim(), (desc_category || '').trim(), id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Kategori tidak ditemukan' });
        }
        res.status(200).json({ message: 'Kategori berhasil diperbarui', data: result.rows[0] });
    } catch (error) {
        res.status(500).json({ message: 'Terjadi kesalahan saat memperbarui kategori' });
    }
});

app.delete('/api/products/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID produk tidak valid' });
    }
    try {
        const result = await pool.query('DELETE FROM products WHERE id_product = $1 RETURNING *', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }
        return res.status(200).json({ message: 'Berhasil hapus data', data: result.rows[0] });
    } catch (err) {
        return res.status(500).json({ message: 'Terjadi error saat menghapus produk' });
    }
});

app.delete('/api/categories/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ message: 'ID kategori tidak valid' });
    }
    try {
        const result = await pool.query('DELETE FROM categories WHERE id_category = $1 RETURNING *', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Kategori tidak ditemukan' });
        }
        return res.status(200).json({ message: 'Berhasil hapus data', data: result.rows[0] });
    } catch (err) {
        if (err.code === '23001' || err.code === '23503') {
            return res.status(409).json({
                message: 'Kategori tidak bisa dihapus karena masih digunakan oleh produk lain'
            });
        }
        return res.status(500).json({ message: 'Terjadi error saat menghapus kategori' });
    }
});

// Hanya jalankan listen() saat dijalankan di lokal, bukan di Vercel
if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => {
        console.log(`Server running at port ${port}`);
    });
}

export default app;
