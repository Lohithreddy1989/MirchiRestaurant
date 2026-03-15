let adminState = {
  categories: [],
  menuItems: [],
  text: {},
  language: "en",
};

const adminList = document.querySelector("#menu-admin-list");
const categorySelect = document.querySelector("#item-category");
const menuForm = document.querySelector("#menu-form");
const formTitle = document.querySelector("#form-title");
const cancelEditButton = document.querySelector("#cancel-edit");
const resetMenuButton = document.querySelector("#reset-menu");
const logoutButton = document.querySelector("#logout-button");

const itemIdInput = document.querySelector("#item-id");
const itemNameEnInput = document.querySelector("#item-name-en");
const itemNameEsInput = document.querySelector("#item-name-es");
const itemPriceInput = document.querySelector("#item-price");
const itemDescriptionEnInput = document.querySelector("#item-description-en");
const itemDescriptionEsInput = document.querySelector("#item-description-es");
const adminError = document.querySelector("#admin-error");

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

function populateCategoryOptions() {
  categorySelect.innerHTML = "";

  adminState.categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.key;
    option.textContent = adminState.language === "es" ? category.es : category.en;
    categorySelect.appendChild(option);
  });
}

function clearForm() {
  itemIdInput.value = "";
  itemNameEnInput.value = "";
  itemNameEsInput.value = "";
  itemPriceInput.value = "";
  itemDescriptionEnInput.value = "";
  itemDescriptionEsInput.value = "";
  categorySelect.selectedIndex = 0;
  formTitle.textContent = adminState.text.adminEditorTitle;
  adminError.textContent = "";
}

function loadItemIntoForm(item) {
  itemIdInput.value = item.id;
  itemNameEnInput.value = item.nameEn;
  itemNameEsInput.value = item.nameEs;
  itemPriceInput.value = item.price;
  itemDescriptionEnInput.value = item.descriptionEn;
  itemDescriptionEsInput.value = item.descriptionEs;
  categorySelect.value = item.categoryKey;
  formTitle.textContent = `${adminState.text.edit}: ${adminState.language === "es" && item.nameEs ? item.nameEs : item.nameEn}`;
  menuForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderAdminList() {
  const grouped = groupItemsByCategory(adminState.menuItems);
  adminList.innerHTML = "";

  adminState.categories.forEach((category) => {
    const section = document.createElement("section");
    section.className = "admin-category";

    const title = document.createElement("h3");
    title.textContent = adminState.language === "es" ? category.es : category.en;
    section.appendChild(title);

    const categoryItems = grouped[category.key] || [];

    if (categoryItems.length === 0) {
      const emptyState = document.createElement("p");
      emptyState.className = "admin-empty";
      emptyState.textContent = adminState.text.noItems;
      section.appendChild(emptyState);
      adminList.appendChild(section);
      return;
    }

    categoryItems.forEach((item) => {
      const card = document.createElement("article");
      card.className = "admin-item";

      const content = document.createElement("div");
      content.className = "admin-item-copy";
      content.innerHTML = `
        <div class="admin-item-heading">
          <strong>${adminState.language === "es" && item.nameEs ? item.nameEs : item.nameEn}</strong>
          <span>${item.price}</span>
        </div>
        <p>${(adminState.language === "es" && item.descriptionEs ? item.descriptionEs : item.descriptionEn) || adminState.text.noDescription}</p>
      `;

      const actions = document.createElement("div");
      actions.className = "admin-item-actions";

      const editButton = document.createElement("button");
      editButton.className = "button button-secondary";
      editButton.type = "button";
      editButton.textContent = adminState.text.edit;
      editButton.addEventListener("click", () => loadItemIntoForm(item));

      const deleteButton = document.createElement("button");
      deleteButton.className = "button button-secondary";
      deleteButton.type = "button";
      deleteButton.textContent = adminState.text.delete;
      deleteButton.addEventListener("click", () => deleteItem(item.id));

      actions.append(editButton, deleteButton);
      card.append(content, actions);
      section.appendChild(card);
    });

    adminList.appendChild(section);
  });
}

async function loadAdmin(language) {
  try {
    const data = await fetchJson(`/api/admin/bootstrap?lang=${language}`);
    adminState = data;
    renderLocalizedText(data.text);
    populateCategoryOptions();
    renderAdminList();
    clearForm();
    document.querySelectorAll(".language-select").forEach((select) => {
      select.value = data.language;
    });
  } catch (error) {
    window.location.href = "/login.html";
  }
}

async function upsertItem(event) {
  event.preventDefault();
  adminError.textContent = "";

  const payload = {
    categoryKey: categorySelect.value,
    nameEn: itemNameEnInput.value.trim(),
    nameEs: itemNameEsInput.value.trim(),
    price: itemPriceInput.value.trim(),
    descriptionEn: itemDescriptionEnInput.value.trim(),
    descriptionEs: itemDescriptionEsInput.value.trim(),
  };

  try {
    if (itemIdInput.value) {
      await fetchJson(`/api/menu/${itemIdInput.value}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } else {
      await fetchJson("/api/menu", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    await loadAdmin(adminState.language);
  } catch (error) {
    adminError.textContent = error.message;
  }
}

async function deleteItem(id) {
  await fetchJson(`/api/menu/${id}`, { method: "DELETE" });
  await loadAdmin(adminState.language);
}

async function resetMenu() {
  await fetchJson("/api/menu/reset", { method: "POST" });
  await loadAdmin(adminState.language);
}

async function logout() {
  await fetchJson("/api/logout", { method: "POST" });
  window.location.href = "/";
}

menuForm.addEventListener("submit", upsertItem);
cancelEditButton.addEventListener("click", clearForm);
resetMenuButton.addEventListener("click", resetMenu);
logoutButton.addEventListener("click", logout);
loadAdmin("en");
