// 1. Fungsi memuat daftar produk ke dalam tabel
/**async function loadProducts() {
    try {
        const response = await fetch('http://localhost:3000/api/products');
        const result = await response.json();
        const productList = document.getElementById('product-list');
        productList.innerHTML = '';
        if (result.data && result.data.length > 0) {
            let no = 1;
            result.data.forEach(product => {
                const formattedPrice = new Intl.NumberFormat('id-ID',
                    {
                        style: 'currency', currency: 'IDR', maximumFractionDigits:
                            0
                    }).format(product.price);
                productList.innerHTML += `
                <tr class="hover:bg-gray-50 transition-colors">
                <td class="py-4 px-6">${no++}</td>

                <td class="py-4 px-6 font-
                medium">${product.name_product}</td>

                <td class="py-4 px-6">${product.stock}</td>
                <td class="py-4 px-6">${formattedPrice}</td>
                </tr>
                `;
            });
        } else {

            productList.innerHTML = `<tr><td colspan="4" class="text-center">Belum ada produk.</td></tr>`;

        }
    } catch (error) {
        document.getElementById('product-list').innerHTML = `<tr><td colspan="4" class="text-center text-red-500">Koneksi backend terputus!</td></tr>`;
    }
}

// 2. Fungsi memuat dropdown kategori dari database
async function loadCategories() {
    try {
        const response = await fetch('http://localhost:3000/api/categories');
        const result = await response.json();
        const categorySelect = document.getElementById('category_id');
        categorySelect.innerHTML = '<option value="" disabled selected>--Pilih Kategori--</option > ';
        result.data.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id_category;
            option.textContent = category.name_category;
            categorySelect.appendChild(option);
        });
    } catch (error) {
        document.getElementById('id_category').innerHTML = '<option value="" disabled > Gagal memuat kategori</option > ';
    }
}
// 3. Jalankan kedua fungsi otomatis saat web pertama kali dibuka
document.addEventListener('DOMContentLoaded', () => {
    loadCategories();
    loadProducts();
});

// 4. Logika Simpan Data Form
const formProduct = document.getElementById('form-product');
const messageArea = document.getElementById('message-area');
formProduct.addEventListener('submit', async function (event) {
    event.preventDefault(); // Mencegah browser reload halaman
    const productData = {
        name: document.getElementById('name_product').value,
        desc : document.getElementById('desc_product').value,
        price: Number(document.getElementById('price').value),
        stock: Number(document.getElementById('stock').value),
        category_id: Number(document.getElementById('id_category').value)
    };
    if (!productData.category_id) {
        alert("Pilih kategori terlebih dahulu!");
        return;
    }
    try {
        const response = await fetch('http://localhost:3000/api/products', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },

            body: JSON.stringify(productData)
        });
        const result = await response.json();
        if (response.status === 201) {

            messageArea.innerHTML = `<p style="color: green; padding: 10px; font-weight: bold;">Berhasil: ${result.message}</p>`;

            formProduct.reset(); // Kosongkan input form
            loadProducts(); // PERBARUI TABEL OTOMATIS TANPA F5!
            // Sembunyikan pesan setelah 2 detik
            setTimeout(() => { messageArea.innerHTML = ''; }, 2000);
        } else {
            messageArea.innerHTML = `<p style="color: red;">Gagal:${result.message}</p>`;
        }
    } catch (error) {
        messageArea.innerHTML = `<p style="color: red;">Koneksi gagal. Pastikan backend aktif.</p>`;
    }
}); **/