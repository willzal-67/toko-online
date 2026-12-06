document.addEventListener("DOMContentLoaded", async () => {
  const user = await SharedApp.getCurrentUser();
  if (!user || user.role !== "admin") {
    alert("Halaman ini hanya dapat diakses oleh Admin.");
    window.location.href = "index.html";
    return;
  }

  SharedApp.initSidebar();

  // Elemen Pop-Up Modal
  const categoryModal = document.getElementById("category-modal");
  const btnOpenModal = document.getElementById("btn-open-cat-modal");
  const btnCloseModal = document.getElementById("btn-close-cat-modal");
  const btnCancelModal = document.getElementById("btn-cancel-cat-modal");
  const modalTitle = document.getElementById("cat-modal-title");
  const modalSubtitle = document.getElementById("cat-modal-subtitle");

  // Elemen Form & Tabel
  const form = document.getElementById("category-form");
  const catNameInput = document.getElementById("cat-name");
  const catDescInput = document.getElementById("cat-description");
  const editCatId = document.getElementById("edit-cat-id");
  const btnSubmit = document.getElementById("btn-submit-cat");
  const tableBody = document.getElementById("category-id");

  function openAddModal() {
    if (!categoryModal) return;
    form.reset();
    editCatId.value = "";

    modalTitle.innerHTML = `<i class="fa-solid fa-folder-plus"></i> Tambah Kategori Baru`;
    modalSubtitle.textContent = "Lengkapi data kategori untuk mengelompokkan produk di toko.";
    btnSubmit.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Simpan Kategori`;

    categoryModal.classList.remove("hidden");
  }

  function closeModal() {
    if (!categoryModal) return;
    categoryModal.classList.add("hidden");
    form.reset();
    editCatId.value = "";
  }

  async function renderTable() {
    if (!tableBody) return;
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; color: #94a3b8; padding: 24px;">Memuat data kategori...</td>
      </tr>
    `;

    const [categories, products] = await Promise.all([
      SharedApp.getCategories(),
      SharedApp.getProducts()
    ]);

    if (categories.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: #94a3b8; padding: 24px;">Belum ada kategori yang terdaftar.</td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = categories.map((cat, index) => {
      const catName = cat.name;
      const catDesc = cat.description ? cat.description : '<em style="color: #cbd5e1;">Tidak ada deskripsi</em>';
      const catId = cat.id;

      // Hitung jumlah produk berdasarkan categoryId atau nama kategori
      const count = products.filter(p => String(p.categoryId) === String(catId) || p.category === catName).length;

      return `
        <tr>
          <td><strong>${index + 1}</strong></td>
          <td><span class="cat-pill">${catName}</span></td>
          <td>
            <p style="font-size: 0.75rem; color: #64748b; line-height: 1.4; max-width: 320px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
              ${catDesc}
            </p>
          </td>
          <td style="text-align: center; font-weight: 600; color: #475569;">${count} Produk</td>
          <td style="text-align: center;">
            <div style="display: flex; gap: 6px; justify-content: center;">
              <button onclick="handleEditCategory('${catId}')" title="Edit Kategori" style="background: #eef2ff; color: #4f46e5; border: 1px solid #c7d2fe; border-radius: 6px; padding: 6px 10px; cursor: pointer;">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button onclick="handleDeleteCategory('${catId}', '${catName.replace(/'/g, "\\'")}')" title="Hapus Kategori" style="background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; border-radius: 6px; padding: 6px 10px; cursor: pointer;">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  window.handleEditCategory = async (categoryId) => {
    const categories = await SharedApp.getCategories();
    const category = categories.find(c => String(c.id) === String(categoryId));

    if (!category || !categoryModal) return;

    editCatId.value = category.id;
    catNameInput.value = category.name;
    catDescInput.value = category.description || "";

    modalTitle.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Edit Kategori`;
    modalSubtitle.textContent = `Mengubah detail kategori "${category.name}".`;
    btnSubmit.innerHTML = `<i class="fa-solid fa-check"></i> Simpan Perubahan`;

    categoryModal.classList.remove("hidden");
  };

  window.handleDeleteCategory = async (categoryId, categoryName) => {
    if (confirm(`Apakah Anda yakin ingin menghapus kategori "${categoryName}"?`)) {
      const res = await SharedApp.deleteCategory(categoryId);
      if (res.success) {
        SharedApp.showToast(`Kategori "${categoryName}" berhasil dihapus.`);
        await renderTable();
      } else {
        // Menampilkan pesan error dari backend (misal 409 jika masih dipakai produk)
        SharedApp.showToast(res.message || "Gagal menghapus kategori.");
      }
    }
  };

  if (btnOpenModal) btnOpenModal.addEventListener("click", openAddModal);
  if (btnCloseModal) btnCloseModal.addEventListener("click", closeModal);
  if (btnCancelModal) btnCancelModal.addEventListener("click", closeModal);

  if (categoryModal) {
    categoryModal.addEventListener("click", (e) => {
      if (e.target === categoryModal) closeModal();
    });
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = catNameInput.value.trim();
      const description = catDescInput.value.trim();

      if (!name) return;

      const categories = await SharedApp.getCategories();
      const currentId = editCatId.value;

      const isExist = categories.some(c =>
        c.name.toLowerCase() === name.toLowerCase() && String(c.id) !== String(currentId)
      );

      if (isExist) {
        SharedApp.showToast("Kategori dengan nama tersebut sudah ada!");
        return;
      }

      btnSubmit.disabled = true;

      if (currentId) {
        const res = await SharedApp.updateCategory(currentId, { name, description });
        btnSubmit.disabled = false;
        if (res.success) {
          SharedApp.showToast(`Kategori "${name}" berhasil diperbarui!`);
          closeModal();
          await renderTable();
        } else {
          SharedApp.showToast(res.message || "Gagal memperbarui kategori.");
        }
      } else {
        const res = await SharedApp.saveCategory({ name, description });
        btnSubmit.disabled = false;
        if (res.success) {
          SharedApp.showToast(`Kategori "${name}" berhasil ditambahkan!`);
          closeModal();
          await renderTable();
        } else {
          SharedApp.showToast(res.message || "Gagal menambahkan kategori.");
        }
      }
    });
  }

  await renderTable();
});