document.addEventListener("DOMContentLoaded", async () => {
  const initialUser = await SharedApp.getCurrentUser();

  if (!initialUser || initialUser.role === "admin") {
    alert("Akses hanya diperuntukkan bagi akun pembeli.");
    window.location.href = "index.html";
    return;
  }

  const profileAvatar = document.getElementById("profile-avatar");
  const profileDisplayName = document.getElementById("profile-display-name");
  const profileDisplayEmail = document.getElementById("profile-display-email");

  const formName = document.getElementById("form-edit-name");
  const inputName = document.getElementById("input-name");
  const btnSaveName = document.getElementById("btn-save-name");
  const nameStatusBox = document.getElementById("name-status-box");

  const formSecurity = document.getElementById("form-edit-security");
  const inputEmail = document.getElementById("input-email");
  const inputNewPassword = document.getElementById("input-new-password");
  const inputCurrentPassword = document.getElementById("input-current-password");
  const btnSaveSecurity = document.getElementById("btn-save-security");
  const securityStatusBox = document.getElementById("security-status-box");

  const btnLogoutProfile = document.getElementById("btn-logout-profile");
  const btnDeleteAccount = document.getElementById("btn-delete-account");

  const originalBtnNameHTML = btnSaveName ? btnSaveName.innerHTML : "Simpan Nama";
  const originalBtnSecHTML = btnSaveSecurity ? btnSaveSecurity.innerHTML : "Simpan Kata Sandi";

  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const NAME_COOLDOWN_MS = 7 * MS_PER_DAY;      // 7 Hari
  const SECURITY_COOLDOWN_MS = 30 * MS_PER_DAY; // 30 Hari

  function setInputLocked(inputEl, locked) {
    if (!inputEl) return;
    inputEl.disabled = locked;
    inputEl.readOnly = locked;
    inputEl.tabIndex = locked ? -1 : 0;

    if (locked) {
      inputEl.setAttribute("disabled", "disabled");
      inputEl.setAttribute("readonly", "readonly");
      inputEl.style.setProperty("background-color", "#e2e8f0", "important");
      inputEl.style.setProperty("color", "#64748b", "important");
      inputEl.style.setProperty("border-color", "#cbd5e1", "important");
      inputEl.style.setProperty("cursor", "not-allowed", "important");
      inputEl.style.setProperty("pointer-events", "none", "important");
      inputEl.style.setProperty("user-select", "none", "important");
    } else {
      inputEl.removeAttribute("disabled");
      inputEl.removeAttribute("readonly");
      inputEl.style.removeProperty("background-color");
      inputEl.style.removeProperty("color");
      inputEl.style.removeProperty("border-color");
      inputEl.style.removeProperty("cursor");
      inputEl.style.removeProperty("pointer-events");
      inputEl.style.removeProperty("user-select");
    }
  }

  function setButtonLocked(btnEl, locked, originalHTML) {
    if (!btnEl) return;
    btnEl.disabled = locked;

    if (locked) {
      btnEl.setAttribute("disabled", "disabled");
      btnEl.innerHTML = `<i class="fa-solid fa-lock"></i> Terkunci`;
      btnEl.style.setProperty("background-color", "#94a3b8", "important");
      btnEl.style.setProperty("border-color", "#94a3b8", "important");
      btnEl.style.setProperty("color", "#ffffff", "important");
      btnEl.style.setProperty("opacity", "0.8", "important");
      btnEl.style.setProperty("cursor", "not-allowed", "important");
      btnEl.style.setProperty("pointer-events", "none", "important");
    } else {
      btnEl.removeAttribute("disabled");
      btnEl.innerHTML = originalHTML;
      btnEl.style.removeProperty("background-color");
      btnEl.style.removeProperty("border-color");
      btnEl.style.removeProperty("color");
      btnEl.style.removeProperty("opacity");
      btnEl.style.removeProperty("cursor");
      btnEl.style.removeProperty("pointer-events");
    }
  }

  function formatRemainingTime(ms) {
    const days = Math.floor(ms / MS_PER_DAY);
    const hours = Math.floor((ms % MS_PER_DAY) / (60 * 60 * 1000));
    const minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));

    if (days > 0) return `${days} hari ${hours} jam lagi`;
    if (hours > 0) return `${hours} jam ${minutes} menit lagi`;
    return `${minutes > 0 ? minutes : 1} menit lagi`;
  }

  async function renderProfileView() {
    const user = await SharedApp.getCurrentUser();
    if (!user) return;
    const now = Date.now();

    if (profileAvatar) profileAvatar.textContent = user.name.charAt(0).toUpperCase();
    if (profileDisplayName) profileDisplayName.textContent = user.name;
    if (profileDisplayEmail) profileDisplayEmail.textContent = user.email;

    if (inputName) inputName.value = user.name;
    if (inputEmail) {
      inputEmail.value = user.email;
      setInputLocked(inputEmail, true);
    }

    // 1. Cooldown Ubah Nama (7 Hari) dari PostgreSQL
    const lastNameChange = Number(user.lastNameChange) || 0;
    const elapsedNameTime = now - lastNameChange;

    if (lastNameChange > 0 && elapsedNameTime < NAME_COOLDOWN_MS) {
      const remainingTime = NAME_COOLDOWN_MS - elapsedNameTime;
      if (nameStatusBox) {
        nameStatusBox.className = "alert-box error";
        nameStatusBox.innerHTML = `
          <i class="fa-solid fa-clock"></i> <strong>Batas Waktu Aktif:</strong> 
          Nama baru dapat diubah kembali dalam <strong>${formatRemainingTime(remainingTime)}</strong>.
        `;
      }
      setInputLocked(inputName, true);
      setButtonLocked(btnSaveName, true, originalBtnNameHTML);
    } else {
      if (nameStatusBox) {
        nameStatusBox.className = "alert-box success";
        nameStatusBox.innerHTML = `
          <i class="fa-solid fa-circle-check"></i> <strong>Siap:</strong> Anda dapat memperbarui nama lengkap Anda sekarang.
        `;
      }
      setInputLocked(inputName, false);
      setButtonLocked(btnSaveName, false, originalBtnNameHTML);
    }

    // 2. Cooldown Ubah Kata Sandi (30 Hari) dari PostgreSQL
    const lastSecurityChange = Number(user.lastSecurityChange) || 0;
    const elapsedSecurityTime = now - lastSecurityChange;

    if (lastSecurityChange > 0 && elapsedSecurityTime < SECURITY_COOLDOWN_MS) {
      const remainingSecTime = SECURITY_COOLDOWN_MS - elapsedSecurityTime;
      if (securityStatusBox) {
        securityStatusBox.className = "alert-box error";
        securityStatusBox.innerHTML = `
          <i class="fa-solid fa-lock"></i> <strong>Batas Waktu Aktif:</strong> 
          Kata sandi baru dapat diubah kembali dalam <strong>${formatRemainingTime(remainingSecTime)}</strong>.
        `;
      }
      setInputLocked(inputNewPassword, true);
      setInputLocked(inputCurrentPassword, true);
      setButtonLocked(btnSaveSecurity, true, originalBtnSecHTML);
    } else {
      if (securityStatusBox) {
        securityStatusBox.className = "alert-box success";
        securityStatusBox.innerHTML = `
          <i class="fa-solid fa-circle-check"></i> <strong>Siap:</strong> Anda dapat memperbarui kata sandi akun Anda sekarang.
        `;
      }
      setInputLocked(inputNewPassword, false);
      setInputLocked(inputCurrentPassword, false);
      setButtonLocked(btnSaveSecurity, false, originalBtnSecHTML);
    }
  }

  if (formName) {
    formName.addEventListener("submit", async (e) => {
      e.preventDefault();
      const user = await SharedApp.getCurrentUser();
      if (!user) return;

      const newName = inputName.value.trim();
      if (!newName) {
        SharedApp.showToast("Nama tidak boleh kosong!");
        return;
      }
      if (newName === user.name) {
        SharedApp.showToast("Nama baru sama dengan nama sebelumnya.");
        return;
      }

      setButtonLocked(btnSaveName, true, originalBtnNameHTML);
      const updateResult = await SharedApp.updateUserProfile({ name: newName });

      if (updateResult.success) {
        SharedApp.showToast("Nama berhasil diperbarui! Terkunci selama 7 hari.");
      } else {
        SharedApp.showToast(updateResult.message || "Gagal memperbarui nama.");
      }
      await renderProfileView();
    });
  }

  if (formSecurity) {
    formSecurity.addEventListener("submit", async (e) => {
      e.preventDefault();
      const user = await SharedApp.getCurrentUser();
      if (!user) return;

      const newPassword = inputNewPassword.value.trim();
      const currentPassword = inputCurrentPassword.value;

      if (!newPassword || newPassword.length < 4) {
        SharedApp.showToast("Kata sandi baru minimal 4 karakter!");
        inputNewPassword.focus();
        return;
      }
      if (currentPassword !== user.password) {
        SharedApp.showToast("Kata sandi saat ini tidak cocok!");
        inputCurrentPassword.focus();
        return;
      }
      if (newPassword === user.password) {
        SharedApp.showToast("Kata sandi baru tidak boleh sama dengan kata sandi saat ini!");
        inputNewPassword.focus();
        return;
      }

      setButtonLocked(btnSaveSecurity, true, originalBtnSecHTML);
      const updateResult = await SharedApp.updateUserProfile({ password: newPassword });

      if (updateResult.success) {
        inputNewPassword.value = "";
        inputCurrentPassword.value = "";
        SharedApp.showToast("Kata sandi berhasil diperbarui! Terkunci selama 30 hari.");
      } else {
        SharedApp.showToast(updateResult.message || "Gagal memperbarui kata sandi.");
      }
      await renderProfileView();
    });
  }

  if (btnLogoutProfile) {
    btnLogoutProfile.addEventListener("click", () => {
      if (confirm("Apakah Anda yakin ingin keluar dari akun?")) {
        SharedApp.logout();
      }
    });
  }

  if (btnDeleteAccount) {
    btnDeleteAccount.addEventListener("click", async () => {
      if (confirm("PERINGATAN: Apakah Anda yakin ingin menghapus akun ini secara permanen?")) {
        const res = await SharedApp.deleteUserAccount();
        if (res.success) {
          alert("Akun Anda telah berhasil dihapus dari sistem.");
          window.location.replace("index.html");
        } else {
          SharedApp.showToast(res.message || "Gagal menghapus akun.");
        }
      }
    });
  }

  await renderProfileView();
  setInterval(renderProfileView, 30000);
});