export const title = "Shop";

const f = (name, kind, required = false) => ({ name, kind, required });
// Rules default to admin only: orders hold customers' details, and the public pages read through the plugin.
const COLLECTIONS = {
  shop_products: [f("name", "text", true), f("slug", "text"), f("description", "text"), f("price", "number", true), f("stock", "number"), f("image", "text"), f("active", "bool"), f("categories", "json")],
  shop_categories: [f("name", "text", true), f("slug", "text"), f("text", "text"), f("image", "text"), f("position", "number")],
  shop_slides: [f("title", "text", true), f("text", "text"), f("button", "text"), f("url", "text"), f("image", "text"), f("position", "number")],
  shop_orders: [f("key", "text", true), f("status", "text", true), f("name", "text", true), f("email", "text", true), f("phone", "text"), f("address", "text", true),
    f("note", "text"), f("items", "json", true), f("shipping", "number", true), f("total", "number", true), f("currency", "text", true)],
  shop_settings: [f("name", "text", true), f("currency", "text", true), f("shipping", "number", true), f("payment", "text")],
};
// Categories and slides are edited alike: what each field is called, and what new ones start with.
const ORDERED = {
  categories: { c: "shop_categories", heading: "Categories", one: "category", main: "name", view: (r) => `/shop/category/${r.slug ?? r.id}`,
    about: "A product can be in several. Choose them on the product.",
    fields: { name: "Name", slug: `Address, after ${location.host}/shop/category/ (leave empty to make it from the name)`, text: "Short description (optional)" }, start: {} },
  slides: { c: "shop_slides", heading: "Slides", one: "slide", main: "title", view: () => "/",
    about: "They show on the homepage of themes with a slider, such as bazaar. Without any, the newest products are shown.",
    fields: { title: "Headline", text: "Text (optional)", button: "Button (optional)", url: "Where the button goes, such as /shop/category/kitchen" }, start: { button: "Shop now", url: "/shop" } },
};
const records = (c, id) => `/collections/${c}/records` + (id ? "/" + encodeURIComponent(id) : "");
const money = (cents, currency) => `${(cents / 100).toFixed(2)} ${currency}`;
const cents = (input) => Math.round(Number(input.value) * 100);

export default async function (admin, section = "orders", id, page) {
  const { view, el, api } = admin;
  const have = new Set((await api("GET", "/collections")).map((c) => c.name));
  const missing = Object.keys(COLLECTIONS).filter((c) => !have.has(c));
  const settings = missing.includes("shop_settings") ? null : (await api("GET", records("shop_settings"))).items[0];
  const show = (heading, ...kids) => view.replaceChildren(el("h1", { textContent: heading }), ...kids.filter(Boolean));
  if (missing.length || !settings) return setup(admin, show, missing);

  const menu = el("p", { className: "row" }, ...[["orders", "Orders"], ["products", "Products"], ["categories", "Categories"], ["slides", "Slides"], ["settings", "Settings"]].map(([key, text]) =>
    el("a", { href: `#x/shop/${key}`, textContent: text, ariaCurrent: key === section ? "page" : null })),
    el("a", { href: "/shop", target: "_blank", textContent: "View shop" }));
  const at = { admin, settings, show: (heading, ...kids) => show(heading, menu, ...kids) };
  if (section === "settings") return settingsPage(at);
  if (ORDERED[section]) {
    const kind = ORDERED[section];
    const { items, total } = await api("GET", `${records(kind.c)}?sort=position&per_page=200`);
    return id ? orderedPage(at, section, id === "new" ? null : items.find((r) => r.id === id) ?? (await api("GET", records(kind.c, id))), total) : ordered(at, section, items);
  }
  const n = id === "page" ? Number(page) || 1 : 1;
  if (section === "products") {
    if (id && id !== "page") return productPage(at, id === "new" ? null : await api("GET", records("shop_products", id)),
      (await api("GET", `${records("shop_categories")}?sort=position&per_page=200`)).items);
    return products(at, n);
  }
  if (id && id !== "page") return orderPage(at, await api("GET", records("shop_orders", id)));
  return orders(at, n);
}

function settingsForm({ el, guard }, s, text, save) {
  const name = el("input", { value: s.name, required: true });
  const currency = el("input", { value: s.currency, required: true, pattern: "[A-Z]{3}", maxLength: 3 });
  const shipping = el("input", { type: "number", min: 0, step: 0.01, value: s.shipping / 100, required: true });
  const payment = el("textarea", { value: s.payment ?? "", rows: 5 });
  return el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    await save({ name: name.value, currency: currency.value, shipping: cents(shipping), payment: payment.value });
  }) }, el("label", {}, "Shop name", name), el("label", {}, "Currency, such as EUR", currency), el("label", {}, "Delivery price per order", shipping),
    el("label", {}, "How to pay, shown after an order (for example, your bank details)", payment),
    el("div", {}, el("button", { textContent: text })));
}

function setup(admin, show, missing) {
  const { el, api } = admin;
  show("Set up the shop", el("p", { textContent: "This creates the collections for products, orders and settings. You can change these details later." }),
    settingsForm(admin, { name: "Shop", currency: "EUR", shipping: 0 }, "Create shop", async (data) => {
      for (const name of missing) await api("POST", "/collections", { name, fields: COLLECTIONS[name] });
      await api("POST", records("shop_settings"), data);
      location.hash = "x/shop/products";
    }));
}

function settingsPage({ admin, settings, show }) {
  show("Shop settings", settingsForm(admin, settings, "Save settings", async (data) => {
    await admin.api("PATCH", records("shop_settings", settings.id), data);
    admin.notice("Settings saved.");
  }));
}

function ordered({ admin: { el }, show }, section, items) {
  const { heading, one, main, about, view } = ORDERED[section];
  show(heading, el("p", { textContent: about }), el("p", {}, el("a", { href: `#x/shop/${section}/new`, textContent: `Add a ${one}` })),
    items.length ? el("ul", { className: "list" }, ...items.map((r) => el("li", {}, el("a", { href: `#x/shop/${section}/${r.id}`, textContent: r[main] }),
      el("span", { className: "muted", textContent: r.position == null ? "" : `Position ${r.position}` }), el("a", { href: view(r), target: "_blank", textContent: "View", ariaLabel: `View ${r[main]}` }))))
      : el("p", { className: "muted", textContent: `No ${section} yet.` }));
}

function orderedPage({ admin: { el, button, guard, notice, api, imageInput }, show }, section, r, total) {
  const { c, one, main, fields, start } = ORDERED[section];
  const inputs = Object.fromEntries(Object.keys(fields).map((k) => [k, el("input", { value: (r ?? start)[k] ?? "", required: k === main })]));
  const position = el("input", { type: "number", min: 1, step: 1, value: r ? r.position ?? "" : total + 1 });
  const image = imageInput("Image (optional)", r?.image);
  const leave = (text) => { notice(text); location.hash = `x/shop/${section}`; };
  show(r ? `Edit ${one}` : `New ${one}`, el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    const data = { ...Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value])), position: position.value === "" ? null : Number(position.value), image: await image.save() };
    if (r) await api("PATCH", records(c, r.id), data);
    else await api("POST", records(c), data);
    leave("Saved.");
  }) }, ...Object.entries(fields).map(([k, text]) => el("label", {}, text, inputs[k])), image, el("label", {}, "Position, lowest first", position),
    el("div", { className: "row" }, el("button", { textContent: `Save ${one}` }), r ? button(`Delete ${one}`, async () => {
      if (!confirm(`Delete “${r[main]}”? This can’t be undone.${section === "categories" ? " Its products stay." : ""}`)) return;
      await api("DELETE", records(c, r.id));
      leave("Deleted.");
    }) : null)));
}

function pager(el, section, page, total) {
  return el("div", { className: "row" },
    page > 1 ? el("a", { href: `#x/shop/${section}/page/${page - 1}`, textContent: "Previous" }) : null,
    page * 30 < total ? el("a", { href: `#x/shop/${section}/page/${page + 1}`, textContent: "Next" }) : null);
}

async function products({ admin: { el, api }, settings, show }, page) {
  const { items, total } = await api("GET", `${records("shop_products")}?sort=name&page=${page}`);
  const stock = (p) => (p.stock == null ? "stock not counted" : `${p.stock} in stock`);
  show("Products", el("p", {}, el("a", { href: "#x/shop/products/new", textContent: "Add a product" })),
    total ? el("ul", { className: "list" }, ...items.map((p) => el("li", {}, el("a", { href: `#x/shop/products/${p.id}`, textContent: p.name }),
      el("span", { className: "muted", textContent: `${p.active ? "For sale" : "Hidden"}, ${stock(p)}` }), el("span", { textContent: money(p.price, settings.currency) }),
      p.active ? el("a", { href: `/shop/${p.slug ?? p.id}`, target: "_blank", textContent: "View", ariaLabel: `View ${p.name}` }) : null)))
      : el("p", { className: "muted", textContent: "No products yet." }),
    pager(el, "products", page, total));
}

function productPage({ admin: { el, button, guard, notice, api, imageInput }, settings, show }, p, categories) {
  const name = el("input", { value: p?.name ?? "", required: true });
  const slug = el("input", { value: p?.slug ?? "", spellcheck: false });
  const description = el("textarea", { value: p?.description ?? "", rows: 6 });
  const price = el("input", { type: "number", min: 0, step: 0.01, value: p ? p.price / 100 : "", required: true });
  const stock = el("input", { type: "number", min: 0, step: 1, value: p?.stock ?? "" });
  const image = imageInput("Image (optional)", p?.image);
  const active = el("input", { type: "checkbox", checked: p?.active ?? true });
  const chosen = categories.map((c) => el("input", { type: "checkbox", value: c.id, checked: !!p?.categories?.includes?.(c.id) }));
  show(p ? "Edit product" : "New product", el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    const data = { name: name.value, slug: slug.value, description: description.value, price: cents(price), stock: stock.value === "" ? null : Number(stock.value), image: await image.save(), active: active.checked, categories: chosen.filter((i) => i.checked).map((i) => i.value) };
    // Only what changed is sent, so saving a description can't undo a sale's stock change.
    if (p) await api("PATCH", records("shop_products", p.id), Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== p[k])));
    else await api("POST", records("shop_products"), data);
    notice("Product saved.");
    location.hash = "x/shop/products";
  }) }, el("label", {}, "Name", name),
    el("label", {}, `Address, after ${location.host}/shop/ (leave empty to make it from the name)`, slug), el("label", {}, "Description", description), el("label", {}, `Price in ${settings.currency}`, price),
    el("label", {}, "Number in stock (leave empty to not count it)", stock),
    el("fieldset", {}, el("legend", { textContent: "Categories" }), ...categories.map((c, i) => el("label", { className: "check" }, chosen[i], c.name)),
      categories.length ? null : el("a", { href: "#x/shop/categories/new", textContent: "Add a category" })), image,
    el("label", { className: "check" }, active, "For sale"),
    el("div", { className: "row" }, el("button", { textContent: "Save product" }), p ? button("Delete product", async () => {
      if (!confirm(`Delete “${p.name}”? This can’t be undone. Past orders keep its name and price.`)) return;
      await api("DELETE", records("shop_products", p.id));
      notice("Product deleted.");
      location.hash = "x/shop/products";
    }) : null)));
}

async function orders({ admin: { el, api }, show }, page) {
  const { items, total } = await api("GET", `${records("shop_orders")}?page=${page}`);
  show("Orders", total ? el("ul", { className: "list" }, ...items.map((o) => el("li", {}, el("a", { href: `#x/shop/orders/${o.id}`, textContent: `${o.id.slice(0, 8)}, ${o.name}` }),
    el("span", { className: "muted", textContent: `${o.status}, ${new Date(o.created).toLocaleString()}` }), el("span", { textContent: money(o.total, o.currency) }))))
    : el("p", { className: "muted", textContent: "No orders yet." }), pager(el, "orders", page, total));
}

function orderPage({ admin: { el, guard, notice, api }, show }, o) {
  const status = el("select", { disabled: o.status === "cancelled" }, ...["new", "paid", "shipped", "cancelled"].map((s) => el("option", { textContent: s, selected: s === o.status })));
  const row = (a, b) => el("tr", {}, el("td", { textContent: a }), el("td", { textContent: b }));
  show(`Order ${o.id.slice(0, 8)}`,
    el("form", { className: "row", onsubmit: guard(async (e) => {
      e.preventDefault();
      if (status.value === "cancelled" && !confirm("Cancel this order? Its products go back in stock, and it can’t be reopened.")) return;
      await api("PATCH", records("shop_orders", o.id), { status: status.value });
      notice("Order saved.");
      location.hash = "x/shop/orders";
    }) }, el("label", {}, "Status", status), o.status === "cancelled" ? null : el("button", { textContent: "Save status" })),
    el("table", {}, el("tbody", {}, ...o.items.map((l) => row(`${l.qty} × ${l.name}`, money(l.price * l.qty, o.currency))), row("Delivery", money(o.shipping, o.currency)), row("Total", money(o.total, o.currency)))),
    el("h2", { textContent: "Customer" }), el("pre", { textContent: [o.name, o.email, o.phone, o.address].filter(Boolean).join("\n") }),
    o.note ? el("h2", { textContent: "Note" }) : null, o.note ? el("pre", { textContent: o.note }) : null);
}
