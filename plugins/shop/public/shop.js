// The cart lives in this browser as { productId: quantity }. Prices always come from the server.
const read = () => { try { return JSON.parse(localStorage.getItem("shop-cart")) ?? {}; } catch { return {}; } };
const count = () => {
  const n = Object.values(read()).reduce((a, b) => a + b, 0);
  for (const place of document.querySelectorAll("[data-count]")) place.textContent = n ? `(${n})` : "";
};
const write = (cart) => { localStorage.setItem("shop-cart", JSON.stringify(cart)); count(); };
function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k != null));
  return node;
}
count();
addEventListener("storage", count);

// Any form with data-add="PRODUCT ID" adds to the cart, with or without a field named qty. The answer goes
// to the nearest element with role=status.
document.addEventListener("submit", (e) => {
  const add = e.target.closest("form[data-add]");
  if (!add) return;
  e.preventDefault();
  const cart = read();
  const id = add.dataset.add;
  cart[id] = Math.min(Number(add.qty?.max ?? add.dataset.max ?? 99), (cart[id] ?? 0) + Number(add.qty?.value ?? 1));
  write(cart);
  add.dataset.added = cart[id];
  let near = add.parentElement;
  while (near && !near.querySelector("[role=status]")) near = near.parentElement;
  near?.querySelector("[role=status]").replaceChildren(`${cart[id]} in your cart. `, el("a", { href: "/shop/cart", textContent: "Go to cart" }));
});

const form = document.getElementById("checkout");
if (form) {
  const status = document.getElementById("cart-status");
  const box = document.getElementById("cart");
  const submit = form.querySelector("button");
  const key = crypto.getRandomValues(new Uint32Array(4)).join("-");
  let quote;

  const set = (id, qty) => { const cart = read(); if (qty) cart[id] = qty; else delete cart[id]; write(cart); return load(); };
  const load = async () => {
    const cart = Object.entries(read());
    box.hidden = !cart.length;
    status.replaceChildren();
    if (!cart.length) return status.append("Your cart is empty. ", el("a", { href: "/shop", textContent: "Go to the shop" }));
    const res = await fetch("/x/shop/quote?items=" + cart.map(([id, qty]) => `${id}:${qty}`).join(","));
    const got = await res.json();
    if (!res.ok) { box.hidden = true; return status.append(got.message); }
    quote = got;
    submit.disabled = !quote.ok;
    submit.textContent = `Place order for ${quote.total_text}`;
    document.getElementById("lines").replaceChildren(el("table", {}, el("tbody", {},
      ...quote.lines.map((l) => el("tr", {}, el("td", {}, l.name,
        l.problem ? el("strong", { textContent: " " + l.problem }) : null,
        el("div", { className: "line" },
          el("input", { type: "number", min: 1, max: 99, value: l.qty, ariaLabel: `Quantity of ${l.name}`, onchange: (e) => set(l.id, Math.min(99, Math.max(1, Math.round(e.target.value) || 1))).catch(failed) }),
          el("button", { type: "button", className: "quiet", textContent: "Remove", ariaLabel: `Remove ${l.name}`, onclick: () => set(l.id, 0).catch(failed) }))),
        el("td", { textContent: l.text }))),
      el("tr", {}, el("td", { textContent: "Delivery" }), el("td", { textContent: quote.shipping_text })),
      el("tr", {}, el("th", { scope: "row", textContent: "Total" }), el("td", {}, el("strong", { textContent: quote.total_text }))))));
  };
  const failed = () => status.replaceChildren("The shop can’t be reached. Check your connection and try again.");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submit.disabled = true;
    try {
      const res = await fetch("/x/shop/order", { method: "POST", body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), key, total: quote.total, items: quote.lines.map(({ id, qty }) => ({ id, qty })) }) });
      const got = await res.json();
      if (res.ok) { write({}); return location.replace(`/shop/order?id=${got.id}`); }
      if (res.status === 409) await load(); else submit.disabled = false;
      status.replaceChildren(got.message);
      status.scrollIntoView({ block: "center" });
    } catch { failed(); submit.disabled = false; status.scrollIntoView({ block: "center" }); }
  });
  load().catch(failed);
}
