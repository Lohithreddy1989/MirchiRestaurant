const currentDay = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(new Date());
let menuSliderIndex = 0;

function applyCommonInteractions() {
  document.querySelectorAll("#hours-list li").forEach((item) => {
    item.classList.toggle("active", item.dataset.day === currentDay);
  });

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", (event) => {
      const targetId = anchor.getAttribute("href");
      const target = targetId ? document.querySelector(targetId) : null;

      if (!target) {
        return;
      }

      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const heroVisual = document.querySelector(".hero-visual");

  if (heroVisual) {
    heroVisual.addEventListener("mousemove", (event) => {
      const rect = heroVisual.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;

      heroVisual.querySelectorAll("[data-depth]").forEach((layer) => {
        const depth = Number(layer.dataset.depth || 10);
        const translateX = x * depth;
        const translateY = y * depth;
        layer.style.transform = `translate(${translateX}px, ${translateY}px)`;
      });
    });

    heroVisual.addEventListener("mouseleave", () => {
      heroVisual.querySelectorAll("[data-depth]").forEach((layer) => {
        layer.style.transform = "translate(0, 0)";
      });
    });
  }
}

function renderLocalizedText(text) {
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.dataset.i18n;
    if (text[key]) {
      node.textContent = text[key];
    }
  });

  document.querySelectorAll("[data-i18n-lines]").forEach((node) => {
    const key = node.dataset.i18nLines;
    if (text[key]) {
      node.innerHTML = text[key].split("\n").join("<br>");
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const key = node.dataset.i18nPlaceholder;
    if (text[key]) {
      node.setAttribute("placeholder", text[key]);
    }
  });
}

function renderCategories(categories, items, text, language) {
  const menuSections = document.querySelector("#menu-sections");
  if (!menuSections) {
    return;
  }

  const grouped = groupItemsByCategory(items);
  menuSections.innerHTML = "";

  categories.forEach((category) => {
    const categoryItems = grouped[category.key] || [];
    const card = document.createElement("article");
    card.className = "menu-category-card";
    card.setAttribute("data-reveal", "");

    const title = document.createElement("div");
    title.className = "menu-category-header";
    title.innerHTML = `
      <p class="menu-label">${language === "es" ? category.es : category.en}</p>
      <span>${categoryItems.length} ${categoryItems.length === 1 ? text.itemCountOne : text.itemCount}</span>
    `;

    const list = document.createElement("div");
    list.className = "menu-category-list";

    if (categoryItems.length === 0) {
      const empty = document.createElement("p");
      empty.className = "menu-empty";
      empty.textContent = text.menuEmpty;
      list.appendChild(empty);
    } else {
      categoryItems.forEach((item) => {
        const row = document.createElement("div");
        row.className = "menu-item-row";
        row.innerHTML = `
          <div class="menu-item-copy">
            <div class="menu-item-heading">
              <strong>${item.name}</strong>
              <span>${item.price}</span>
            </div>
            <p>${item.description || ""}</p>
          </div>
        `;
        list.appendChild(row);
      });
    }

    card.append(title, list);
    menuSections.appendChild(card);
  });

  menuSliderIndex = 0;
  updateMenuSlider();
}

function updateMenuSlider() {
  const menuSections = document.querySelector("#menu-sections");
  const slides = menuSections ? Array.from(menuSections.children) : [];
  const prevButton = document.querySelector("#menu-prev");
  const nextButton = document.querySelector("#menu-next");
  const status = document.querySelector("#menu-slider-status");

  if (!menuSections || slides.length === 0) {
    return;
  }

  const safeIndex = Math.max(0, Math.min(menuSliderIndex, slides.length - 1));
  menuSliderIndex = safeIndex;
  menuSections.style.transform = `translateX(-${safeIndex * 100}%)`;

  if (prevButton) {
    prevButton.disabled = safeIndex === 0;
  }

  if (nextButton) {
    nextButton.disabled = safeIndex === slides.length - 1;
  }

  if (status) {
    status.textContent = `${safeIndex + 1} / ${slides.length}`;
  }
}

function attachMenuSliderHandlers() {
  const prevButton = document.querySelector("#menu-prev");
  const nextButton = document.querySelector("#menu-next");

  if (prevButton) {
    prevButton.addEventListener("click", () => {
      menuSliderIndex -= 1;
      updateMenuSlider();
    });
  }

  if (nextButton) {
    nextButton.addEventListener("click", () => {
      menuSliderIndex += 1;
      updateMenuSlider();
    });
  }
}

async function bootstrapSite(language) {
  const data = await fetchJson(`/api/bootstrap?lang=${language}`);
  renderLocalizedText(data.text);
  renderCategories(data.categories, data.menuItems, data.text, data.language);

  document.querySelectorAll(".language-select").forEach((select) => {
    select.value = data.language;
  });
}

function attachLanguageHandlers() {
  document.querySelectorAll(".language-select").forEach((select) => {
    select.addEventListener("change", async (event) => {
      const language = event.target.value;
      await setLanguage(language);
      await bootstrapSite(language);
    });
  });
}

applyCommonInteractions();
attachLanguageHandlers();
attachMenuSliderHandlers();
bootstrapSite("es");
