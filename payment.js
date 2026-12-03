/* MahallaUsta — umumiy to'lov oqimi (Payme / Click / Uzum / karta)
   Server mavjud bo'lsa POST /api/payments ga yuboradi, aks holda
   demo rejimda tasdiqlaydi va localStorage'da saqlaydi. */
(function () {
  "use strict";

  const PLANS = {
    standart: { nameKey: "plan.standart.name", monthly: 0, yearly: 0, kind: "master" },
    pro: { nameKey: "plan.pro.name", monthly: 99000, yearly: 79000, kind: "master" },
    biznes: { nameKey: "plan.biznes.name", monthly: 249000, yearly: 199000, kind: "master" },
    clientfree: { nameKey: "plan.clientfree.name", monthly: 0, yearly: 0, kind: "client" },
    clientpro: { nameKey: "plan.clientpro.name", monthly: 29000, yearly: 23000, kind: "client" },
    clientfamily: { nameKey: "plan.clientfamily.name", monthly: 49000, yearly: 39000, kind: "client" },
  };

  const PROVIDERS = [
    { id: "payme", nameKey: "payment.payme" },
    { id: "click", nameKey: "payment.click" },
    { id: "uzum", nameKey: "payment.uzum" },
    { id: "card", nameKey: "payment.card" },
  ];

  const OFFLINE_KEY = "mu_payments";
  const MAX_AMOUNT = 100000000;

  const t = (key, vars) => (window.MuI18n ? window.MuI18n.t(key, vars) : key);
  const format = (n) => (window.MuI18n ? window.MuI18n.formatNumber(n) : String(Math.round(n) || 0));
  const digits = (value) => String(value || "").replace(/\D/g, "");

  let root = null;
  let state = null;

  function planName(id) {
    const plan = PLANS[id];
    return plan ? t(plan.nameKey) : String(id || "");
  }

  function priceFor(id, billing) {
    const plan = PLANS[id];
    if (!plan) return 0;
    return billing === "yearly" ? plan.yearly : plan.monthly;
  }

  function currentPageBilling() {
    const active = document.querySelector(".billing-toggle .bt.active[data-billing]");
    return active && active.dataset.billing === "yearly" ? "yearly" : "monthly";
  }

  function build() {
    if (root) return root;

    const providers = PROVIDERS.map(
      (provider, index) =>
        `<button type="button" class="mupay-provider${index === 0 ? " active" : ""}" data-mupay-provider="${provider.id}" aria-pressed="${index === 0}">
          <span class="mupay-provider-dot"></span>
          <span>${t(provider.nameKey)}</span>
        </button>`
    ).join("");

    root = document.createElement("div");
    root.className = "mupay";
    root.id = "mu-payment";
    root.hidden = true;
    root.innerHTML = `
      <div class="mupay-backdrop" data-mupay-close></div>
      <div class="mupay-card" role="dialog" aria-modal="true" aria-labelledby="mupay-title">
        <button type="button" class="mupay-close" data-mupay-close aria-label="${t("aria.close")}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>

        <div class="mupay-view" data-mupay-form>
          <h2 id="mupay-title" class="mupay-title">${t("payment.title")}</h2>
          <p class="mupay-sub">${t("payment.sub")}</p>

          <div class="mupay-plan">
            <div>
              <span class="mupay-label">${t("payment.planLabel")}</span>
              <strong class="mupay-plan-name" data-mupay-plan-name>—</strong>
            </div>
            <div class="mupay-billing" role="group" aria-label="${t("aria.billing")}">
              <button type="button" class="mupay-bt active" data-mupay-billing="monthly" aria-pressed="true">${t("pricing.monthly")}</button>
              <button type="button" class="mupay-bt" data-mupay-billing="yearly" aria-pressed="false">${t("pricing.yearly")}</button>
            </div>
          </div>

          <span class="mupay-label">${t("payment.providerLabel")}</span>
          <div class="mupay-providers">${providers}</div>

          <div class="mupay-fields">
            <label class="mupay-field" data-mupay-phone-field>
              <span>${t("payment.phoneLabel")}</span>
              <input type="tel" inputmode="tel" autocomplete="tel" data-mupay-phone placeholder="+998 90 123 45 67" />
            </label>
            <div class="mupay-card-fields" data-mupay-card-fields hidden>
              <label class="mupay-field">
                <span>${t("payment.cardLabel")}</span>
                <input type="text" inputmode="numeric" autocomplete="cc-number" maxlength="19" data-mupay-card placeholder="${t("payment.cardPlaceholder")}" />
              </label>
              <label class="mupay-field">
                <span>${t("payment.holderLabel")}</span>
                <input type="text" autocomplete="cc-name" maxlength="40" data-mupay-holder placeholder="${t("payment.holderPlaceholder")}" />
              </label>
            </div>
          </div>

          <div class="mupay-total">
            <span>${t("payment.total")}</span>
            <strong data-mupay-total>0 ${t("payment.currency")}</strong>
          </div>

          <p class="mupay-error" data-mupay-error hidden></p>

          <button type="button" class="btn btn-primary btn-block mupay-submit" data-mupay-submit>${t("payment.pay")}</button>
          <p class="mupay-note">${t("payment.secure")}</p>
          <p class="mupay-demo">${t("payment.demoNote")}</p>
        </div>

        <div class="mupay-view mupay-success" data-mupay-success hidden>
          <span class="mupay-success-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
          </span>
          <h2 class="mupay-title">${t("payment.successTitle")}</h2>
          <p class="mupay-sub" data-mupay-success-text>${t("payment.successText", { id: "—" })}</p>
          <p class="mupay-note" data-mupay-offline hidden>${t("payment.offline")}</p>
          <button type="button" class="btn btn-primary btn-block" data-mupay-close>${t("payment.close")}</button>
        </div>
      </div>`;

    document.body.appendChild(root);
    bind();
    return root;
  }

  function bind() {
    root.addEventListener("click", (event) => {
      if (event.target.closest("[data-mupay-close]")) {
        close();
        return;
      }

      const provider = event.target.closest("[data-mupay-provider]");
      if (provider) {
        selectProvider(provider.dataset.mupayProvider);
        return;
      }

      const billing = event.target.closest("[data-mupay-billing]");
      if (billing) {
        setBilling(billing.dataset.mupayBilling);
        return;
      }

      const submit = event.target.closest("[data-mupay-submit]");
      if (submit) {
        submitPayment();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && root && !root.hidden) close();
    });

    const cardInput = root.querySelector("[data-mupay-card]");
    cardInput.addEventListener("input", () => {
      const value = digits(cardInput.value).slice(0, 16);
      cardInput.value = value.replace(/(.{4})/g, "$1 ").trim();
    });
  }

  function selectProvider(id) {
    if (!state) return;
    state.provider = id;
    root.querySelectorAll("[data-mupay-provider]").forEach((button) => {
      const active = button.dataset.mupayProvider === id;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const isCard = id === "card";
    root.querySelector("[data-mupay-card-fields]").hidden = !isCard;
    root.querySelector("[data-mupay-phone-field]").hidden = isCard;
  }

  function setBilling(billing) {
    if (!state) return;
    state.billing = billing === "yearly" ? "yearly" : "monthly";
    root.querySelectorAll("[data-mupay-billing]").forEach((button) => {
      const active = button.dataset.mupayBilling === state.billing;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderTotal();
  }

  function renderTotal() {
    if (!state) return;
    const amount = priceFor(state.plan, state.billing);
    const suffix = state.billing === "yearly" ? t("payment.perYear") : t("payment.perMonth");
    root.querySelector("[data-mupay-plan-name]").textContent =
      `${planName(state.plan)} · ${format(amount)} ${t("payment.currency")} ${suffix}`;
    root.querySelector("[data-mupay-total]").textContent = `${format(amount)} ${t("payment.currency")}`;
  }

  function showError(message) {
    const box = root.querySelector("[data-mupay-error]");
    box.textContent = message || "";
    box.hidden = !message;
  }

  function open(planId, options) {
    const id = PLANS[planId] ? planId : "pro";
    build();

    if (!PLANS[planId]) {
      // Noma'lum tarif — baribir demo oqim ko'rsatamiz
      console.warn("MuPayment: noma'lum tarif", planId);
    }

    state = {
      plan: id,
      billing: (options && options.billing) || currentPageBilling(),
      provider: "payme",
    };

    root.querySelector("[data-mupay-form]").hidden = false;
    root.querySelector("[data-mupay-success]").hidden = true;
    root.querySelector("[data-mupay-offline]").hidden = true;
    showError("");

    const phone = root.querySelector("[data-mupay-phone]");
    if (options && options.phone && !phone.value) phone.value = options.phone;
    root.querySelector("[data-mupay-card]").value = "";
    root.querySelector("[data-mupay-holder]").value = "";
    root.querySelector("[data-mupay-card-fields]").hidden = true;
    root.querySelector("[data-mupay-phone-field]").hidden = false;

    root.querySelectorAll("[data-mupay-provider]").forEach((button) => {
      const active = button.dataset.mupayProvider === "payme";
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    root.querySelectorAll("[data-mupay-billing]").forEach((button) => {
      const active = button.dataset.mupayBilling === state.billing;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    renderTotal();

    root.hidden = false;
    document.body.classList.add("mupay-open");
    const first = root.querySelector("[data-mupay-provider]");
    if (first) first.focus({ preventScroll: true });
  }

  function close() {
    if (!root) return;
    root.hidden = true;
    document.body.classList.remove("mupay-open");
    state = null;
  }

  function validPhone(value) {
    let d = digits(value);
    if (d.length === 9) d = "998" + d;
    return d.length === 12 && d.startsWith("998");
  }

  function normalizedPhone(value) {
    let d = digits(value);
    if (d.length === 9) d = "998" + d;
    return d;
  }

  function demoId() {
    const stamp = Date.now().toString().slice(-8);
    const rand = Math.floor(Math.random() * 9000 + 1000);
    return `DEMO-${stamp}-${rand}`;
  }

  function storeOffline(payment) {
    try {
      const list = JSON.parse(window.localStorage.getItem(OFFLINE_KEY) || "[]");
      list.unshift(payment);
      window.localStorage.setItem(OFFLINE_KEY, JSON.stringify(list.slice(0, 50)));
    } catch (error) {
      /* storage mavjud emas */
    }
  }

  function isUnavailableStatus(status) {
    return status === 404 || status === 405 || status === 501 || status === 502 || status === 503;
  }

  async function submitPayment() {
    if (!state) return;

    const button = root.querySelector("[data-mupay-submit]");
    const amount = priceFor(state.plan, state.billing);
    const phoneInput = root.querySelector("[data-mupay-phone]");
    const cardInput = root.querySelector("[data-mupay-card]");
    const holderInput = root.querySelector("[data-mupay-holder]");

    showError("");

    if (amount <= 0) {
      showError(t("payment.freePlan"));
      return;
    }

    if (amount > MAX_AMOUNT) {
      showError(t("payment.failed"));
      return;
    }

    let phone = "";
    let card = "";
    let holder = "";

    if (state.provider === "card") {
      card = digits(cardInput.value);
      if (card.length < 16) {
        showError(t("payment.missingCard"));
        cardInput.focus();
        return;
      }
      holder = holderInput.value.trim();
    } else {
      if (!validPhone(phoneInput.value)) {
        showError(t("payment.missingPhone"));
        phoneInput.focus();
        return;
      }
      phone = normalizedPhone(phoneInput.value);
    }

    const payload = {
      plan: state.plan,
      planName: planName(state.plan),
      billing: state.billing,
      provider: state.provider,
      amount,
      currency: "UZS",
      phone,
      cardLast4: card ? card.slice(-4) : "",
      holder,
    };

    button.disabled = true;
    button.dataset.label = button.textContent;
    button.textContent = t("payment.processing");

    let payment = null;
    let offline = false;
    let message = "";

    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "same-origin",
      });

      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        payment = data.payment || data;
      } else if (isUnavailableStatus(response.status)) {
        offline = true;
      } else {
        const data = await response.json().catch(() => ({}));
        message = data.error || data.message || t("payment.failed");
      }
    } catch (error) {
      offline = true;
    }

    if (message) {
      button.disabled = false;
      button.textContent = button.dataset.label || t("payment.pay");
      showError(message);
      return;
    }

    if (offline || !payment) {
      payment = {
        id: demoId(),
        plan: state.plan,
        billing: state.billing,
        provider: state.provider,
        amount,
        currency: "UZS",
        status: "demo",
        createdAt: new Date().toISOString(),
      };
      offline = true;
      storeOffline(payment);
    }

    button.disabled = false;
    button.textContent = button.dataset.label || t("payment.pay");

    const id = payment.id || payment.paymentId || demoId();
    root.querySelector("[data-mupay-success-text]").textContent = t("payment.successText", { id });
    root.querySelector("[data-mupay-offline]").hidden = !offline;
    root.querySelector("[data-mupay-form]").hidden = true;
    root.querySelector("[data-mupay-success]").hidden = false;

    document.dispatchEvent(
      new CustomEvent("mu:payment", { detail: { payment, offline, plan: state.plan } })
    );
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open-payment]");
    if (!trigger) return;
    event.preventDefault();
    open(trigger.dataset.plan || "pro");
  });

  window.MuPayment = {
    open,
    close,
    plans: PLANS,
    priceFor,
    isOpen: () => Boolean(root && !root.hidden),
  };
})();
