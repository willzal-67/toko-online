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

  const statLoggedIn = document.getElementById("stat-logged-in");
  const statTodayLogin = document.getElementById("stat-today-login");
  const statTotalUsers = document.getElementById("stat-total-users");

  let cachedUsers = [];
  let activeFilter = "logged_in";
  let currentSearch = "";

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
    const loggedInUsers = cachedUsers.filter(u => u.lastLogin !== null);
    const todayUsers = loggedInUsers.filter(u => isToday(u.lastLogin));

    if (statLoggedIn) statLoggedIn.textContent = `${loggedInUsers.length} Akun`;
    if (statTodayLogin) statTodayLogin.textContent = `${todayUsers.length} Akun`;
    if (statTotalUsers) statTotalUsers.textContent = `${cachedUsers.length} Akun`;
  }

  function renderTable() {
    if (!tableBody) return;

    const filtered = cachedUsers.filter(u => {
      const matchFilter = activeFilter === "all" ? true : u.lastLogin !== null;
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
            ${hasLoggedIn ? `
              <span style="background: #ecfdf5; color: #059669; font-size: 0.7rem; font-weight: 700; padding: 3px 10px; border-radius: 999px;">
                <i class="fa-solid fa-circle-check"></i> Tercatat
              </span>
            ` : `
              <span style="background: #f8fafc; color: #94a3b8; border: 1px solid #e2e8f0; font-size: 0.7rem; font-weight: 600; padding: 3px 10px; border-radius: 999px;">
                Menunggu Login
              </span>
            `}
          </td>
        </tr>
      `;
    }).join("");
  }

  async function loadUsers(showNotif = false) {
    if (tableBody) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; color: #94a3b8; padding: 24px;">Memuat riwayat login...</td>
        </tr>
      `;
    }
    cachedUsers = await SharedApp.getUsers();
    updateStats();
    renderTable();
    if (showNotif) {
      SharedApp.showToast("Data aktivitas login berhasil diperbarui.");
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
    btnRefresh.addEventListener("click", () => loadUsers(true));
  }

  await loadUsers(false);
});