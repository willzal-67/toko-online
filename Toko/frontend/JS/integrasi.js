// --- MODULE PENYIMPANAN & INTEGRASI API BACKEND ---
const SharedApp = (() => {
  const API_BASE_URL = "https://tokonline-backend.vercel.app/api";
  const DEFAULT_PICTURE = "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80";

  let isCartBusy = false;

  function mapUserFromDB(u) {
    if (!u) return null;
    return {
      id: Number(u.id_user),
      id_user: Number(u.id_user),
      name: u.name,
      email: u.email,
      password: u.password,
      role: u.role,
      lastNameChange: Number(u.last_name_change) || 0,
      lastSecurityChange: Number(u.last_security_change) || 0
    };
  }

  // Simpan HANYA ID sesi login di localStorage (data profil tidak disimpan di localStorage)
  function getSessionInfo() {
    try {
      return JSON.parse(localStorage.getItem("mpshop_current_user")) || null;
    } catch (e) {
      return null;
    }
  }

  function setCurrentUser(user) {
    if (user && (user.id_user || user.id)) {
      localStorage.setItem("mpshop_current_user", JSON.stringify({
        id_user: Number(user.id_user || user.id),
        role: user.role
      }));
    } else {
      localStorage.removeItem("mpshop_current_user");
    }
  }

  // Selalu ambil data user terbaru langsung dari PostgreSQL
  async function getCurrentUser() {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId) return null;

    try {
      const response = await fetch(`${API_BASE_URL}/users/${userId}`);
      if (response.status === 404) {
        setCurrentUser(null);
        return null;
      }
      if (!response.ok) throw new Error("Gagal mengambil data user");
      const result = await response.json();
      return mapUserFromDB(result.user);
    } catch (error) {
      console.error("Error getCurrentUser:", error);
      return null;
    }
  }

  // Ambil semua daftar user beserta waktu terakhir login (untuk Admin)
  async function getUsers() {
    try {
      const response = await fetch(`${API_BASE_URL}/users`);
      if (!response.ok) throw new Error("Gagal mengambil daftar pengguna");
      const rows = await response.json();

      return rows.map(u => ({
        id: Number(u.id_user),
        name: u.name,
        email: u.email,
        role: u.role,
        lastLogin: u.last_login || null,
        isOnline: Boolean(u.is_online)
      }));
    } catch (error) {
      console.error("Error getUsers:", error);
      showToast("Gagal memuat data aktivitas login pengguna.");
      return [];
    }
  }

  async function registerUser(name, email, password) {
    try {
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, user: mapUserFromDB(result.user) };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function loginUser(email, password) {
    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json();
      if (response.ok && result.user) {
        const mapped = mapUserFromDB(result.user);
        setCurrentUser(mapped);
        return { success: true, user: mapped };
      }
      return { success: false, message: result.message || "Email atau kata sandi salah." };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function logout() {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;

    if (userId) {
      try {
        await fetch(`${API_BASE_URL}/logout/${userId}`, {
          method: "POST",
          keepalive: true
        });
      } catch (error) {
        console.error("Gagal mengirim status logout:", error);
      }
    }

    setCurrentUser(null);
    window.location.href = "index.html";
  }

  async function sendHeartbeat() {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId) return;

    try {
      await fetch(`${API_BASE_URL}/users/${userId}/heartbeat`, {
        method: "POST"
      });
    } catch (e) {
      // Abaikan jika koneksi sedang terputus sementara
    }
  }

  // Jalankan heartbeat saat halaman dibuka & setiap 30 detik jika user sedang login
  if (getSessionInfo()) {
    sendHeartbeat();
    setInterval(sendHeartbeat, 30000);
  }

  async function updateUserProfile(updatedFields) {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;

    if (!userId || session.role === "admin") {
      return { success: false, message: "Akses tidak diizinkan untuk admin." };
    }

    try {
      const payload = {};
      if (updatedFields.name !== undefined) payload.name = updatedFields.name;
      if (updatedFields.password !== undefined) payload.password = updatedFields.password;

      const response = await fetch(`${API_BASE_URL}/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();

      if (response.ok && result.user) {
        return { success: true, user: mapUserFromDB(result.user) };
      }
      return { success: false, message: result.message || "Gagal memperbarui profil." };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function deleteUserAccount(userId) {
    const session = getSessionInfo();
    const targetId = typeof userId === "number" ? userId : (session ? (session.id_user || session.id) : null);

    if (!targetId) return { success: false, message: "ID akun tidak ditemukan." };

    try {
      const response = await fetch(`${API_BASE_URL}/users/${targetId}`, {
        method: "DELETE"
      });
      if (response.ok) {
        setCurrentUser(null);
        return { success: true };
      }
      const result = await response.json();
      return { success: false, message: result.message || "Gagal menghapus akun." };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  // --- KELOLA KATEGORI ---
  async function getCategories() {
    try {
      const response = await fetch(`${API_BASE_URL}/categories`);
      if (!response.ok) throw new Error("Gagal mengambil data kategori");
      const rows = await response.json();
      return rows.map(cat => ({
        id: cat.id_category,
        name: cat.name_category,
        description: cat.desc_category || ""
      }));
    } catch (error) {
      showToast("Gagal terhubung ke server (Kategori).");
      return [];
    }
  }

  async function saveCategory(catData) {
    try {
      const response = await fetch(`${API_BASE_URL}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_category: catData.name,
          desc_category: catData.description || ""
        })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, data: result.data };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function updateCategory(catId, updatedData) {
    try {
      const response = await fetch(`${API_BASE_URL}/categories/${catId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_category: updatedData.name,
          desc_category: updatedData.description || ""
        })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, data: result.data };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function deleteCategory(catId) {
    try {
      const response = await fetch(`${API_BASE_URL}/categories/${catId}`, {
        method: "DELETE"
      });
      const result = await response.json();
      return { success: response.ok, message: result.message };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  // --- KELOLA DISKON ---
  async function getDiscounts() {
    try {
      const response = await fetch(`${API_BASE_URL}/discounts`);
      if (!response.ok) return [];
      const rows = await response.json();
      return rows.map(disc => ({
        id: disc.id_discount,
        percentage: Number(disc.percentage) || 0
      }));
    } catch (error) {
      return [];
    }
  }

  // --- KELOLA PRODUK ---
  async function getProducts() {
    try {
      const response = await fetch(`${API_BASE_URL}/products`);
      if (!response.ok) throw new Error("Gagal mengambil data produk");
      const rows = await response.json();

      return rows.map(prod => {
        const basePrice = Number(prod.price) || 0;
        const discount = Number(prod.discount_percentage) || 0;
        const finalPrice = discount > 0
          ? Math.round(basePrice - (basePrice * discount / 100))
          : basePrice;

        let remainingDays = null;
        let remainingLabel = null;
        if (discount > 0 && prod.discount_end_at) {
          const diffMs = new Date(prod.discount_end_at).getTime() - Date.now();
          if (diffMs > 0) {
            const totalMinutes = Math.floor(diffMs / (60 * 1000));
            const days = Math.floor(totalMinutes / (24 * 60));
            const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
            const minutes = totalMinutes % 60;

            remainingDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

            if (days > 0 && hours > 0) {
              remainingLabel = `${days} hari ${hours} jam`;
            } else if (days > 0) {
              remainingLabel = `${days} hari`;
            } else if (hours > 0) {
              remainingLabel = `${hours} jam ${minutes} menit`;
            } else {
              remainingLabel = `${minutes > 0 ? minutes : 1} menit`;
            }
          } else {
            remainingDays = 0;
          }
        }
        
        return {
          id: prod.id_product,
          name: prod.name_product,
          description: prod.desc_product || "",
          categoryId: prod.id_category,
          category: prod.name_category || "Tanpa Kategori",
          price: basePrice,
          finalPrice,
          discountId: prod.id_discount || 101,
          discount,
          discountEndAt: prod.discount_end_at || null,
          remainingDays,
          remainingLabel,
          stock: Number(prod.stock) || 0,
          rating: 4.9,
          picture: prod.picture || DEFAULT_PICTURE
        };
      });
    } catch (error) {
      console.error("Error getProducts:", error);
      showToast("Gagal terhubung ke server (Produk).");
      return [];
    }
  }

  async function saveProduct(product) {
    try {
      const response = await fetch(`${API_BASE_URL}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_product: product.name,
          desc_product: product.description || "",
          stock: Number(product.stock),
          price: Number(product.price),
          id_category: Number(product.categoryId),
          picture: product.picture || DEFAULT_PICTURE,
          id_discount: product.discountId ? Number(product.discountId) : 101,
          discount_days: product.discountDays ? Number(product.discountDays) : null
        })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, data: result.data };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function updateProduct(productId, updatedData) {
    try {
      const response = await fetch(`${API_BASE_URL}/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name_product: updatedData.name,
          desc_product: updatedData.description || "",
          stock: Number(updatedData.stock),
          price: Number(updatedData.price),
          id_category: Number(updatedData.categoryId),
          picture: updatedData.picture || DEFAULT_PICTURE,
          id_discount: updatedData.discountId ? Number(updatedData.discountId) : 101,
          discount_days: updatedData.discountDays ? Number(updatedData.discountDays) : null
        })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, data: result.data };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  async function deleteProduct(productId) {
    try {
      const response = await fetch(`${API_BASE_URL}/products/${productId}`, {
        method: "DELETE"
      });
      const result = await response.json();
      return { success: response.ok, message: result.message };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  // --- KELOLA KERANJANG BELANJA PER AKUN (DATABASE) ---
  async function getCart() {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId || session.role === "admin") return [];

    try {
      const response = await fetch(`${API_BASE_URL}/cart/${userId}`);
      if (!response.ok) return [];
      const rows = await response.json();

      return rows.map(item => {
        const basePrice = Number(item.price) || 0;
        const discount = Number(item.discount_percentage) || 0;
        const finalPrice = discount > 0
          ? Math.round(basePrice - (basePrice * discount / 100))
          : basePrice;

        return {
          id: item.id_product,
          name: item.name_product,
          price: finalPrice,
          originalPrice: basePrice,
          discount,
          picture: item.picture || DEFAULT_PICTURE,
          image: item.picture || DEFAULT_PICTURE,
          category: item.name_category || "Tanpa Kategori",
          quantity: Number(item.quantity) || 1
        };
      });
    } catch (error) {
      return [];
    }
  }

  async function addToCart(productId) {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;

    if (!userId) {
      return { success: false, requireLogin: true, message: "Silakan masuk / login terlebih dahulu untuk berbelanja!" };
    }
    if (session.role === "admin") {
      return { success: false, message: "Mode Admin tidak dapat menambahkan barang ke keranjang." };
    }

    if (isCartBusy) return { success: false, silent: true };

    isCartBusy = true;
    try {
      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_user: userId,
          id_product: Number(productId),
          quantity: 1
        })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    } finally {
      isCartBusy = false;
    }
  }

  async function updateCartQuantity(productId, delta) {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId) return { success: false };

    if (isCartBusy) return { success: false, silent: true };

    isCartBusy = true;
    try {
      const response = await fetch(`${API_BASE_URL}/cart`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_user: userId,
          id_product: Number(productId),
          delta: Number(delta)
        })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    } finally {
      isCartBusy = false;
    }
  }

  async function removeFromCart(productId) {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId) return;

    try {
      await fetch(`${API_BASE_URL}/cart/${userId}/${Number(productId)}`, {
        method: "DELETE"
      });
    } catch (error) {
      console.error("Error removeFromCart:", error);
    }
  }

  async function checkoutCart(shippingAddress) {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId) {
      return { success: false, message: "Silakan login terlebih dahulu!" };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/checkout/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shipping_address: shippingAddress })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, order: result.order };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal saat checkout." };
    }
  }

  async function getUserOrders() {
    const session = getSessionInfo();
    const userId = session ? (session.id_user || session.id) : null;
    if (!userId) return [];

    try {
      const response = await fetch(`${API_BASE_URL}/orders/user/${userId}`);
      if (!response.ok) return [];
      return await response.json();
    } catch (error) {
      console.error("Error getUserOrders:", error);
      return [];
    }
  }

  async function getAllOrders() {
    try {
      const response = await fetch(`${API_BASE_URL}/orders`);
      if (!response.ok) return [];
      return await response.json();
    } catch (error) {
      console.error("Error getAllOrders:", error);
      return [];
    }
  }

  async function updateOrderStatus(orderId, status) {
    try {
      const response = await fetch(`${API_BASE_URL}/orders/${orderId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      const result = await response.json();
      return { success: response.ok, message: result.message, order: result.order };
    } catch (error) {
      return { success: false, message: "Koneksi ke server gagal." };
    }
  }

  // --- HELPER UI ---
  function formatRupiah(number) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0
    }).format(Number(number) || 0);
  }

  function formatCompactNumber(number) {
    const num = Number(number) || 0;
    const formatUnit = (val, suffix) => {
      const formatted = val.toFixed(2).replace(/\.?0+$/, "").replace(".", ",");
      return `${formatted}${suffix}`;
    };

    if (num >= 1_000_000_000) return formatUnit(num / 1_000_000_000, "M");
    if (num >= 1_000_000) return formatUnit(num / 1_000_000, "JT");
    if (num >= 1_000) return formatUnit(num / 1_000, "K");
    return String(num);
  }

  function formatCompactRupiah(number) {
    const num = Number(number) || 0;
    if (num < 1_000) {
      return formatRupiah(num);
    }
    return `Rp ${formatCompactNumber(num)}`;
  }

  function showToast(message) {
    if (!message) return;
    const toast = document.getElementById("toast");
    const toastMsg = document.getElementById("toast-message");
    if (!toast || !toastMsg) return;

    toastMsg.textContent = message;
    toast.classList.remove("hidden");
    setTimeout(() => {
      toast.classList.add("hidden");
    }, 2800);
  }

  function initSidebar() {
    const sidebar = document.getElementById("sidebar");
    const toggleBtn = document.getElementById("toggle-sidebar");
    const closeBtn = document.getElementById("close-sidebar-mobile");
    const overlay = document.getElementById("sidebar-overlay");

    if (!sidebar) return;

    // Pastikan tombol Keluar selalu muncul di bagian bawah sidebar
    if (!sidebar.querySelector('[onclick*="logout"]')) {
      const footer = document.createElement("div");
      footer.className = "sidebar-footer";
      footer.style.cssText = "padding: 12px 16px; border-top: 1px solid rgba(255, 255, 255, 0.1); margin-top: auto;";
      footer.innerHTML = `
        <button type="button" onclick="SharedApp.logout()" style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 10px 14px; background: rgba(239, 68, 68, 0.15); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 8px; font-size: 0.85rem; font-weight: 600; cursor: pointer;">
          <i class="fa-solid fa-arrow-right-from-bracket"></i>
          <span class="sidebar-text">Keluar Akun</span>
        </button>
      `;
      sidebar.appendChild(footer);
    }

    const isCollapsed = localStorage.getItem("mpshop_sidebar_collapsed") === "true";
    if (isCollapsed && window.innerWidth >= 768) {
      document.documentElement.classList.add("sidebar-collapsed");
      sidebar.classList.add("collapsed");
    } else {
      document.documentElement.classList.remove("sidebar-collapsed");
      sidebar.classList.remove("collapsed");
    }

    requestAnimationFrame(() => {
      document.documentElement.classList.add("ready");
    });

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        if (window.innerWidth < 768) {
          sidebar.classList.toggle("mobile-open");
          if (overlay) overlay.classList.toggle("hidden");
        } else {
          const willCollapse = !sidebar.classList.contains("collapsed");
          sidebar.classList.toggle("collapsed", willCollapse);
          document.documentElement.classList.toggle("sidebar-collapsed", willCollapse);
          localStorage.setItem("mpshop_sidebar_collapsed", willCollapse ? "true" : "false");
        }
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        sidebar.classList.remove("mobile-open");
        if (overlay) overlay.classList.add("hidden");
      });
    }

    if (overlay) {
      overlay.addEventListener("click", () => {
        sidebar.classList.remove("mobile-open");
        overlay.classList.add("hidden");
      });
    }
  }


  return {
    getCurrentUser,
    getUsers,
    setCurrentUser,
    registerUser,
    loginUser,
    updateUserProfile,
    deleteUserAccount,
    logout,
    sendHeartbeat,
    getCategories,
    saveCategory,
    updateCategory,
    deleteCategory,
    getDiscounts,
    getProducts,
    saveProduct,
    updateProduct,
    deleteProduct,
    getCart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    checkoutCart,
    getUserOrders,
    getAllOrders,
    updateOrderStatus,
    formatRupiah,
    formatCompactNumber,
    formatCompactRupiah,
    showToast,
    initSidebar
  };
})();
