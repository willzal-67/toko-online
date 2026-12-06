document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const alertBox = document.getElementById("auth-alert");
  const emailInput = document.getElementById("login-email");

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("registered") === "true") {
    alertBox.textContent = "Registrasi berhasil! Silakan masukkan kata sandi Anda.";
    alertBox.className = "alert-box success";
    alertBox.classList.remove("hidden");
    if (urlParams.get("email")) {
      emailInput.value = urlParams.get("email");
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = emailInput.value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;

    const res = await SharedApp.loginUser(email, password);

    if (!res.success) {
      alertBox.textContent = res.message;
      alertBox.className = "alert-box error";
      alertBox.classList.remove("hidden");
      return;
    }

    window.location.href = "index.html";
  });
});