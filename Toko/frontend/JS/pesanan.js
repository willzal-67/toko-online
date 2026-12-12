document.addEventListener("DOMContentLoaded", async () => {
  const user = await SharedApp.getCurrentUser();
  if (!user || user.role === "admin") {
    window.location.href = "index.html";
    return;
  }

  SharedApp.initSidebar();

  const ordersList = document.getElementById("orders-list");
  const filterGroup = document.getElementById("order-filter-group");
  const btnRefresh = document.getElementById("btn-refresh-orders");

  let cachedOrders = [];
  let activeStatus = "Semua";

  const STEPS = [
    { key: "Menunggu Diproses", label: "Menunggu Diproses", icon: "fa-clock" },
    { key: "Diproses", label: "Sedang Diproses", icon: "fa-box-open" },
    { key: "Barang Diantar", label: "Barang Diantar", icon: "fa-truck-fast" },
    { key: "Selesai", label: "Selesai", icon: "fa-circle-check" }
  ];

  function formatDate(dateStr) {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(dateStr)) + " WIB";
  }

  function renderStepper(status) {
    if (status === "Dibatalkan") {
      return `
        <div style="margin: 14px 0; padding: 10px 14px; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; color: #e11d48; font-size: 0.78rem; font-weight: 600;">
          <i class="fa-solid fa-circle-xmark"></i> Pesanan ini telah dibatalkan. Stok produk sudah dikembalikan.
        </div>
      `;
    }

    const currentIdx = STEPS.findIndex(s => s.key === status);

    return `
      <div class="order-stepper" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 14px 0; background: #f8fafc; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0;">
        ${STEPS.map((step, idx) => {
          const isDone = idx <= currentIdx;
          const isCurrent = idx === currentIdx;
          const color = isDone ? "#4f46e5" : "#94a3b8";
          const bg = isCurrent ? "#eef2ff" : "transparent";

          return `
            <div style="text-align: center; padding: 8px 4px; border-radius: 8px; background: ${bg}; border: 1px solid ${isCurrent ? '#c7d2fe' : 'transparent'};">
              <div style="width: 30px; height: 30px; border-radius: 50%; margin: 0 auto 6px; display: flex; align-items: center; justify-content: center; background: ${isDone ? '#4f46e5' : '#e2e8f0'}; color: ${isDone ? '#fff' : '#64748b'}; font-size: 0.75rem;">
                <i class="fa-solid ${step.icon}"></i>
              </div>
              <div style="font-size: 0.7rem; font-weight: ${isDone ? '700' : '500'}; color: ${color}; line-height: 1.25;">
                ${step.label}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderOrders() {
    if (!ordersList) return;

    const filtered = cachedOrders.filter(o =>
      activeStatus === "Semua" ? true : o.status === activeStatus
    );

    if (filtered.length === 0) {
      ordersList.innerHTML = `
        <div class="admin-card" style="padding: 3rem 1.5rem; text-align: center;">
          <i class="fa-solid fa-box-open" style="font-size: 2.5rem; color: #cbd5e1; margin-bottom: 12px;"></i>
          <h3 style="font-size: 1rem; color: #475569; margin-bottom: 6px;">Belum ada pesanan di kategori ini</h3>
          <p style="font-size: 0.8rem; color: #94a3b8; margin-bottom: 16px;">Yuk mulai belanja produk favoritmu di beranda!</p>
          <a href="index.html" class="btn-submit btn-indigo" style="display: inline-flex; width: auto; padding: 10px 20px; text-decoration: none;">
            Ke Beranda Belanja
          </a>
        </div>
      `;
      return;
    }

    ordersList.innerHTML = filtered.map(order => {
      const itemsHTML = (order.items || []).map(item => `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px dashed #e2e8f0;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <img src="${item.picture || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80'}" alt="${item.product_name}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 6px;">
            <div>
              <div style="font-size: 0.82rem; font-weight: 700; color: #1e293b;">${item.product_name}</div>
              <div style="font-size: 0.72rem; color: #64748b;">${item.quantity} x ${SharedApp.formatRupiah(item.price)}</div>
            </div>
          </div>
          <div style="font-size: 0.82rem; font-weight: 700; color: #334155;">
            ${SharedApp.formatRupiah(Number(item.price) * Number(item.quantity))}
          </div>
        </div>
      `).join("");

      let actionButtons = "";
      if (order.status === "Menunggu Diproses") {
        actionButtons = `
          <button onclick="handleBuyerStatus(${order.id_order}, 'Dibatalkan')" class="btn-submit" style="background: #fff1f2; color: #e11d48; border: 1px solid #fecdd3; width: auto; padding: 8px 14px; font-size: 0.75rem;">
            <i class="fa-solid fa-xmark"></i> Batalkan Pesanan
          </button>
        `;
      } else if (order.status === "Barang Diantar") {
        actionButtons = `
          <button onclick="handleBuyerStatus(${order.id_order}, 'Selesai')" class="btn-submit btn-emerald" style="width: auto; padding: 8px 16px; font-size: 0.75rem;">
            <i class="fa-solid fa-circle-check"></i> Pesanan Diterima
          </button>
        `;
      }

      return `
        <div class="admin-card" style="padding: 1.25rem; margin-bottom: 0;">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0;">
            <div>
              <span style="font-weight: 800; color: #4f46e5; font-size: 0.9rem;">Pesanan #ORD-${order.id_order}</span>
              <span style="font-size: 0.72rem; color: #64748b; margin-left: 8px;">• ${formatDate(order.created_at)}</span>
            </div>
            <span class="cat-pill" style="font-weight: 700;">${order.status}</span>
          </div>

          ${renderStepper(order.status)}

          <div style="font-size: 0.75rem; color: #475569; background: #f8fafc; padding: 8px 12px; border-radius: 6px; margin-bottom: 10px;">
            <i class="fa-solid fa-location-dot" style="color: #e11d48;"></i> <strong>Alamat Pengiriman:</strong> ${order.shipping_address}
          </div>

          <div>${itemsHTML}</div>

          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; margin-top: 12px; padding-top: 10px;">
            <div>
              <span style="font-size: 0.75rem; color: #64748b;">Total Pembayaran:</span>
              <strong style="font-size: 1rem; color: #4f46e5; margin-left: 6px;">${SharedApp.formatRupiah(order.total_price)}</strong>
            </div>
            <div>${actionButtons}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  window.handleBuyerStatus = async (orderId, newStatus) => {
    const confirmMsg = newStatus === "Dibatalkan"
      ? "Apakah Anda yakin ingin membatalkan pesanan ini?"
      : "Konfirmasi bahwa barang sudah Anda terima dengan baik?";
    if (!confirm(confirmMsg)) return;

    const res = await SharedApp.updateOrderStatus(orderId, newStatus);
    if (res.success) {
      SharedApp.showToast(res.message);
      await loadOrders(false);
    } else {
      SharedApp.showToast(res.message || "Gagal memperbarui status pesanan.");
    }
  };

  async function loadOrders(showNotif = false) {
    if (ordersList) {
      ordersList.innerHTML = `<p style="text-align: center; color: #94a3b8; padding: 2rem;">Memuat pesanan Anda...</p>`;
    }
    cachedOrders = await SharedApp.getUserOrders();
    renderOrders();
    if (showNotif) SharedApp.showToast("Status pesanan diperbarui.");
  }

  if (filterGroup) {
    filterGroup.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        filterGroup.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeStatus = btn.dataset.status;
        renderOrders();
      });
    });
  }

  if (btnRefresh) {
    btnRefresh.addEventListener("click", () => loadOrders(true));
  }

  await loadOrders(false);
});
