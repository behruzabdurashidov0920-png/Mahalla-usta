// MahallaUsta — login/register (server auth)

(function () {
  "use strict";

  const t = (key, vars) => (window.MuI18n ? window.MuI18n.t(key, vars) : key);

  const form = document.getElementById("login-form");
  const emailInput = document.getElementById("login-email");
  const passwordInput = document.getElementById("login-password");
  const nameInput = document.getElementById("reg-name");
  const phoneInput = document.getElementById("reg-phone");
  const nameRow = document.getElementById("row-name");
  const phoneRow = document.getElementById("row-phone");
  const errorBox = document.getElementById("login-error");
  const errorText = errorBox.querySelector("span");
  const submitBtn = document.getElementById("login-submit");
  const demoBtn = document.getElementById("demo-login");
  const pwToggle = document.getElementById("pw-toggle");
  const remember = document.getElementById("remember");
  const authTitle = document.getElementById("auth-title");
  const authSub = document.getElementById("auth-sub");
  const modeButtons = Array.from(document.querySelectorAll("[data-auth-mode]"));

  let errorKey = "login.error";
  let mode = "login";

  const homeFor = (role) => (role === "Administrator" ? "admin.html" : "profile.html");

  const DEMO_ACCOUNTS = [
    { login: "admin@mahallausta.uz", phone: "998901234567", password: "admin123", name: "Bekzod Admin", role: "Administrator" },
    { login: "usta@mahallausta.uz", phone: "998905550102", password: "usta123", name: "Aziz Karimov", role: "Usta" },
  ];

  function matchDemo(login, password) {
    const value = login.trim().toLowerCase();
    const digits = value.replace(/\D/g, "");
    return (
      DEMO_ACCOUNTS.find(
        (account) =>
          account.password === password &&
          (account.login === value || account.phone === digits)
      ) || null
    );
  }

  function demoAccount(login, password) {
    const account = matchDemo(login, password);
    if (!account) return false;
    const session = JSON.stringify({
      name: account.name,
      email: account.login,
      role: account.role,
      loginAt: new Date().toISOString(),
    });
    try {
      const store = remember.checked ? window.localStorage : window.sessionStorage;
      store.setItem("mu_admin", session);
    } catch (error) {
      try { window.sessionStorage.setItem("mu_admin", session); } catch (_) {}
    }
    return account;
  }

  function setMode(next) {
    mode = next === "register" ? "register" : "login";
    const isReg = mode === "register";
    form.dataset.authMode = mode;
    if (nameRow) nameRow.hidden = !isReg;
    if (phoneRow) phoneRow.hidden = !isReg;
    if (nameInput) nameInput.required = isReg;
    if (phoneInput) phoneInput.required = isReg;
    modeButtons.forEach((btn) => {
      const active = btn.dataset.authMode === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    if (authTitle) authTitle.textContent = t(isReg ? "login.registerTitle" : "login.welcome");
    if (authSub) authSub.textContent = t(isReg ? "login.registerSub" : "login.welcomeSub");
    submitBtn.querySelector("span").textContent = t(isReg ? "login.registerSubmit" : "login.submit");
    if (demoBtn) demoBtn.style.display = isReg ? "none" : "";
    const divider = document.querySelector(".divider");
    if (divider) divider.style.display = isReg ? "none" : "";
    hideError();
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.authMode));
  });

  const eyeOpen = pwToggle.querySelector(".eye-open");
  const eyeClosed = pwToggle.querySelector(".eye-closed");

  pwToggle.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    pwToggle.setAttribute("aria-label", t(show ? "aria.hidePassword" : "aria.showPassword"));
    pwToggle.setAttribute("aria-pressed", String(show));
    eyeOpen.toggleAttribute("hidden", show);
    eyeClosed.toggleAttribute("hidden", !show);
  });

  document.addEventListener("mu:langchange", () => {
    errorText.textContent = t(errorKey);
    pwToggle.setAttribute(
      "aria-label",
      t(passwordInput.type === "text" ? "aria.hidePassword" : "aria.showPassword")
    );
    if (!submitBtn.disabled) setMode(mode);
  });

  function showError(key) {
    errorKey = key || "login.error";
    errorText.textContent = t(errorKey);
    errorBox.hidden = false;
    errorBox.style.animation = "none";
    void errorBox.offsetWidth;
    errorBox.style.animation = "";
  }

  function hideError() {
    errorKey = "login.error";
    errorBox.hidden = true;
    errorText.textContent = t(errorKey);
  }

  function setBusy(busy) {
    submitBtn.disabled = busy;
    if (demoBtn) demoBtn.disabled = busy;
    submitBtn.querySelector("span").textContent = t(busy ? "login.busy" : (mode === "register" ? "login.registerSubmit" : "login.submit"));
  }

  async function submitLogin(login, password) {
    if (!login.trim() || !password) {
      showError("login.missing");
      emailInput.focus();
      return;
    }
    hideError();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: login.trim(), password, remember: remember.checked }),
      });
      if (response.status === 429) { showError("login.rate"); setBusy(false); return; }
      if (response.ok) {
        const data = await response.json().catch(() => null);
        window.location.href = homeFor(data && data.user ? data.user.role : "Administrator");
        return;
      }
      if (response.status === 401) { showError("login.error"); setBusy(false); emailInput.focus(); return; }
    } catch (error) { /* server yo'q - demo rejim */ }

    const account = demoAccount(login, password);
    if (account) { window.location.href = homeFor(account.role); return; }
    showError("login.error");
    setBusy(false);
    emailInput.focus();
  }

  async function submitRegister() {
    const name = (nameInput.value || "").trim();
    const phone = (phoneInput.value || "").trim();
    const email = (emailInput.value || "").trim();
    const password = passwordInput.value || "";

    if (name.length < 3) { showError("login.invalidName"); nameInput.focus(); return; }
    if (phone.replace(/\D/g, "").length < 9) { showError("login.invalidPhone"); phoneInput.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) { showError("login.invalidEmail"); emailInput.focus(); return; }
    if (password.length < 6) { showError("login.weakPassword"); passwordInput.focus(); return; }

    hideError();
    setBusy(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, password, remember: remember.checked }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        window.location.href = homeFor(data && data.user ? data.user.role : "Mijoz");
        return;
      }
      if (response.status === 409) {
        showError(data.error === "phone_taken" ? "login.phoneTaken" : "login.emailTaken");
        setBusy(false);
        return;
      }
      if (response.status === 429) { showError("login.rate"); setBusy(false); return; }
      showError("login.registerFailed");
      setBusy(false);
      return;
    } catch (error) {
      showError("login.registerFailed");
      setBusy(false);
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (mode === "register") submitRegister();
    else submitLogin(emailInput.value, passwordInput.value);
  });

  [emailInput, passwordInput, nameInput, phoneInput].forEach((input) => {
    if (input) input.addEventListener("input", hideError);
  });

  if (demoBtn) {
    demoBtn.addEventListener("click", () => {
      emailInput.value = "admin@mahallausta.uz";
      passwordInput.value = "admin123";
      hideError();
      setMode("login");
      submitLogin(emailInput.value, passwordInput.value);
    });
  }

  setMode("login");
})();
