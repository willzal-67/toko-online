document.addEventListener("DOMContentLoaded", async () => {
  SharedApp.initSidebar();

  const user = await SharedApp.getCurrentUser();
  const sidebar = document.getElementById("sidebar");
  const toggleBtn = document.getElementById("toggle-sidebar");
  const buyerLogo = document.getElementById("buyer-logo");
  const adminMetrics = document.getElementById("admin-metrics");
  const headerUserArea = document.getElementById("header-user-area");
  const categoryFilters = document.getElementById("category-filters");
  const productGrid = document.getElementById("product-grid");
  const searchInput = document.getElementById("search-input");
  const cartCounter = document.getElementById("cart-counter");
  const metricTotalProducts = document.getElementById("metric-total-products");
  const metricTotalTransactions = document.getElementById("metric-total-transactions");
  const metricTotalRevenue = document.getElementById("metric-total-revenue");

  let activeCategory = "Semua";
  let currentSearch = "";
  let cachedProducts = [];

  async function updateBadge() {
    const cart = await SharedApp.getCart();
    const totalCount = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    if (cartCounter) cartCounter.textContent = totalCount;
  }

  // Hitung jumlah transaksi & total pendapatan (format ringkas K/M/B)
  async function renderAdminOrderMetrics() {
    if (!user || user.role !== "admin") return;

    const orders = await SharedApp.getAllOrders();
    const completedOrders = orders.filter(o => o.status === "Selesai");

    if (metricTotalTransactions) {
      metricTotalTransactions.textContent = `${SharedApp.formatCompactNumber(completedOrders.length)} Transaksi`;
      metricTotalTransactions.title = `${completedOrders.length} Transaksi`;
    }

    if (metricTotalRevenue) {
      const totalRevenue = completedOrders.reduce(
        (sum, o) => sum + (Number(o.total_price) || 0),
        0
      );
      metricTotalRevenue.textContent = SharedApp.formatCompactRupiah(totalRevenue);
      metricTotalRevenue.title = SharedApp.formatRupiah(totalRevenue);
    }
  }

  // Atur tampilan header & sidebar sesuai status login
  if (user && user.role === "admin") {
    if (sidebar) sidebar.classList.remove("hidden");
    if (toggleBtn) toggleBtn.classList.remove("hidden");
    if (buyerLogo) buyerLogo.classList.add("hidden");
    if (adminMetrics) adminMetrics.classList.remove("hidden");
    if (headerUserArea) headerUserArea.innerHTML = `<span class="badge-admin">Mode Admin</span>`;
  } else {
    if (sidebar) sidebar.classList.add("hidden");
    if (toggleBtn) toggleBtn.classList.add("hidden");
    if (buyerLogo) buyerLogo.classList.remove("hidden");
    if (adminMetrics) adminMetrics.classList.add("hidden");

    if (user && user.name) {
      const initial = user.name.charAt(0).toUpperCase();
      if (headerUserArea) {
        headerUserArea.innerHTML = `
          <div class="header-user-profile" style="gap: 12px;">
            <a href="pesanan.html" class="btn-auth-link" style="background-color: #eef2ff; color: #4f46e5; border: 1px solid #c7d2fe;">
              <i class="fa-solid fa-box-open"></i> Pesanan Saya
            </a>
            <a href="profil.html" title="Edit Profil Saya" style="text-decoration: none; display: flex; align-items: center; gap: 8px; color: inherit;">
              <div class="user-avatar-circle">${initial}</div>
              <div class="user-meta-info">
                <span class="user-meta-name">${user.name}</span>
                <span class="user-meta-role" style="color: #4f46e5; font-weight: 600;">Edit Profil <i class="fa-solid fa-pen-to-square" style="font-size: 9px;"></i></span>
              </div>
            </a>
            <button onclick="SharedApp.logout()" title="Keluar Akun" class="btn-logout">
              <i class="fa-solid fa-arrow-right-from-bracket"></i>
            </button>
          </div>
        `;
      }
    } else {
      if (headerUserArea) {
        headerUserArea.innerHTML = `
          <a href="login.html" class="btn-auth-link">
            <i class="fa-solid fa-user"></i> Masuk / Daftar
          </a>
        `;
      }
    }
  }

  async function renderFilters() {
    if (!categoryFilters) return;
    const cats = await SharedApp.getCategories();
    const catNames = cats.map(c => c.name);
    const filterList = ["Semua", ...catNames];

    categoryFilters.innerHTML = filterList.map(cat => `
      <button class="filter-btn ${cat === activeCategory ? 'active' : ''}" data-cat="${cat}">
        ${cat}
      </button>
    `).join("");

    categoryFilters.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        categoryFilters.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeCategory = btn.dataset.cat;
        renderProducts(false);
      });
    });
  }

  async function renderProducts(refetch = true) {
    if (!productGrid) return;

    if (refetch) {
      productGrid.innerHTML = `<p style="color:#64748b; padding: 1rem;">Memuat produk...</p>`;
      cachedProducts = await SharedApp.getProducts();
      if (metricTotalProducts) {
        metricTotalProducts.textContent = `${cachedProducts.length} Item`;
      }
    }

    const cart = await SharedApp.getCart();

    const filtered = cachedProducts.filter(p => {
      const matchCat = activeCategory === "Semua" || p.category === activeCategory;
      const matchSearch = p.name.toLowerCase().includes(currentSearch.toLowerCase());
      return matchCat && matchSearch;
    });

    if (filtered.length === 0) {
      productGrid.innerHTML = `
        <div class="empty-state">
          <i class="fa-regular fa-folder-open"></i>
          <p>Tidak ada produk yang cocok.</p>
        </div>
      `;
      return;
    }

    productGrid.innerHTML = filtered.map(item => {
      const stock = Number(item.stock) || 0;
      const isOutOfStock = stock <= 0;
      const cartItem = cart.find(c => String(c.id) === String(item.id));
      const inCartQty = cartItem ? (Number(cartItem.quantity) || 0) : 0;
      const isMaxInCart = !isOutOfStock && inCartQty >= stock;
      const hasDiscount = item.discount > 0;

      return `
        <div class="product-card ${isOutOfStock ? 'is-out-of-stock' : ''}">
          <div>
            <div class="product-image-box">
              <img src="${item.picture}" alt="${item.name}" class="product-image" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80'">
              <span class="product-badge">${item.category}</span>
              ${hasDiscount ? `
                <span style="position: absolute; top: 10px; right: 10px; background: #e11d48; color: #fff; font-size: 0.7rem; font-weight: 800; padding: 3px 8px; border-radius: 6px; box-shadow: 0 2px 6px rgba(225,29,72,0.35);">
                  -${item.discount}%
                </span>
              ` : ''}
              ${isOutOfStock ? '<span class="sold-out-overlay">Habis</span>' : ''}
            </div>
            <div class="product-info">
              <div class="product-meta" style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <i class="fa-solid fa-star"></i>
                  <span class="rating-val">${item.rating}</span>
                </div>
                <span style="font-size: 0.7rem; color: ${isOutOfStock ? '#ef4444' : '#64748b'}; font-weight: 600;">
                  Stok: ${stock}${inCartQty > 0 ? ` (Di keranjang: ${inCartQty})` : ''}
                </span>
              </div>

              ${hasDiscount && item.remainingLabel ? `
                <div style="font-size: 0.68rem; color: #e11d48; font-weight: 600; margin-bottom: 4px;">
                  <i class="fa-regular fa-clock"></i> Promo berakhir dalam ${item.remainingLabel}
                </div>
              ` : ''}

              <h4 class="product-title" style="margin-bottom: 4px;">${item.name}</h4>
              
              <p class="product-desc" style="font-size: 0.75rem; color: #64748b; line-height: 1.4; margin-bottom: 8px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                ${item.description ? item.description : '<span style="color: #cbd5e1; font-style: italic;">Tidak ada deskripsi</span>'}
              </p>

              ${hasDiscount ? `
                <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                  <p class="product-price" style="color: #e11d48; margin: 0;">${SharedApp.formatRupiah(item.finalPrice)}</p>
                  <span style="font-size: 0.75rem; color: #94a3b8; text-decoration: line-through;">${SharedApp.formatRupiah(item.price)}</span>
                </div>
              ` : `
                <p class="product-price">${SharedApp.formatRupiah(item.price)}</p>
              `}
            </div>
          </div>
          <div class="product-action">
            ${isOutOfStock ? `
              <button class="btn-buy btn-disabled" disabled style="background-color: #94a3b8; cursor: not-allowed; opacity: 0.85;">
                <i class="fa-solid fa-ban"></i> stok barang sudah habis
              </button>
            ` : isMaxInCart ? `
              <button class="btn-buy btn-disabled" disabled style="background-color: #94a3b8; cursor: not-allowed; opacity: 0.85;">
                <i class="fa-solid fa-check"></i> Maksimal Stok (${stock})
              </button>
            ` : `
              <button onclick="addToCart(${item.id})" class="btn-buy">
                <i class="fa-solid fa-cart-plus"></i> Beli / Tambah
              </button>
            `}
          </div>
        </div>
      `;
    }).join("");
  }

  window.addToCart = async (productId) => {
    const res = await SharedApp.addToCart(productId);
    if (res.success) {
      await updateBadge();
      await renderProducts(false);
      SharedApp.showToast(res.message);
    } else if (res.requireLogin) {
      SharedApp.showToast(res.message);
      setTimeout(() => {
        window.location.href = "login.html";
      }, 1200);
    } else if (!res.silent && res.message) {
      await renderProducts(true);
      SharedApp.showToast(res.message);
    }
  };

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      currentSearch = e.target.value;
      renderProducts(false);
    });
  }

  // Otomatis segarkan angka transaksi & pendapatan saat admin kembali ke tab dashboard
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && user && user.role === "admin") {
      renderAdminOrderMetrics();
    }
  });

  await renderFilters();
  await renderProducts(true);
  await renderAdminOrderMetrics();
  await updateBadge();
});
