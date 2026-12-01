const state = {
  products: [],
  cart: new Map(),
  page: 1,
  pageSize: 12,
  query: "",
  role: "guest",
};

const gate = document.querySelector("#gate");
const app = document.querySelector("#app");
const grid = document.querySelector("#grid");
const catalog = document.querySelector("#catalog");
const cartView = document.querySelector("#cart-view");
const cartList = document.querySelector("#cart-list");
const banner = document.querySelector("#banner");

function applyRole(role) {
  state.role = role === "others" ? "others" : "guest";
  const guest = state.role === "guest";
  document.querySelector("#profile").hidden = !guest;
  document.querySelector("#others-note").hidden = guest;
  document.querySelector("#logout").textContent = guest ? "End session" : "End session without saving";
  document.querySelector("#current-role").textContent = "Current role: " + (guest ? "Guest" : "Others");
}

function syncKeyField() {
  const guest = document.querySelector('input[name="role"]:checked').value === "guest";
  document.querySelector("#key-field").hidden = !guest;
  document.querySelector("#key").required = guest;
  if (!guest) document.querySelector("#key").value = "";
}

function showBanner(text) {
  banner.hidden = !text;
  banner.textContent = text || "";
}

async function enterApp() {
  const response = await fetch("/api/products");
  if (!response.ok) {
    showGate();
    return;
  }
  const data = await response.json();
  state.products = data.products;
  document.querySelector("#page-size").max = String(state.products.length);
  gate.hidden = true;
  app.hidden = false;
  renderCatalog();
}

function showGate(message) {
  app.hidden = true;
  gate.hidden = false;
  cartView.hidden = true;
  catalog.hidden = false;
  const done = document.querySelector("#gate-done");
  done.hidden = !message;
  done.textContent = message || "";
  document.querySelector("#key").value = "";
}

document.querySelectorAll('input[name="role"]').forEach((input) => {
  input.addEventListener("change", syncKeyField);
});

document.querySelector("#gate-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = document.querySelector("#gate-error");
  error.hidden = true;
  const key = document.querySelector("#key").value.trim();
  const role = new FormData(event.currentTarget).get("role");
  const response = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, role }),
  });
  const data = await response.json();
  if (!response.ok) {
    error.hidden = false;
    error.textContent = data.error || "Could not enter";
    return;
  }
  applyRole(data.role || role);
  document.querySelector("#gate-done").hidden = true;
  await enterApp();
});

document.querySelector("#logout").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  state.cart.clear();
  showGate();
});

function filtered() {
  const query = state.query.trim().toLowerCase();
  if (!query) return state.products;
  return state.products.filter((item) =>
    `${item.product} ${item.brand}`.toLowerCase().includes(query)
  );
}

function renderCatalog() {
  const items = filtered();
  const size = state.pageSize;
  const pages = Math.max(1, Math.ceil(items.length / size));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * size;
  const slice = items.slice(start, start + size);
  document.querySelector("#count-label").textContent = `${items.length} frames`;
  document.querySelector("#page-label").textContent = `${state.page} / ${pages}`;
  document.querySelector("#prev").disabled = state.page <= 1;
  document.querySelector("#next").disabled = state.page >= pages;
  document.querySelector("#cart-count").textContent = String(state.cart.size);
  grid.replaceChildren();
  slice.forEach((item) => grid.appendChild(productCard(item)));
}

function productCard(item) {
  const card = document.createElement("article");
  card.className = "product";
  const image = document.createElement("img");
  image.alt = item.product;
  image.src = "/images/" + encodeURIComponent(item.image);
  image.addEventListener("click", () => openDetail(item));
  const body = document.createElement("div");
  body.className = "product-body";
  const brand = document.createElement("p");
  brand.className = "brand";
  brand.textContent = item.brand;
  const title = document.createElement("h2");
  title.textContent = item.product;
  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = `Lens ${item.lens_width} mm · Bridge ${item.bridge_width} mm`;
  const styles = document.createElement("div");
  styles.className = "styles";
  [item.style_age, item.style_fashion, item.style_approachable].forEach((label) => {
    if (!label) return;
    const chip = document.createElement("span");
    chip.textContent = label;
    styles.appendChild(chip);
  });
  const actions = document.createElement("div");
  actions.className = "product-actions";
  const add = document.createElement("button");
  add.type = "button";
  const selected = state.cart.has(item.id);
  add.textContent = selected ? "Remove" : "Add to cart";
  add.className = selected ? "in-cart" : "";
  add.addEventListener("click", () => toggleCart(item.id));
  const more = document.createElement("button");
  more.type = "button";
  more.textContent = "Details";
  more.addEventListener("click", () => openDetail(item));
  actions.append(add, more);
  body.append(brand, title, meta, styles, actions);
  card.append(image, body);
  return card;
}

function toggleCart(id) {
  if (state.cart.has(id)) state.cart.delete(id);
  else state.cart.set(id, { grade: "", score: 0 });
  renderCatalog();
  if (!cartView.hidden) renderCart();
}

function openDetail(item) {
  const dialog = document.querySelector("#detail");
  const image = document.querySelector("#detail-image");
  image.src = "/images/" + encodeURIComponent(item.image);
  image.alt = item.product;
  const body = document.querySelector("#detail-body");
  body.replaceChildren();
  const rows = [
    ["Id", item.id],
    ["Name", item.product],
    ["Brand", item.brand],
    ["Lens width", `${item.lens_width} mm`],
    ["Bridge width", `${item.bridge_width} mm`],
    ["Age impression", item.style_age],
    ["Fashion", item.style_fashion],
    ["Approachability", item.style_approachable],
    ["Image", item.image],
  ];
  rows.forEach(([label, value]) => {
    const line = document.createElement("p");
    line.className = "meta";
    const strong = document.createElement("strong");
    strong.textContent = `${label}: `;
    line.append(strong, document.createTextNode(value || "—"));
    body.appendChild(line);
  });
  dialog.showModal();
}

document.querySelector("#detail-close").addEventListener("click", () => {
  document.querySelector("#detail").close();
});

document.querySelector("#page-size").addEventListener("change", (event) => {
  const max = state.products.length || 1;
  let size = Number(event.target.value);
  if (!Number.isFinite(size)) size = 12;
  size = Math.min(max, Math.max(1, Math.round(size)));
  event.target.value = String(size);
  state.pageSize = size;
  state.page = 1;
  renderCatalog();
});

document.querySelector("#query").addEventListener("input", (event) => {
  state.query = event.target.value;
  state.page = 1;
  renderCatalog();
});

document.querySelector("#prev").addEventListener("click", () => {
  state.page -= 1;
  renderCatalog();
});

document.querySelector("#next").addEventListener("click", () => {
  state.page += 1;
  renderCatalog();
});

document.querySelector("#open-cart").addEventListener("click", () => {
  catalog.hidden = true;
  cartView.hidden = false;
  showBanner("");
  renderCart();
});

document.querySelector("#back").addEventListener("click", () => {
  cartView.hidden = true;
  catalog.hidden = false;
  renderCatalog();
});

function renderCart() {
  document.querySelector("#cart-count").textContent = String(state.cart.size);
  cartList.replaceChildren();
  if (state.cart.size === 0) {
    const empty = document.createElement("p");
    empty.className = "rule";
    empty.textContent = "The cart is empty. Select 10 to 30 frames. Frames you leave out will definitely not be considered and are not saved.";
    cartList.appendChild(empty);
    return;
  }
  state.cart.forEach((score, id) => {
    const item = state.products.find((product) => product.id === id);
    if (!item) return;
    cartList.appendChild(cartRow(item, score));
  });
}

function cartRow(item, score) {
  const row = document.createElement("article");
  row.className = "cart-item";
  row.dataset.id = item.id;
  const image = document.createElement("img");
  image.alt = "";
  image.src = "/images/" + encodeURIComponent(item.image);
  const body = document.createElement("div");
  const title = document.createElement("h3");
  title.textContent = item.product;
  const meta = document.createElement("p");
  meta.className = "meta";
  meta.textContent = `${item.brand} · Lens ${item.lens_width} mm · Bridge ${item.bridge_width} mm`;
  body.append(title, meta, choiceGroup(item.id, "grade", "Grade", ["A", "B", "C"], score.grade), choiceGroup(item.id, "score", "Score", [1, 2, 3, 4, 5, 6, 7], score.score));
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove";
  remove.textContent = "Remove";
  remove.addEventListener("click", () => {
    state.cart.delete(item.id);
    renderCart();
  });
  body.appendChild(remove);
  row.append(image, body);
  return row;
}

function choiceGroup(id, field, label, values, current) {
  const wrap = document.createElement("div");
  const caption = document.createElement("p");
  caption.className = "meta";
  caption.textContent = label;
  const choices = document.createElement("div");
  choices.className = "choices";
  values.forEach((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice" + (current === value ? " selected" : "");
    button.textContent = String(value);
    button.addEventListener("click", () => {
      const saved = state.cart.get(id);
      if (!saved) return;
      saved[field] = value;
      choices.querySelectorAll(".choice").forEach((node) => node.classList.remove("selected"));
      button.classList.add("selected");
    });
    choices.appendChild(button);
  });
  wrap.append(caption, choices);
  return wrap;
}

document.querySelector("#profile").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = document.querySelector("#form-error");
  error.hidden = true;
  const missing = [...state.cart.entries()].filter(([, score]) => !score.grade || !score.score);
  document.querySelectorAll(".cart-item").forEach((row) => row.classList.remove("missing"));
  const countOk = state.cart.size >= 10 && state.cart.size <= 30;
  if (!countOk || missing.length) {
    error.hidden = false;
    error.textContent = countOk
      ? "Every frame in the cart still needs a grade and a score."
      : "Select 10 to 30 frames, then grade and score each one.";
    missing.forEach(([id]) => {
      const row = cartList.querySelector(`[data-id="${id}"]`);
      if (row) row.classList.add("missing");
    });
    return;
  }
  const form = event.currentTarget;
  const payload = new FormData(form);
  payload.set("cart", JSON.stringify([...state.cart.entries()].map(([id, score]) => ({
    id,
    grade: score.grade,
    score: score.score,
  }))));
  const finish = document.querySelector("#finish");
  finish.disabled = true;
  try {
    const response = await fetch("/api/submit", { method: "POST", body: payload });
    const data = await response.json();
    if (!response.ok) {
      error.hidden = false;
      error.textContent = data.error || "Could not save";
      return;
    }
    state.cart.clear();
    form.reset();
    document.querySelector("#avatar-preview").hidden = true;
    cartView.hidden = true;
    catalog.hidden = false;
    state.page = 1;
    renderCatalog();
    showBanner(`Saved record ${data.record_id}. Keep browsing, or end the session for the next guest.`);
    window.scrollTo(0, 0);
  } finally {
    finish.disabled = false;
  }
});

document.querySelector('input[name="avatar"]').addEventListener("change", (event) => {
  const file = event.target.files && event.target.files[0];
  const preview = document.querySelector("#avatar-preview");
  if (!file) {
    preview.hidden = true;
    return;
  }
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

fetch("/api/session").then(async (response) => {
  const data = await response.json();
  if (data.ok) {
    applyRole(data.role);
    await enterApp();
  }
});
