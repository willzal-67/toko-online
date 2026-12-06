document.addEventListener("DOMContentLoaded", async () => {
  const user = await SharedApp.getCurrentUser();
  if (!user || user.role !== "admin") {
    alert("Halaman ini hanya dapat diakses oleh Admin.");
    window.location.href = "index.html";
    return;
  }

  SharedApp.initSidebar();

  const ordersList = document.getElementById("admin-orders-list");
  const filterGroup = document.getElementById("admin-order-filter");
  const searchInput = document.getElementById("search-order-input");
  const btnRefresh = document.getElementById("btn-refresh-admin-orders");

  const statPending = document.getElementById("stat-pending");
  const statProcessing = document.getElementById("stat-processing");
  const statShipped = document.getElementById("stat-shipped");
  const statCompleted = document.getElementById("stat-completed");

  let cachedOrders = [];
  let activeStatus = "Semua";
  let currentSearch = "";

  function formatDate(dateStr) {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(dateStr)) + " WIB";
  }

  function getStatusBadge(status) {
    const styles = {
      "Menunggu Diproses": "background: #fef3c7; color: #b45309;",
      "Diproses": "background: #eef2ff; color: #4f46e5;",
      "Barang Diantar": "background: #e0f2fe; color: #0369a1;",
      "Selesai": "background: #ecfdf5; color: #047857;",
      "Dibatalkan": "background: #fff1f2; color: #be123c;"
    };
    return `<span style="${styles[status] || ''} font-size: 0.72rem; font-weight: 700; padding: 4px 12px; border-radius: 999px;">${status}</span>`;
  }

  function updateStats() {
    if (statPending) statPending.textContent = cachedOrders.filter(o => o.status === "Menunggu Diproses").length;
    if (statProcessing) statProcessing.textContent = cachedOrders.filter(o => o.status === "Diproses").length;
    if (statShipped) statShipped.textContent = cachedOrders.filter(o => o.status === "Barang Diantar").length;
    if (statCompleted) statCompleted.textContent = cachedOrders.filter(o => o.status === "Selesai").length;
  }

  function renderAdminOrders() {
    if (!ordersList) return;

    const filtered = cachedOrders.filter(o => {
      const matchStatus = activeStatus === "Semua" ? true : o.status === activeStatus;
      const kw = currentSearch.toLowerCase();
      const matchSearch =
        `#ord-${o.id_order}`.includes(kw) ||
        (o.buyer_name || "").toLowerCase().includes(kw) ||
        (o.buyer_email || "").toLowerCase().includes(kw);
      return matchStatus && matchSearch;
    });

    if (filtered.length === 0) {
      ordersList.innerHTML = `
        <div class="admin-card" style="padding: 2.5rem; text-align: center; color: #94a3b8;">
          Tidak ada pesanan yang cocok dengan filter saat ini.
        </div>
      `;
      return;
    }

    ordersList.innerHTML = filtered.map(order => {
      const itemsHTML = (order.items || []).map(item => `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; font-size: 0.8rem;">
          <span><strong>${item.product_name}</strong> &times; ${item.quantity}</span>
          <span style="font-weight: 600; color: #475569;">${SharedApp.formatRupiah(Number(item.price) * Number(item.quantity))}</span>
        </div>
      `).join("");

      let actionButtons = "";
      if (order.status === "Menunggu Diproses") {
        actionButtons = `
          <button onclick="handleAdminOrderStatus(${order.id_order}, 'Diproses')" class="btn-submit btn-indigo" style="width: auto; padding: 8px 16px; font-size: 0.75rem;">
            <i class="fa-solid fa-box-open"></i> Proses Pesanan
          </button>
          <button onclick="handleAdminOrderStatus(${order.id_order}, 'Dibatalkan')" class="btn-submit" style="background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; width: auto; padding: 8px 14px; font-size: 0.75rem;">
            <i class="fa-solid fa-xmark"></i> Tolak / Batal
          </button>
        `;
      } else if (order.status === "Diproses") {
        actionButtons = `
          <button onclick="handleAdminOrderStatus(${order.id_order}, 'Barang Diantar')" class="btn-submit" style="background: #0284c7; width: auto; padding: 8px 16px; font-size: 0.75rem;">
            <i class="fa-solid fa-truck-fast"></i> Antar Barang
          </button>
        `;
      } else if (order.status === "Barang Diantar") {
        actionButtons = `
          <button onclick="handleAdminOrderStatus(${order.id_order}, 'Selesai')" class="btn-submit btn-emerald" style="width: auto; padding: 8px 16px; font-size: 0.75rem;">
            <i class="fa-solid fa-circle-check"></i> Tandai Selesai
          </button>
        `;
      }

      return `
        <div class="admin-card" style="padding: 1.25rem; margin-bottom: 0;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0;">
            <div>
              <span style="font-weight: 800; color: #1e293b; font-size: 0.95rem;">#ORD-${order.id_order}</span>
              <span style="font-size: 0.75rem; color: #64748b; margin-left: 8px;">• ${formatDate(order.created_at)}</span>
              <div style="font-size: 0.78rem; color: #475569; margin-top: 4px;">
                <i class="fa-solid fa-user"></i> <strong>${order.buyer_name}</strong> (${order.buyer_email})
              </div>
            </div>
            <div>${getStatusBadge(order.status)}</div>
          </div>

          <div style="font-size: 0.75rem; color: #475569; background: #f8fafc; padding: 8px 12px; border-radius: 6px; margin: 10px 0;">
            <i class="fa-solid fa-location-dot" style="color: #e11d48;"></i> <strong>Alamat Tujuan:</strong> ${order.shipping_address}
          </div>

          <div>${itemsHTML}</div>

          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-top: 12px; padding-top: 10px;">
            <div>
              <span style="font-size: 0.75rem; color: #64748b;">Total Transaksi:</span>
              <strong style="font-size: 1rem; color: #4f46e5; margin-left: 6px;">${SharedApp.formatRupiah(order.total_price)}</strong>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">${actionButtons}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  window.handleAdminOrderStatus = async (orderId, nextStatus) => {
    const res = await SharedApp.updateOrderStatus(orderId, nextStatus);
    if (res.success) {
      SharedApp.showToast(res.message);
      await loadOrders(false);
    } else {
      SharedApp.showToast(res.message || "Gagal memperbarui status.");
    }
  };

  async function loadOrders(showNotif = false) {
    if (ordersList) {
      ordersList.innerHTML = `<p style="text-align: center; color: #94a3b8; padding: 2rem;">Memuat daftar pesanan...</p>`;
    }
    cachedOrders = await SharedApp.getAllOrders();
    updateStats();
    renderAdminOrders();
    if (showNotif) SharedApp.showToast("Daftar pesanan diperbarui.");
  }

  if (filterGroup) {
    filterGroup.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        filterGroup.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeStatus = btn.dataset.status;
        renderAdminOrders();
      });
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      currentSearch = e.target.value;
      renderAdminOrders();
    });
  }

  if (btnRefresh) {
    btnRefresh.addEventListener("click", () => loadOrders(true));
  }

  await loadOrders(false);
});