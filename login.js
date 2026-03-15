const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");

function renderLocalizedText(text) {
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.dataset.i18n;
    if (text[key]) {
      node.textContent = text[key];
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const key = node.dataset.i18nPlaceholder;
    if (text[key]) {
      node.setAttribute("placeholder", text[key]);
    }
  });
}

async function bootstrapLogin(language) {
  const data = await fetchJson(`/api/bootstrap?lang=${language}`);
  renderLocalizedText(data.text);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.textContent = "";

  const payload = {
    username: document.querySelector("#username").value.trim(),
    password: document.querySelector("#password").value,
  };

  try {
    await fetchJson("/api/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    window.location.href = "/admin";
  } catch (error) {
    loginError.textContent = error.message;
  }
});

bootstrapLogin("en");
