const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const bcrypt = require("bcryptjs");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

function normalizeLanguage(language) {
  return language === "es" ? "es" : "en";
}

function isTruthyEnv(value) {
  return ["1", "true", "yes", "on"].includes(String(value || "").toLowerCase());
}

function hasConfiguredValue(value) {
  return typeof value === "string" && value.trim().length > 0;
}

const app = express();
const host = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT || 3000);
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "data");
const dbPath = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : path.join(dataDir, "mirchi.db");
const sessionDbPath = process.env.SESSION_DB_PATH
  ? path.resolve(process.env.SESSION_DB_PATH)
  : path.join(dataDir, "sessions.db");
const defaultPublicLanguage = normalizeLanguage(process.env.DEFAULT_LANGUAGE || "es");
const defaultAdminLanguage = "en";
const sessionSecret = process.env.SESSION_SECRET || "mirchi-dev-secret-change-me";
const adminUsername = process.env.ADMIN_USERNAME || "admin";
const adminPassword = process.env.ADMIN_PASSWORD || "Mirchi@123";
const adminDisplayName = process.env.ADMIN_DISPLAY_NAME || "Mirchi Admin";
const trustProxy = isTruthyEnv(process.env.TRUST_PROXY);
const secureCookie = isTruthyEnv(process.env.SESSION_COOKIE_SECURE);

function validateConfiguration() {
  if (process.env.NODE_ENV !== "production") {
    return;
  }

  const errors = [];
  const warnings = [];

  if (!hasConfiguredValue(process.env.SESSION_SECRET)) {
    errors.push("SESSION_SECRET must be set in production.");
  }

  if (!hasConfiguredValue(process.env.ADMIN_USERNAME)) {
    errors.push("ADMIN_USERNAME must be set in production.");
  }

  if (!hasConfiguredValue(process.env.ADMIN_PASSWORD)) {
    errors.push("ADMIN_PASSWORD must be set in production.");
  }

  if (!trustProxy) {
    warnings.push("TRUST_PROXY should be true when the app is behind Azure Container Apps ingress.");
  }

  if (!secureCookie) {
    warnings.push("SESSION_COOKIE_SECURE should be true for HTTPS deployments.");
  }

  if (errors.length > 0) {
    throw new Error(`Invalid production configuration:\n- ${errors.join("\n- ")}`);
  }

  warnings.forEach((warning) => {
    console.warn(`Config warning: ${warning}`);
  });
}

validateConfiguration();

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbDirectory = path.dirname(dbPath);
const sessionDbDirectory = path.dirname(sessionDbPath);

if (!fs.existsSync(dbDirectory)) {
  fs.mkdirSync(dbDirectory, { recursive: true });
}

if (!fs.existsSync(sessionDbDirectory)) {
  fs.mkdirSync(sessionDbDirectory, { recursive: true });
}

const db = new sqlite3.Database(dbPath);

if (trustProxy) {
  app.set("trust proxy", 1);
}

const categories = [
  { key: "quick-bites", en: "Quick Bites", es: "Bocados Rapidos" },
  { key: "veg-starters", en: "Veg Starters", es: "Entradas Vegetarianas" },
  { key: "non-veg-starters", en: "Non Veg Starters", es: "Entradas de Carne" },
  { key: "veg-curries", en: "Veg Curries", es: "Curries Vegetarianos" },
  { key: "non-veg-curries", en: "Non Veg Curries", es: "Curries de Carne" },
  { key: "rice-items", en: "Rice Items", es: "Platos de Arroz" },
  { key: "breads", en: "Breads", es: "Panes" },
  { key: "drinks", en: "Drinks", es: "Bebidas" },
];

const uiText = {
  en: {
    brandTagline: "Indian Cuisine",
    navMenu: "Menu",
    navAbout: "About",
    navVisit: "Visit",
    navReserve: "Reserve",
    navAdmin: "Admin",
    navLogin: "Login",
    heroEyebrow: "Epic fire. Royal spice. A dining room touched by Mahabharath.",
    heroTitle: "Mirchi serves Indian cuisine with the drama of an ancient epic.",
    heroBody: "Inspired by the visual grandeur of Mahabharath and the living food traditions of India, Mirchi layers smoke, spice, ritual, and hospitality into a memorable Mexico City dining experience.",
    primaryCta: "Book a Table",
    secondaryCta: "See the Menu",
    statOneValue: "8",
    statOneLabel: "menu sections",
    statTwoValue: "Indian",
    statTwoLabel: "comfort cuisine",
    statThreeValue: "Live Data",
    statThreeLabel: "database-backed menu",
    featureOneTitle: "Epic atmosphere",
    featureOneBody: "Mahabharath-inspired visuals, ceremonial warmth, and a dining room built around drama and glow.",
    featureTwoTitle: "Roots in Indian history",
    featureTwoBody: "A story-led experience shaped by India's long culinary traditions, royal courts, and spice routes.",
    featureThreeTitle: "Interactive menu journey",
    featureThreeBody: "Browse animated sections, layered textures, and a live menu managed from the admin area.",
    menuEyebrow: "Menu",
    menuTitle: "Explore Mirchi's menu, from quick bites to rich curries and breads.",
    menuBody: "This menu now loads from the database. Use the admin portal to add, edit, remove, or translate dishes.",
    menuAdminButton: "Open Admin Dashboard",
    aboutEyebrow: "Story of Mirchi",
    aboutTitle: "Where India's civilizational memory meets a bold modern restaurant in Mexico.",
    aboutBodyOne: "Mirchi draws visual energy from Mahabharath, where royal courts, chariots, warriors, and sacred fire shaped an unforgettable cultural imagination. Here, that spirit becomes atmosphere, color, and movement.",
    aboutBodyTwo: "The menu honors India's history of layered masalas, tandoor cooking, festive rice dishes, breads, and slow-simmered gravies while presenting them in a vibrant contemporary setting.",
    panelTitle: "What this version includes",
    panelItemOne: "Mahabharath-inspired homepage experience",
    panelItemTwo: "India-history storytelling woven into the design",
    panelItemThree: "Spanish-first browsing with English switch",
    heritageEyebrow: "India Through Time",
    heritageTitle: "A quick journey through the history behind the flavors.",
    heritageIntro: "From ancient grain cultures and temple kitchens to imperial spice networks and regional royal courts, Indian cuisine evolved through trade, ritual, migration, and memory.",
    heritageOneTitle: "Ancient hearths",
    heritageOneBody: "Early cooking traditions centered on grains, lentils, clarified butter, clay vessels, and fire.",
    heritageTwoTitle: "Royal kitchens",
    heritageTwoBody: "Kingdoms and courts refined layered gravies, ceremonial feasts, fragrance, and hospitality.",
    heritageThreeTitle: "Living spice routes",
    heritageThreeBody: "Pepper, cardamom, cloves, saffron, and chili shaped global trade and regional identity.",
    epicEyebrow: "Mahabharath Echoes",
    epicTitle: "Design motifs drawn from one of India's greatest epics.",
    epicCardOne: "Chariot wheel patterns symbolizing movement, duty, and destiny.",
    epicCardTwo: "Archer and horizon compositions that suggest tension, focus, and legend.",
    epicCardThree: "Temple arches and firelit tones that turn the meal into an occasion.",
    visitEyebrow: "Visit us",
    visitTitle: "Great food, warm service, and a menu you can keep evolving.",
    hoursLabel: "Hours",
    locationLabel: "Location",
    contactLabel: "Contact",
    locationBody: "123 Calle Spice\nDistrito Centro\nCiudad de Mexico, CDMX 00000",
    reserveLink: "Reserve a table",
    contactBody: "(000) 000-0000\nhello@mirchirestaurant.com",
    contactNote: "Servicio en mesa, para llevar y comidas familiares disponibles.",
    quoteText: "Mirchi feels theatrical in the best way: part royal court, part spice house, part living memory of India retold through food.",
    quoteAuthor: "Design direction",
    reserveEyebrow: "Reserve",
    reserveTitle: "Plan your next meal at Mirchi.",
    reserveBody: "Use this section now as a polished placeholder, and we can later connect it to a real booking tool, WhatsApp link, or online ordering flow.",
    formName: "Name",
    formEmail: "Email",
    formParty: "Party size",
    formDate: "Preferred date",
    formSubmit: "Request Reservation",
    menuEmpty: "No dishes added yet for this section.",
    itemCount: "items",
    itemCountOne: "item",
    languageLabel: "Language",
    loginTitle: "Admin Login",
    loginSubtitle: "Sign in to manage Mirchi's menu and translations.",
    usernameLabel: "Username",
    passwordLabel: "Password",
    loginButton: "Sign In",
    adminHeroEyebrow: "Admin panel",
    adminHeroTitle: "Manage Mirchi's menu from one place.",
    adminHeroBody: "Add dishes, update names and prices, move items between sections, translate them, or remove anything you no longer serve.",
    adminReset: "Reset Starter Menu",
    adminViewSite: "View Website",
    adminEditorEyebrow: "Dish editor",
    adminEditorTitle: "Add a menu item",
    adminListEyebrow: "Current menu",
    adminListTitle: "All menu items",
    dishName: "Dish name",
    dishNameEs: "Dish name (Spanish)",
    categoryLabel: "Category",
    priceLabel: "Price",
    descriptionLabel: "Description",
    descriptionEsLabel: "Description (Spanish)",
    saveItem: "Save Item",
    cancelEdit: "Cancel Edit",
    edit: "Edit",
    delete: "Delete",
    logout: "Logout",
    noDescription: "No description added.",
    noItems: "No items in this section yet."
  },
  es: {
    brandTagline: "Cocina India",
    navMenu: "Menu",
    navAbout: "Nosotros",
    navVisit: "Visitanos",
    navReserve: "Reservar",
    navAdmin: "Admin",
    navLogin: "Iniciar sesion",
    heroEyebrow: "Fuego epico. Especia real. Un comedor tocado por Mahabharath.",
    heroTitle: "Mirchi sirve cocina india con el dramatismo de una epopeya antigua.",
    heroBody: "Inspirado en la grandeza visual del Mahabharath y en las tradiciones vivas de la cocina india, Mirchi mezcla humo, especias, ritual y hospitalidad en una experiencia inolvidable en Ciudad de Mexico.",
    primaryCta: "Reserva una Mesa",
    secondaryCta: "Ver el Menu",
    statOneValue: "8",
    statOneLabel: "secciones del menu",
    statTwoValue: "India",
    statTwoLabel: "cocina reconfortante",
    statThreeValue: "Datos en Vivo",
    statThreeLabel: "menu con base de datos",
    featureOneTitle: "Atmosfera epica",
    featureOneBody: "Visuales inspirados en Mahabharath, calidez ceremonial y un comedor lleno de brillo y dramatismo.",
    featureTwoTitle: "Raices de la historia india",
    featureTwoBody: "Una experiencia guiada por tradiciones culinarias, cortes reales y rutas de especias de la India.",
    featureThreeTitle: "Recorrido interactivo",
    featureThreeBody: "Explora secciones animadas, texturas en capas y un menu en vivo administrado desde el panel.",
    menuEyebrow: "Menu",
    menuTitle: "Explora el menu de Mirchi, desde bocados rapidos hasta curries intensos y panes.",
    menuBody: "Este menu ahora se carga desde la base de datos. Usa el portal admin para agregar, editar, eliminar o traducir platos.",
    menuAdminButton: "Abrir Panel Admin",
    aboutEyebrow: "Historia de Mirchi",
    aboutTitle: "Donde la memoria civilizatoria de la India se encuentra con un restaurante audaz en Mexico.",
    aboutBodyOne: "Mirchi toma energia visual del Mahabharath, donde cortes reales, carros de guerra, guerreros y fuego sagrado formaron una imaginacion cultural inolvidable. Aqui, ese espiritu se convierte en atmosfera, color y movimiento.",
    aboutBodyTwo: "El menu honra la historia india de masalas en capas, tandoor, platos festivos de arroz, panes y curries cocidos lentamente, presentados en un entorno contemporaneo y vibrante.",
    panelTitle: "Lo que incluye esta version",
    panelItemOne: "Experiencia visual inspirada en Mahabharath",
    panelItemTwo: "Historia de la India integrada al diseno",
    panelItemThree: "Navegacion principal en espanol con cambio a ingles",
    heritageEyebrow: "India a Traves del Tiempo",
    heritageTitle: "Un breve viaje por la historia detras de los sabores.",
    heritageIntro: "Desde antiguas culturas de granos y cocinas de templo hasta redes imperiales de especias y cortes regionales, la cocina india evoluciono a traves del comercio, el ritual, la migracion y la memoria.",
    heritageOneTitle: "Fogones antiguos",
    heritageOneBody: "Las primeras tradiciones culinarias giraban alrededor de granos, lentejas, ghee, vasijas de barro y fuego.",
    heritageTwoTitle: "Cocinas reales",
    heritageTwoBody: "Los reinos y cortes refinaron salsas complejas, banquetes ceremoniales, fragancia y hospitalidad.",
    heritageThreeTitle: "Rutas vivas de especias",
    heritageThreeBody: "Pimienta, cardamomo, clavo, azafran y chile dieron forma al comercio global y a la identidad regional.",
    epicEyebrow: "Ecos de Mahabharath",
    epicTitle: "Motivos visuales tomados de una de las grandes epopeyas de la India.",
    epicCardOne: "Patrones de rueda de carro que simbolizan movimiento, deber y destino.",
    epicCardTwo: "Composiciones de arquero y horizonte que sugieren tension, enfoque y leyenda.",
    epicCardThree: "Arcos de templo y tonos iluminados por fuego que vuelven la comida una ocasion.",
    visitEyebrow: "Visitanos",
    visitTitle: "Gran comida, servicio calido y un menu que puedes seguir mejorando.",
    hoursLabel: "Horario",
    locationLabel: "Ubicacion",
    contactLabel: "Contacto",
    locationBody: "123 Calle Spice\nDistrito Centro\nCiudad de Mexico, CDMX 00000",
    reserveLink: "Reserva una mesa",
    contactBody: "(000) 000-0000\nhello@mirchirestaurant.com",
    contactNote: "Servicio en mesa, para llevar y comidas familiares disponibles.",
    quoteText: "Mirchi se siente teatral en el mejor sentido: parte corte real, parte casa de especias, parte memoria viva de la India contada a traves de la comida.",
    quoteAuthor: "Direccion visual",
    reserveEyebrow: "Reservar",
    reserveTitle: "Planea tu proxima comida en Mirchi.",
    reserveBody: "Usa esta seccion por ahora como un espacio elegante, y luego podemos conectarla con una herramienta real de reservas, WhatsApp o pedidos en linea.",
    formName: "Nombre",
    formEmail: "Correo",
    formParty: "Tamano del grupo",
    formDate: "Fecha preferida",
    formSubmit: "Solicitar Reserva",
    menuEmpty: "Aun no hay platos en esta seccion.",
    itemCount: "articulos",
    itemCountOne: "articulo",
    languageLabel: "Idioma",
    loginTitle: "Login Admin",
    loginSubtitle: "Inicia sesion para gestionar el menu y las traducciones de Mirchi.",
    usernameLabel: "Usuario",
    passwordLabel: "Contrasena",
    loginButton: "Entrar",
    adminHeroEyebrow: "Panel admin",
    adminHeroTitle: "Gestiona el menu de Mirchi desde un solo lugar.",
    adminHeroBody: "Agrega platos, actualiza nombres y precios, cambia secciones, traduce platos o elimina lo que ya no sirves.",
    adminReset: "Restablecer Menu Inicial",
    adminViewSite: "Ver Sitio",
    adminEditorEyebrow: "Editor de platos",
    adminEditorTitle: "Agregar un plato",
    adminListEyebrow: "Menu actual",
    adminListTitle: "Todos los platos",
    dishName: "Nombre del plato",
    dishNameEs: "Nombre del plato (espanol)",
    categoryLabel: "Categoria",
    priceLabel: "Precio",
    descriptionLabel: "Descripcion",
    descriptionEsLabel: "Descripcion (espanol)",
    saveItem: "Guardar Plato",
    cancelEdit: "Cancelar Edicion",
    edit: "Editar",
    delete: "Eliminar",
    logout: "Cerrar sesion",
    noDescription: "No se agrego descripcion.",
    noItems: "Aun no hay elementos en esta seccion."
  }
};

const starterMenu = [
  ["Samosa Chaat", "Chaat de Samosa", "quick-bites", "MX$ 139", "Crispy samosas with potato, peas, yogurt, tamarind chutney, mint chutney, onion, and sev.", "Samosas crujientes con papa, chicharos, yogur, chutney de tamarindo, chutney de menta, cebolla y sev."],
  ["Pav Bhaji", "Pav Bhaji", "quick-bites", "MX$ 149", "Mashed vegetables cooked with butter, tomato, onion, spices, and toasted buns.", "Pure de verduras cocinado con mantequilla, tomate, cebolla, especias y pan tostado."],
  ["Paneer Tikka", "Paneer Tikka", "veg-starters", "MX$ 189", "Paneer cubes marinated with yogurt, red chili, ginger, garlic, and bell peppers, then roasted.", "Cubos de paneer marinados con yogur, chile rojo, jengibre, ajo y pimientos, luego asados."],
  ["Veg Manchurian", "Manchurian Vegetal", "veg-starters", "MX$ 169", "Vegetable dumplings made with cabbage, carrot, onion, garlic, soy, and chili sauce.", "Bolas de vegetales hechas con col, zanahoria, cebolla, ajo, salsa de soya y salsa picante."],
  ["Chicken 65", "Pollo 65", "non-veg-starters", "MX$ 199", "Fried chicken with curry leaves, garlic, ginger, yogurt, red chili, and south Indian spices.", "Pollo frito con hojas de curry, ajo, jengibre, yogur, chile rojo y especias del sur de India."],
  ["Tandoori Chicken", "Pollo Tandoori", "non-veg-starters", "MX$ 219", "Chicken marinated with yogurt, lemon, garlic, ginger, paprika, and garam masala.", "Pollo marinado con yogur, limon, ajo, jengibre, paprika y garam masala."],
  ["Paneer Butter Masala", "Paneer Butter Masala", "veg-curries", "MX$ 229", "Paneer in a creamy tomato, butter, cashew, cream, and mild spice gravy.", "Paneer en una salsa cremosa de tomate, mantequilla, anacardo, crema y especias suaves."],
  ["Chana Masala", "Chana Masala", "veg-curries", "MX$ 209", "Chickpeas cooked with onion, tomato, ginger, garlic, cumin, and garam masala.", "Garbanzos cocidos con cebolla, tomate, jengibre, ajo, comino y garam masala."],
  ["Butter Chicken", "Pollo con Mantequilla", "non-veg-curries", "MX$ 249", "Tandoori chicken in a rich tomato, butter, cream, fenugreek, and spice sauce.", "Pollo tandoori en una salsa intensa de tomate, mantequilla, crema, fenogreco y especias."],
  ["Goat Curry", "Curry de Cabra", "non-veg-curries", "MX$ 279", "Goat cooked slowly with onion, tomato, ginger, garlic, roasted spices, and herbs.", "Cabra cocida lentamente con cebolla, tomate, jengibre, ajo, especias tostadas y hierbas."],
  ["Veg Biryani", "Biryani Vegetal", "rice-items", "MX$ 199", "Basmati rice layered with mixed vegetables, mint, saffron, fried onion, and biryani masala.", "Arroz basmati en capas con vegetales mixtos, menta, azafran, cebolla frita y masala de biryani."],
  ["Chicken Dum Biryani", "Biryani Dum de Pollo", "rice-items", "MX$ 239", "Basmati rice with chicken, yogurt, mint, fried onion, saffron, and biryani spices.", "Arroz basmati con pollo, yogur, menta, cebolla frita, azafran y especias de biryani."],
  ["Butter Naan", "Naan con Mantequilla", "breads", "MX$ 49", "Soft naan made with flour, yogurt, and butter, baked in the tandoor.", "Naan suave hecho con harina, yogur y mantequilla, horneado en tandoor."],
  ["Garlic Naan", "Naan con Ajo", "breads", "MX$ 59", "Tandoor-baked naan topped with garlic, cilantro, butter, and herbs.", "Naan horneado en tandoor cubierto con ajo, cilantro, mantequilla y hierbas."],
  ["Mango Lassi", "Lassi de Mango", "drinks", "MX$ 79", "Cold yogurt drink blended with mango pulp, milk, sugar, and cardamom.", "Bebida fria de yogur licuada con pulpa de mango, leche, azucar y cardamomo."],
  ["Masala Chai", "Te Masala", "drinks", "MX$ 59", "Indian tea brewed with milk, black tea, ginger, cardamom, and warming spices.", "Te indio preparado con leche, te negro, jengibre, cardamomo y especias aromaticas."]
];

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(error) {
      if (error) {
        reject(error);
        return;
      }
      resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows);
    });
  });
}

async function syncAdminUser() {
  const existingAdmin = await get("SELECT * FROM users WHERE username = ?", [adminUsername]);

  if (!existingAdmin) {
    await run(
      "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)",
      [adminUsername, bcrypt.hashSync(adminPassword, 10), adminDisplayName]
    );
    return;
  }

  const hasSamePassword = bcrypt.compareSync(adminPassword, existingAdmin.password_hash);
  const hasSameDisplayName = existingAdmin.display_name === adminDisplayName;

  if (!hasSamePassword || !hasSameDisplayName) {
    await run(
      "UPDATE users SET password_hash = ?, display_name = ? WHERE id = ?",
      [bcrypt.hashSync(adminPassword, 10), adminDisplayName, existingAdmin.id]
    );
  }
}

async function initializeDatabase() {
  await run("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, display_name TEXT NOT NULL)");
  await run("CREATE TABLE IF NOT EXISTS menu_items (id INTEGER PRIMARY KEY AUTOINCREMENT, category_key TEXT NOT NULL, name_en TEXT NOT NULL, name_hi TEXT, price TEXT NOT NULL, description_en TEXT, description_hi TEXT, position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  await run("ALTER TABLE menu_items ADD COLUMN name_es TEXT").catch(() => {});
  await run("ALTER TABLE menu_items ADD COLUMN description_es TEXT").catch(() => {});
  await run("UPDATE menu_items SET name_es = COALESCE(name_es, name_hi)").catch(() => {});
  await run("UPDATE menu_items SET description_es = COALESCE(description_es, description_hi)").catch(() => {});

  await syncAdminUser();

  const menuCount = await get("SELECT COUNT(*) AS count FROM menu_items");
  if (!menuCount || menuCount.count === 0) {
    let position = 1;
    for (const item of starterMenu) {
      await run("INSERT INTO menu_items (name_en, name_es, category_key, price, description_en, description_es, position) VALUES (?, ?, ?, ?, ?, ?, ?)", [item[0], item[1], item[2], item[3], item[4], item[5], position]);
      position += 1;
    }
  }
}

function getText(language) {
  return uiText[normalizeLanguage(language)];
}

function mapMenuRows(rows, language) {
  const lang = normalizeLanguage(language);
  return rows.map((row) => ({
    id: row.id,
    categoryKey: row.category_key,
    name: lang === "es" && row.name_es ? row.name_es : row.name_en,
    nameEn: row.name_en,
    nameEs: row.name_es || "",
    price: row.price,
    description: lang === "es" && row.description_es ? row.description_es : row.description_en,
    descriptionEn: row.description_en || "",
    descriptionEs: row.description_es || ""
  }));
}

function requireAuth(req, res, next) {
  if (!req.session.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(
  session({
    store: new SQLiteStore({
      db: path.basename(sessionDbPath),
      dir: sessionDbDirectory
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      maxAge: 1000 * 60 * 60 * 8
    }
  })
);

app.use((req, res, next) => {
  const nextLanguage = normalizeLanguage(req.query.lang || req.session.language || defaultPublicLanguage);
  req.session.language = nextLanguage;
  next();
});

app.use(express.static(__dirname));

app.get("/api/bootstrap", async (req, res) => {
  const language = normalizeLanguage(req.query.lang || req.session.language || defaultPublicLanguage);
  const rows = await all("SELECT * FROM menu_items ORDER BY category_key, position, id");
  res.json({
    language,
    text: getText(language),
    categories,
    menuItems: mapMenuRows(rows, language),
    session: req.session.user
      ? { authenticated: true, username: req.session.user.username, displayName: req.session.user.displayName }
      : { authenticated: false }
  });
});

app.get("/api/admin/bootstrap", requireAuth, async (req, res) => {
  const language = normalizeLanguage(req.query.lang || req.session.language || defaultAdminLanguage);
  const rows = await all("SELECT * FROM menu_items ORDER BY category_key, position, id");
  res.json({
    language,
    text: getText(language),
    categories,
    menuItems: mapMenuRows(rows, language),
    session: { authenticated: true, username: req.session.user.username, displayName: req.session.user.displayName }
  });
});

app.post("/api/language", (req, res) => {
  const language = normalizeLanguage(req.body.language);
  req.session.language = language;
  res.json({ success: true, language });
});

app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required." });
    return;
  }

  const user = await get("SELECT * FROM users WHERE username = ?", [username]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: "Invalid username or password." });
    return;
  }

  req.session.user = { id: user.id, username: user.username, displayName: user.display_name };
  res.json({ success: true, user: req.session.user });
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.post("/api/menu", requireAuth, async (req, res) => {
  const { categoryKey, nameEn, nameEs, price, descriptionEn, descriptionEs } = req.body;
  if (!categoryKey || !nameEn || !price) {
    res.status(400).json({ error: "Category, English name, and price are required." });
    return;
  }

  const positionRow = await get("SELECT COALESCE(MAX(position), 0) + 1 AS nextPosition FROM menu_items WHERE category_key = ?", [categoryKey]);
  const result = await run("INSERT INTO menu_items (category_key, name_en, name_es, price, description_en, description_es, position, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)", [categoryKey, nameEn, nameEs || "", price, descriptionEn || "", descriptionEs || "", positionRow.nextPosition]);
  res.status(201).json({ id: result.lastID });
});

app.put("/api/menu/:id", requireAuth, async (req, res) => {
  const { categoryKey, nameEn, nameEs, price, descriptionEn, descriptionEs } = req.body;
  if (!categoryKey || !nameEn || !price) {
    res.status(400).json({ error: "Category, English name, and price are required." });
    return;
  }

  await run("UPDATE menu_items SET category_key = ?, name_en = ?, name_es = ?, price = ?, description_en = ?, description_es = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [categoryKey, nameEn, nameEs || "", price, descriptionEn || "", descriptionEs || "", req.params.id]);
  res.json({ success: true });
});

app.delete("/api/menu/:id", requireAuth, async (req, res) => {
  await run("DELETE FROM menu_items WHERE id = ?", [req.params.id]);
  res.json({ success: true });
});

app.post("/api/menu/reset", requireAuth, async (req, res) => {
  await run("DELETE FROM menu_items");
  let position = 1;
  for (const item of starterMenu) {
    await run("INSERT INTO menu_items (name_en, name_es, category_key, price, description_en, description_es, position) VALUES (?, ?, ?, ?, ?, ?, ?)", [item[0], item[1], item[2], item[3], item[4], item[5], position]);
    position += 1;
  }
  res.json({ success: true });
});

app.get("/admin", (req, res) => {
  if (!req.session.user) {
    res.redirect("/login.html");
    return;
  }
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

initializeDatabase()
  .then(() => {
    app.listen(port, host, () => {
      console.log(`Mirchi app running at http://${host}:${port}`);
      console.log(`Using SQLite database at ${dbPath}`);
      console.log(`Using session store at ${sessionDbPath}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize app", error);
    process.exit(1);
  });
