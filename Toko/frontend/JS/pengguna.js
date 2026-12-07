document.addEventListener("DOMContentLoaded", async () => {
  const user = await SharedApp.getCurrentUser();
  if (!user || user.role !== "admin") {
    alert("Halaman ini hanya dapat diakses oleh Admin.");
    window.location.href = "index.html";
    return;
  }

  SharedApp.initSidebar();

  const tableBody = document.getElementById("user-login-list");
  const searchInput = document.getElementById("search-user-input");
  const btnRefresh = document.getElementById("btn-refresh-users");
  const filterGroup = document.getElementById("login-filter-group");

  const statOnlineUsers = document.getElementById("stat-online-users");
  const statTodayLogin = document.getElementById("stat-today-login");
  const statTotalUsers = document.getElementById("stat-total-users");

  let cachedUsers = [];
  let activeFilter = "all";
  let currentSearch = "";

  // Helper: Pastikan akun yang sedang aktif membuka halaman (Admin) selalu terbaca Online
  function isUserOnline(u) {
    return u.isOnline === true || u.id === user.id;
  }

  function formatRelativeTime(dateString) {
    if (!dateString) return "Belum pernah login";
    const diffMs = Date.now() - new Date(dateString).getTime();
    if (diffMs < 0) return "Baru saja";

    const minutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(diffMs / 3600000);
    const days = Math.floor(diffMs / 86400000);

    if (minutes < 1) return "Baru saja";
    if (minutes < 60) return `${minutes} menit lalu`;
    if (hours < 24) return `${hours} jam lalu`;
    return `${days} hari lalu`;
  }

  function formatExactDateTime(dateString) {
    if (!dateString) return "-";
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(dateString)) + " WIB";
  }

  function isToday(dateString) {
    if (!dateString) return false;
    const d = new Date(dateString);
    const now = new Date();
    return (
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  }

  function updateStats() {
    const onlineCount = cachedUsers.filter(isUserOnline).length;
    const todayUsers = cachedUsers.filter(u => u.lastLogin !== null && isToday(u.lastLogin));

    if (statOnlineUsers) statOnlineUsers.textContent = `${onlineCount} Akun`;
    if (statTodayLogin) statTodayLogin.textContent = `${todayUsers.length} Akun`;
    if (statTotalUsers) statTotalUsers.textContent = `${cachedUsers.length} Akun`;
  }

  function renderTable() {
    if (!tableBody) return;

    const filtered = cachedUsers.filter(u => {
      const onlineStatus = isUserOnline(u);
      let matchFilter = true;
      if (activeFilter === "online") matchFilter = onlineStatus;
      if (activeFilter === "offline") matchFilter = !onlineStatus;

      const keyword = currentSearch.toLowerCase();
      const matchSearch =
        u.name.toLowerCase().includes(keyword) ||
        u.email.toLowerCase().includes(keyword);
      return matchFilter && matchSearch;
    });

    if (filtered.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">
            Tidak ada data akun yang sesuai filter.
          </td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = filtered.map((u, idx) => {
      const initial = u.name.charAt(0).toUpperCase();
      const isAdmin = u.role === "admin";
      const hasLoggedIn = u.lastLogin !== null;
      const isOnlineNow = isUserOnline(u);

      return `
        <tr>
          <td><strong>${idx + 1}</strong></td>
          <td>
            <div style="display: flex; align-items: center; gap: 10px;">
              <div class="user-avatar-circle" style="width: 34px; height: 34px; font-size: 0.8rem; flex-shrink: 0;">
                ${initial}
              </div>
              <strong style="color: #1e293b;">${u.name}</strong>
            </div>
          </td>
          <td style="color: #475569; font-size: 0.8rem;">${u.email}</td>
          <td>
            ${isAdmin
              ? `<span class="cat-pill" style="background: #eef2ff; color: #4f46e5;">Admin</span>`
              : `<span class="cat-pill" style="background: #f1f5f9; color: #475569;">Pembeli</span>`
            }
          </td>
          <td>
            ${hasLoggedIn ? `
              <div style="font-weight: 700; color: #1e293b; font-size: 0.8rem;">${formatExactDateTime(u.lastLogin)}</div>
              <div style="font-size: 0.7rem; color: #64748b;">${formatRelativeTime(u.lastLogin)}</div>
            ` : `
              <span style="color: #94a3b8; font-style: italic; font-size: 0.75rem;">Belum pernah login</span>
            `}
          </td>
          <td>
            ${isOnlineNow ? `
              <span style="display: inline-flex; align-items: center; gap: 6px; background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; font-size: 0.72rem; font-weight: 700; padding: 4px 12px; border-radius: 999px;">
                <span style="width: 7px; height: 7px; background: #10b981; border-radius: 50%; display: inline-block;"></span>
                Online
              </span>
            ` : `
              <span style="display: inline-flex; align-items: center; gap: 6px; background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; font-size: 0.72rem; font-weight: 700; padding: 4px 12px; border-radius: 999px;">
                <span style="width: 7px; height: 7px; background: #94a3b8; border-radius: 50%; display: inline-block;"></span>
                Offline
              </span>
            `}
          </td>
        </tr>
      `;
    }).join("");
  }

  async function loadUsers(showNotif = false, showLoading = true) {
    if (tableBody && showLoading) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">Memuat status pengguna...</td>
        </tr>
      `;
    }
    cachedUsers = await SharedApp.getUsers();
    updateStats();
    renderTable();
    if (showNotif) {
      SharedApp.showToast("Status pengguna berhasil diperbarui.");
    }
  }

  if (filterGroup) {
    filterGroup.querySelectorAll(".filter-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        filterGroup.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        activeFilter = btn.dataset.filter;
        renderTable();
      });
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      currentSearch = e.target.value;
      renderTable();
    });
  }

  if (btnRefresh) {
    btnRefresh.addEventListener("click", () => loadUsers(true, true));
  }

  await loadUsers(false, true);

  // Perbarui status Online/Offline secara otomatis setiap 15 detik
  setInterval(() => loadUsers(false, false), 15000);
});
