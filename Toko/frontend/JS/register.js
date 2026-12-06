document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("register-form");
  const alertBox = document.getElementById("auth-alert");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const password = document.getElementById("reg-password").value;

    const res = await SharedApp.registerUser(name, email, password);

    if (!res.success) {
      alertBox.textContent = res.message;
      alertBox.className = "alert-box error";
      alertBox.classList.remove("hidden");
      return;
    }

    window.location.href = "login.html?registered=true&email=" + encodeURIComponent(email);
  });
});