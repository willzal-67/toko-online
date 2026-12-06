document.addEventListener("DOMContentLoaded", async () => {
  const cartEmpty = document.getElementById("cart-empty");
  const cartContent = document.getElementById("cart-content");
  const cartItemsList = document.getElementById("cart-items-list");
  const cartItemCount = document.getElementById("cart-item-count");
  const cartSubtotal = document.getElementById("cart-subtotal");
  const cartGrandTotal = document.getElementById("cart-grand-total");
  const btnCheckout = document.getElementById("btn-checkout");

  async function renderCart() {
    const user = await SharedApp.getCurrentUser();
    if (!user) {
      if (cartEmpty) cartEmpty.classList.remove("hidden");
      if (cartContent) cartContent.classList.add("hidden");
      return;
    }

    const [cart, products] = await Promise.all([
      SharedApp.getCart(),
      SharedApp.getProducts()
    ]);

    if (!cart || cart.length === 0) {
      if (cartEmpty) cartEmpty.classList.remove("hidden");
      if (cartContent) cartContent.classList.add("hidden");
      return;
    }

    if (cartEmpty) cartEmpty.classList.add("hidden");
    if (cartContent) cartContent.classList.remove("hidden");

    let totalQuantity = 0;
    let totalPrice = 0;

    cartItemsList.innerHTML = cart.map(item => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.price) || 0;
      totalQuantity += qty;
      totalPrice += price * qty;

      const prod = products.find(p => String(p.id) === String(item.id));
      const maxStock = prod ? (Number(prod.stock) || 0) : 0;
      const isMaxReached = qty >= maxStock;
      const itemImg = item.picture || item.image || (prod && prod.picture) || "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80";

      return `
        <div class="cart-item-row" style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; display: flex; align-items: center; justify-content: space-between; gap: 1rem;">
          <div style="display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0;">
            <img src="${itemImg}" alt="${item.name}" style="width: 55px; height: 55px; object-fit: cover; border-radius: 8px; flex-shrink: 0;" onerror="this.src='https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500&q=80'">
            <div style="overflow: hidden;">
              <h4 style="font-size: 0.85rem; font-weight: 700; color: #1e293b; margin-bottom: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.name}</h4>
              <p style="font-size: 0.8rem; font-weight: 700; color: #4f46e5;">${SharedApp.formatRupiah(price)}</p>
              <span style="font-size: 0.7rem; color: ${isMaxReached ? '#e11d48' : '#64748b'};">
                Stok tersedia: ${maxStock} ${isMaxReached ? '(Maksimal tercapai)' : ''}
              </span>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 12px; flex-shrink: 0;">
            <div class="qty-control-box" style="display: flex; align-items: center; border: 1px solid #cbd5e1; border-radius: 6px;">
              <button onclick="updateQty('${item.id}', -1)" class="btn-qty" style="width: 28px; height: 28px; border: none; background: none; font-weight: bold; cursor: pointer;">−</button>
              <span class="qty-number" style="padding: 0 8px; font-weight: bold; font-size: 0.8rem;">${qty}</span>
              <button onclick="updateQty('${item.id}', 1)" class="btn-qty" ${isMaxReached ? 'disabled' : ''} style="width: 28px; height: 28px; border: none; background: none; font-weight: bold; ${isMaxReached ? 'color: #cbd5e1; cursor: not-allowed;' : 'cursor: pointer;'}">+</button>
            </div>

            <button onclick="deleteItem('${item.id}')" class="btn-remove-item" title="Hapus produk" style="color: #ef4444; font-size: 1rem; border: none; background: none; cursor: pointer; padding: 4px;">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </div>
      `;
    }).join("");

    if (cartItemCount) cartItemCount.textContent = totalQuantity;
    if (cartSubtotal) cartSubtotal.textContent = SharedApp.formatRupiah(totalPrice);
    if (cartGrandTotal) cartGrandTotal.textContent = SharedApp.formatRupiah(totalPrice);
  }

  window.updateQty = async (productId, delta) => {
    const res = await SharedApp.updateCartQuantity(productId, delta);
    if (!res.success && !res.silent && res.message) {
      SharedApp.showToast(res.message);
    }
    await renderCart();
  };

  window.deleteItem = async (productId) => {
    await SharedApp.removeFromCart(productId);
    SharedApp.showToast("Produk dihapus dari keranjang.");
    await renderCart();
  };

  if (btnCheckout) {
    btnCheckout.addEventListener("click", async () => {
      const user = await SharedApp.getCurrentUser();
      if (!user) {
        alert("Silakan login atau daftar terlebih dahulu untuk melakukan pembayaran.");
        window.location.href = "login.html";
        return;
      }

      const address = prompt("Masukkan alamat pengiriman lengkap Anda (Nama Jalan, RT/RW, Kecamatan, Kota):");
      if (address === null) return; // Pembeli menekan Batal
      if (!address.trim()) {
        SharedApp.showToast("Alamat pengiriman tidak boleh kosong!");
        return;
      }

      btnCheckout.disabled = true;
      const result = await SharedApp.checkoutCart(address.trim());
      btnCheckout.disabled = false;

      if (result.success) {
        SharedApp.showToast(result.message);
        setTimeout(() => {
          window.location.href = "pesanan.html";
        }, 1200);
      } else {
        SharedApp.showToast(result.message);
        await renderCart();
      }
    });
  }

  await renderCart();
});