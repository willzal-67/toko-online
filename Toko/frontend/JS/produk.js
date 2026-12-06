document.addEventListener("DOMContentLoaded", async () => {
  const user = await SharedApp.getCurrentUser();
  if (!user || user.role !== "admin") {
    alert("Halaman ini hanya dapat diakses oleh Admin.");
    window.location.href = "index.html";
    return;
  }

  SharedApp.initSidebar();

  // Elemen Pop-Up Modal
  const productModal = document.getElementById("product-modal");
  const btnOpenModal = document.getElementById("btn-open-modal");
  const btnCloseModal = document.getElementById("btn-close-modal");
  const btnCancelModal = document.getElementById("btn-cancel-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalSubtitle = document.getElementById("modal-subtitle");

  // Elemen Form & Input
  const form = document.getElementById("product-form");
  const categorySelect = document.getElementById("category-id");
  const discountSelect = document.getElementById("discount-id");
  const discountDaysInput = document.getElementById("discount-days");
  const tableBody = document.getElementById("product-list");
  const editProdId = document.getElementById("edit-prod-id");
  const btnSubmit = document.getElementById("btn-submit-prod");
  const prodDescription = document.getElementById("prod-description");

  // Elemen Pilihan Gambar
  const tabBtnFile = document.getElementById("tab-btn-file");
  const tabBtnUrl = document.getElementById("tab-btn-url");
  const wrapperFileInput = document.getElementById("wrapper-file-input");
  const wrapperUrlInput = document.getElementById("wrapper-url-input");
  const prodFileInput = document.getElementById("prod-file");
  const prodImageUrlInput = document.getElementById("prod-image-url");
  const previewWrapper = document.getElementById("preview-wrapper");
  const imagePreview = document.getElementById("image-preview");

  let currentImageSource = "file";
  let currentPictureData = "";

  // Switch Tab Gambar (File vs URL)
  tabBtnFile.addEventListener("click", () => {
    currentImageSource = "file";
    tabBtnFile.classList.add("active");
    tabBtnUrl.classList.remove("active");
    wrapperFileInput.classList.remove("hidden");
    wrapperUrlInput.classList.add("hidden");
  });

  tabBtnUrl.addEventListener("click", () => {
    currentImageSource = "url";
    tabBtnUrl.classList.add("active");
    tabBtnFile.classList.remove("active");
    wrapperUrlInput.classList.remove("hidden");
    wrapperFileInput.classList.add("hidden");
  });

  prodFileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        currentPictureData = evt.target.result;
        showPreview(currentPictureData);
      };
      reader.readAsDataURL(file);
    }
  });

  prodImageUrlInput.addEventListener("input", (e) => {
    currentPictureData = e.target.value.trim();
    if (currentPictureData) {
      showPreview(currentPictureData);
    } else {
      hidePreview();
    }
  });

  function showPreview(src) {
    if (!src) return;
    imagePreview.src = src;
    previewWrapper.classList.remove("hidden");
    previewWrapper.style.display = "flex";
  }

  function hidePreview() {
    imagePreview.src = "";
    previewWrapper.classList.add("hidden");
    previewWrapper.style.display = "none";
  }

  async function openAddModal() {
    if (!productModal) return;
    form.reset();
    editProdId.value = "";
    currentPictureData = "";
    if (prodDescription) prodDescription.value = "";
    if (discountDaysInput) discountDaysInput.value = "";
    hidePreview();

    await Promise.all([populateCategories(), populateDiscounts()]);

    tabBtnFile.click();

    modalTitle.innerHTML = `<i class="fa-solid fa-circle-plus"></i> Tambah Produk Baru`;
    modalSubtitle.textContent = "Lengkapi data produk untuk diterbitkan ke etalase toko.";
    btnSubmit.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Simpan Produk`;

    productModal.classList.remove("hidden");
  }

  function closeModal() {
    if (!productModal) return;
    productModal.classList.add("hidden");
    form.reset();
    editProdId.value = "";
    currentPictureData = "";
    hidePreview();
  }

  async function populateCategories() {
    if (!categorySelect) return;
    const categories = await SharedApp.getCategories();
    if (categories.length === 0) {
      categorySelect.innerHTML = `<option value="" disabled selected>-- Tambahkan Kategori Dulu --</option>`;
      return;
    }
    categorySelect.innerHTML = categories.map((cat, idx) => `
      <option value="${cat.id}" ${idx === 0 ? "selected" : ""}>${cat.name}</option>
    `).join("");
  }

  async function populateDiscounts() {
    if (!discountSelect) return;
    const discounts = await SharedApp.getDiscounts();
    if (discounts.length === 0) {
      discountSelect.innerHTML = `<option value="101" selected>0% (Tanpa Diskon)</option>`;
      return;
    }
    discountSelect.innerHTML = discounts.map(disc => `
      <option value="${disc.id}" ${disc.percentage === 0 ? "selected" : ""}>
        ${disc.percentage === 0 ? "0% (Tanpa Diskon)" : `Diskon ${disc.percentage}%`}
      </option>
    `).join("");
  }

  async function renderTable() {
    if (!tableBody) return;
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">Memuat data produk...</td>
      </tr>
    `;

    const products = await SharedApp.getProducts();

    if (products.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">Belum ada produk yang terdaftar.</td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = products.map(prod => {
      const hasDiscount = prod.discount > 0;
      const durationLabel = prod.remainingDays !== null
        ? `(${prod.remainingDays} hari lagi)`
        : "(Permanen)";

      return `
        <tr>
          <td>
            <div class="table-product-cell">
              <img src="${prod.picture}" alt="${prod.name}" class="table-thumb" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80'">
              <div>
                <strong>${prod.name}</strong>
                ${hasDiscount ? `
                  <div style="margin-top: 3px;">
                    <span style="background: #fee2e2; color: #dc2626; font-size: 0.65rem; font-weight: 700; padding: 2px 6px; border-radius: 4px;">
                      -${prod.discount}% ${durationLabel}
                    </span>
                  </div>
                ` : ''}
              </div>
            </div>
          </td>
          <td>
            <p style="font-size: 0.75rem; color: #64748b; line-height: 1.4; max-width: 240px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
              ${prod.description ? prod.description : '<em style="color: #cbd5e1;">Tidak ada deskripsi</em>'}
            </p>
          </td>
          <td><span class="cat-pill">${prod.category}</span></td>
          <td>
            ${hasDiscount ? `
              <div style="font-size: 0.7rem; color: #94a3b8; text-decoration: line-through;">${SharedApp.formatRupiah(prod.price)}</div>
              <div style="font-weight: 700; color: #e11d48;">${SharedApp.formatRupiah(prod.finalPrice)}</div>
            ` : `
              <span style="font-weight: 700; color: #4f46e5;">${SharedApp.formatRupiah(prod.price)}</span>
            `}
          </td>
          <td>${prod.stock} unit</td>
          <td style="text-align: center;">
            <div style="display: flex; gap: 6px; justify-content: center;">
              <button onclick="handleEditProduct(${prod.id})" title="Edit Produk" style="background: #eef2ff; color: #4f46e5; border: 1px solid #c7d2fe; border-radius: 6px; padding: 6px 10px; cursor: pointer;">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button onclick="handleDeleteProduct(${prod.id}, '${prod.name.replace(/'/g, "\\'")}')" title="Hapus Produk" style="background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; border-radius: 6px; padding: 6px 10px; cursor: pointer;">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  // Buka Pop-Up (Mode Edit)
  window.handleEditProduct = async (productId) => {
    await Promise.all([populateCategories(), populateDiscounts()]);
    const products = await SharedApp.getProducts();
    const product = products.find(p => String(p.id) === String(productId));

    if (!product || !productModal) return;

    editProdId.value = product.id;
    document.getElementById("prod-name").value = product.name;
    categorySelect.value = product.categoryId;
    document.getElementById("prod-price").value = product.price;
    document.getElementById("prod-stock").value = product.stock;
    if (prodDescription) prodDescription.value = product.description || "";

    // Set pilihan diskon & sisa hari jika diskon masih aktif
    if (discountSelect) {
      discountSelect.value = product.discount > 0 ? product.discountId : 101;
    }
    if (discountDaysInput) {
      discountDaysInput.value = (product.discount > 0 && product.remainingDays > 0)
        ? product.remainingDays
        : "";
    }

    currentPictureData = product.picture || "";
    if (currentPictureData) {
      showPreview(currentPictureData);
      if (currentPictureData.startsWith("data:image")) {
        tabBtnFile.click();
      } else {
        tabBtnUrl.click();
        prodImageUrlInput.value = currentPictureData;
      }
    } else {
      hidePreview();
      tabBtnFile.click();
    }

    modalTitle.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Edit Produk`;
    modalSubtitle.textContent = `Mengubah detail untuk "${product.name}".`;
    btnSubmit.innerHTML = `<i class="fa-solid fa-check"></i> Simpan Perubahan`;

    productModal.classList.remove("hidden");
  };

  // Hapus Produk
  window.handleDeleteProduct = async (productId, productName) => {
    if (confirm(`Apakah Anda yakin ingin menghapus produk "${productName}"?`)) {
      const res = await SharedApp.deleteProduct(productId);
      if (res.success) {
        SharedApp.showToast(`Produk "${productName}" berhasil dihapus.`);
        await renderTable();
      } else {
        SharedApp.showToast(res.message || "Gagal menghapus produk.");
      }
    }
  };

  if (btnOpenModal) btnOpenModal.addEventListener("click", openAddModal);
  if (btnCloseModal) btnCloseModal.addEventListener("click", closeModal);
  if (btnCancelModal) btnCancelModal.addEventListener("click", closeModal);

  if (productModal) {
    productModal.addEventListener("click", (e) => {
      if (e.target === productModal) closeModal();
    });
  }

  // Submit Simpan / Edit Produk
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("prod-name").value.trim();
      const description = prodDescription ? prodDescription.value.trim() : "";
      const categoryId = Number(categorySelect.value);
      const price = parseInt(document.getElementById("prod-price").value, 10);
      const stock = parseInt(document.getElementById("prod-stock").value, 10);
      const discountId = discountSelect ? Number(discountSelect.value) : 101;
      const discountDays = discountDaysInput && discountDaysInput.value
        ? parseInt(discountDaysInput.value, 10)
        : null;

      if (!categoryId) {
        SharedApp.showToast("Pilih kategori terlebih dahulu!");
        return;
      }

      let picture = currentPictureData;
      if (!picture) {
        picture = "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=500&q=80";
      }

      const currentId = editProdId.value;
      btnSubmit.disabled = true;

      if (currentId) {
        // MODE EDIT
        const res = await SharedApp.updateProduct(currentId, {
          name,
          description,
          categoryId,
          price,
          stock,
          picture,
          discountId,
          discountDays
        });

        btnSubmit.disabled = false;
        if (res.success) {
          SharedApp.showToast(`Produk "${name}" berhasil diperbarui!`);
          closeModal();
          await renderTable();
        } else {
          SharedApp.showToast(res.message || "Gagal memperbarui produk.");
        }
      } else {
        // MODE TAMBAH BARU
        const res = await SharedApp.saveProduct({
          name,
          description,
          categoryId,
          price,
          stock,
          picture,
          discountId,
          discountDays
        });

        btnSubmit.disabled = false;
        if (res.success) {
          SharedApp.showToast(`Produk "${name}" berhasil ditambahkan!`);
          closeModal();
          await renderTable();
        } else {
          SharedApp.showToast(res.message || "Gagal menambahkan produk.");
        }
      }
    });
  }

  await Promise.all([populateCategories(), populateDiscounts()]);
  await renderTable();
});