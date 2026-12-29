export const title = "Pages";

const PAGES = "/collections/site_pages/records";
const MENUS = "/collections/site_menus/records";
const PATTERNS = "/collections/site_patterns/records";
const f = (name, kind, required = false) => ({ name, kind, required });
const COLLECTIONS = {
  site_pages: [f("title", "text", true), f("slug", "text", true), f("description", "text"), f("blocks", "json"), f("published", "bool"), f("home", "bool")],
  site_menus: [f("name", "text", true), f("items", "json"), f("header", "bool"), f("footer", "bool")],
  site_patterns: [f("name", "text", true), f("blocks", "json", true)],
};

// ---- blocks and patterns ----

const t = (text) => [{ t: text }];
const p = (text, more) => ({ type: "paragraph", text: t(text), ...more });
const h = (text, level = 2, more) => ({ type: "heading", level, text: t(text), ...more });
const btn = (label, url, more) => ({ type: "button", label, url, ...more });
const column = (...blocks) => ({ type: "column", blocks });
const columns = (...all) => ({ type: "columns", blocks: all });
const section = (tone, ...blocks) => ({ type: "section", tone, blocks });
const ask = (q, a) => ({ type: "details", summary: t(q), text: t(a) });

// What "Add" offers: a name, and the block it starts as.
const BLOCKS = {
  paragraph: ["Paragraph", { text: [] }],
  heading: ["Heading", { level: 2, text: [] }],
  list: ["List", { items: [[]] }],
  image: ["Image", { url: "", alt: "" }],
  button: ["Button", { label: "", url: "" }],
  quote: ["Quote", { text: [], by: [] }],
  details: ["Question and answer", { summary: [], text: [] }],
  columns: ["Columns", { blocks: [column(), column()] }],
  section: ["Section", { tone: "soft", blocks: [] }],
  separator: ["Line", {}],
  spacer: ["Space", { size: "medium" }],
  posts: ["Newest posts", { count: 3 }],
  products: ["Newest products", { count: 4 }],
};
const nameOf = (type) => BLOCKS[type]?.[0] ?? (type === "column" ? "Column" : "Unknown block");

const C = { align: "center" };
const STARTERS = {
  "Hero": [section("soft", h("Say what you do in one line", 1, C), p("Add a sentence about who it’s for and why it helps them.", { ...C, large: true }), btn("Get in touch", "/contact", C))],
  "Three features": [h("Why people choose us", 2, C), columns(
    column(h("First reason", 3), p("Explain it in one or two short sentences.")),
    column(h("Second reason", 3), p("Say what the customer gets from it.")),
    column(h("Third reason", 3), p("Add a detail that makes it real, such as a number or a place.")))],
  "Image and text": [columns(column({ type: "image", url: "", alt: "" }), column(h("Tell the story behind it"), p("Describe what the picture shows and why it matters."), btn("Read more", "/about")))],
  "Call to action": [section("accent", h("Ready to start?", 2, C), p("Say what happens after they click.", C), btn("Contact us", "/contact", C))],
  "Questions and answers": [h("Common questions"), ask("How long does delivery take?", "Write your answer here."), ask("Can I return something?", "Write your answer here."), ask("How do I reach you?", "Write your answer here.")],
  "Customer quote": [section("soft", { type: "quote", text: t("Paste a sentence a real customer wrote to you."), by: t("Their name, and where they’re from") })],
  "Price list": [h("Prices", 2, C), columns(
    ...["Small", "Medium", "Large"].map((n) => column(h(n, 3), p("00 EUR", { large: true }), { type: "list", items: [t("What’s included"), t("Another thing")] }, btn("Choose " + n.toLowerCase(), "/contact"))))],
  "Contact details": [h("Contact", 2, C), columns(
    column(h("Visit", 3), p("Street and number\nPostcode and town")),
    column(h("Write or call", 3), { type: "paragraph", text: [{ t: "you@example.com", href: "mailto:you@example.com" }] }, p("Your phone number")),
    column(h("Opening hours", 3), p("Monday to Friday\n9:00 to 17:00")))],
  "From the shop": [h("New in the shop", 2, C), { type: "products", count: 4 }, btn("See everything", "/shop", C)],
  "From the blog": [h("From the blog", 2, C), { type: "posts", count: 3 }, btn("Read the blog", "/blog", { ...C, outline: true })],
};

// Sections go only at the top, columns at the top or in a section, and columns hold only columns.
const fits = (type, parent) => type === "section" ? !parent
  : type === "columns" ? !parent || parent.type === "section"
  : (type === "column") === (parent?.type === "columns");

const slugify = (s) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const address = (v) => (v = v.trim(), !v || /^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(v) ? v : "https://" + v);

// Reads typed text back as runs. Only bold, italic, links and line breaks survive.
function runs(root) {
  const out = [];
  const add = (text, m) => {
    const last = out.at(-1);
    if (last && last.b === m.b && last.i === m.i && last.href === m.href) last.t += text;
    else if (text) out.push({ t: text, ...m });
  };
  (function walk(node, m) {
    for (const c of node.childNodes) {
      if (c.nodeType === 3) add(c.data.replace(/\u00a0/g, " "), m);
      else if (c.nodeName === "BR") add("\n", m);
      else if (c.nodeType === 1) {
        if (/^(DIV|P|LI)$/.test(c.nodeName) && out.length && !out.at(-1).t.endsWith("\n")) add("\n", m);
        const next = { ...m };
        if (/^(B|STRONG)$/.test(c.nodeName)) next.b = true;
        if (/^(I|EM)$/.test(c.nodeName)) next.i = true;
        if (c.nodeName === "A") next.href = c.getAttribute("href");
        walk(c, next);
      }
    }
  })(root, {});
  // Browsers keep one line break at the end of a line that is being typed.
  if (out.length) out.at(-1).t = out.at(-1).t.replace(/\n$/, "");
  return out.filter((r) => r.t);
}

// Links to what other plugins add to the site.
const plugins = (have) => [have.has("posts") && { label: "Blog", url: "/blog" }, have.has("shop_settings") && { label: "Shop", url: "/shop" }].filter(Boolean);
const tabs = (el, here) => el("p", { className: "row" }, ...[["", "Pages"], ["/menus", "Menus"]].map(([to, text]) =>
  el("a", { href: "#x/pages" + to, ariaCurrent: here === text ? "page" : null }, here === text ? el("strong", { textContent: text }) : text)));

// ---- list of pages ----

export default async function (admin, id, n) {
  const { view, el, button, api } = admin;
  const have = new Set((await api("GET", "/collections")).map((c) => c.name));
  const missing = Object.keys(COLLECTIONS).filter((c) => !have.has(c));
  if (missing.length) {
    return view.replaceChildren(el("h1", { textContent: title }),
      el("p", { textContent: "Build pages for your site from blocks such as text, images, columns and buttons." }),
      button("Set up pages", async () => {
        for (const name of missing) await api("POST", "/collections", { name, fields: COLLECTIONS[name] });
        // Starts with the links a site already has, ready to change under Menus.
        if (missing.includes("site_menus")) {
          await api("POST", MENUS, { name: "Main menu", header: true, footer: false, items: [{ label: "Home", url: "/" }, ...plugins(have)] });
        }
        await list(admin, 1);
      }, ""));
  }
  if (id === "menus") return n ? editMenu(admin, have, n === "new" ? null : await api("GET", `${MENUS}/${encodeURIComponent(n)}`)) : menuList(admin);
  if (id && id !== "page") return edit(admin, id === "new" ? null : await api("GET", `${PAGES}/${encodeURIComponent(id)}`));
  await list(admin, Number(n) || 1);
}

async function list({ view, el, api }, n) {
  const { items, total } = await api("GET", `${PAGES}?sort=title&page=${n}`);
  const state = (x) => [x.published ? "Published" : "Draft", x.home && "homepage"].filter(Boolean).join(", ");
  view.replaceChildren(el("h1", { textContent: title }), tabs(el, "Pages"),
    el("p", {}, el("a", { href: "#x/pages/new", textContent: "Add a page" })),
    total ? el("ul", { className: "list" }, ...items.map((x) => el("li", {},
      el("a", { href: `#x/pages/${x.id}`, textContent: x.title }),
      el("span", { className: "muted", textContent: `/${x.slug}` }),
      el("span", { className: "muted", textContent: state(x) }),
      x.published ? el("a", { href: `/${x.slug}`, target: "_blank", textContent: "View", ariaLabel: `View ${x.title}` }) : null)))
      : el("p", { className: "muted", textContent: "No pages yet." }),
    el("div", { className: "row" },
      n > 1 ? el("a", { href: `#x/pages/page/${n - 1}`, textContent: "Previous" }) : null,
      n * 30 < total ? el("a", { href: `#x/pages/page/${n + 1}`, textContent: "Next" }) : null));
}

// ---- menus ----

async function menuList({ view, el, api }) {
  const { items } = await api("GET", MENUS + "?sort=name&per_page=200");
  const place = (m) => [m.header && "top of every page", m.footer && "bottom of every page"].filter(Boolean).join(", ");
  view.replaceChildren(el("h1", { textContent: "Menus" }), tabs(el, "Menus"),
    el("p", {}, el("a", { href: "#x/pages/menus/new", textContent: "Create a menu" })),
    items.length ? el("ul", { className: "list" }, ...items.map((m) => el("li", {},
      el("a", { href: `#x/pages/menus/${m.id}`, textContent: m.name }),
      el("span", { className: "muted", textContent: `${m.items?.length ?? 0} links, ${place(m) || "not shown"}` }))))
      : el("p", { className: "muted", textContent: "No menus yet. Until you make one, each page keeps the links of its theme." }));
}

async function editMenu({ view, el, button, guard, notice, api }, have, menu) {
  const pages = (await api("GET", PAGES + "?sort=title&per_page=200")).items;
  const pageOf = (it) => pages.find((x) => x.id === it.page);
  let items = Array.isArray(menu?.items) ? structuredClone(menu.items) : [];
  const status = el("span", { className: "muted", role: "status" });
  const touched = () => (status.textContent = "Unsaved changes");
  const add = (more) => { items.push(...more); touched(); draw(); };

  // An item moves together with everything under it.
  const size = (i) => { let n = 1; if (!items[i].sub) while (items[i + n]?.sub) n++; return n; };
  const move = (i, step) => {
    const n = size(i);
    let to;
    if (step < 0) { to = i - 1; if (!items[i].sub) while (to > 0 && items[to].sub) to--; }
    else to = i + (items[i].sub ? 1 : size(i + n));
    const part = items.splice(i, n);
    items.splice(to, 0, ...part);
    return to;
  };

  const box = el("ol", { className: "menu-items" });
  function draw(focus) {
    if (items[0]) delete items[0].sub; // there is nothing for the first one to be under
    box.replaceChildren(...items.map((it, i) => {
      const page = it.page && pageOf(it), name = it.label || page?.title || "this link";
      const label = el("input", { value: it.label ?? "", placeholder: page?.title ?? "", required: !it.page, maxLength: 100, oninput: () => { it.label = label.value; touched(); } });
      const url = it.page ? null : el("input", { value: it.url ?? "", placeholder: "Leave empty for a heading", onchange: () => { it.url = url.value = address(url.value); touched(); } });
      const act = (text, key, off, go) => {
        const b = Object.assign(button(text, () => { const at = go(); touched(); draw([at, key]); }), { disabled: off, ariaLabel: `${text}: ${name}` });
        b.dataset.key = key;
        return b;
      };
      const li = el("li", {},
        el("div", { className: "menu-fields" }, el("label", {}, "Text", label),
          url ? el("label", {}, "Address", url) : el("p", { className: "muted", textContent: !page ? "This page was deleted. Remove the link." : page.published ? `Page /${page.slug}` : `Page /${page.slug}, a draft. The link shows once it’s published.` })),
        el("div", { className: "menu-tools" },
          act("Up", "up", i === 0, () => move(i, -1)),
          act("Down", "down", i + size(i) >= items.length, () => move(i, 1)),
          it.sub ? act("Move out", "level", false, () => { delete it.sub; return i; })
            : act("Make submenu", "level", i === 0 || size(i) > 1, () => { it.sub = true; return i; }),
          act("Remove", "remove", false, () => { if (!it.sub) for (let k = i + 1; items[k]?.sub; k++) delete items[k].sub; items.splice(i, 1); return Math.min(i, items.length - 1); })));
      if (it.sub) li.className = "sub";
      return li;
    }));
    empty.hidden = items.length > 0;
    if (focus) {
      const row = box.children[focus[0]];
      (row?.querySelector(`[data-key=${focus[1]}]:enabled`) ?? row?.querySelector("button:enabled"))?.focus();
    }
  }
  const empty = el("p", { className: "muted", textContent: "Nothing here yet. Add pages or links from the list." });

  const picks = pages.map((x) => ({ x, tick: el("input", { type: "checkbox" }) }));
  const text = el("input", { required: true, maxLength: 100 });
  const to = el("input", { placeholder: "/about or https://…" });
  const quick = [{ label: "Home", url: "/" }, ...plugins(have)];
  const adding = el("div", { className: "stack" }, el("h2", { textContent: "Add links" }),
    pages.length ? el("fieldset", { className: "menu-pages" }, el("legend", { textContent: "Pages" }),
      ...picks.map(({ x, tick }) => el("label", { className: "check" }, tick, x.title + (x.published ? "" : " (draft)")))) : el("p", { className: "muted", textContent: "You have no pages yet." }),
    pages.length ? el("div", {}, button("Add ticked pages", () => {
      const chosen = picks.filter((k) => k.tick.checked);
      if (!chosen.length) throw new Error("Tick at least one page first.");
      add(chosen.map((k) => ({ page: k.x.id })));
      chosen.forEach((k) => (k.tick.checked = false));
    })) : null,
    el("div", { className: "row" }, ...quick.map((q) => button("Add " + q.label, () => add([{ ...q }])))),
    el("form", { className: "stack", onsubmit: (e) => {
      e.preventDefault();
      add([{ label: text.value.trim(), url: address(to.value) }]);
      e.target.reset();
    } }, el("h2", { textContent: "Your own link" }), el("label", {}, "Text", text), el("label", {}, "Address. Leave it empty for a heading that only opens a submenu.", to),
      el("div", {}, el("button", { className: "quiet", textContent: "Add link" }))));

  const name = el("input", { value: menu?.name ?? "", required: true, maxLength: 100, oninput: touched });
  const top = el("input", { type: "checkbox", checked: menu ? !!menu.header : false, onchange: touched });
  const bottom = el("input", { type: "checkbox", checked: menu ? !!menu.footer : false, onchange: touched });
  let busy = false;
  const form = el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    try {
      const data = { name: name.value.trim(), items: items.map((it) => ({ ...it, ...(it.label == null ? {} : { label: it.label.trim() }) })), header: top.checked, footer: bottom.checked };
      const saved = menu ? await api("PATCH", `${MENUS}/${menu.id}`, data) : await api("POST", MENUS, data);
      if (!menu) { history.replaceState(null, "", `#x/pages/menus/${saved.id}`); actions.append(remove); }
      menu = saved;
      status.textContent = "";
      notice(saved.header || saved.footer ? "Menu saved. It’s live on your site." : "Menu saved. Tick where it shows to put it on your site.");
    } finally { busy = false; }
  }) });
  const remove = button("Delete menu", async () => {
    if (!confirm(`Delete “${menu.name}”? Your pages stay as they are.`)) return;
    await api("DELETE", `${MENUS}/${menu.id}`);
    notice("Menu deleted.");
    location.hash = "x/pages/menus";
  });
  const actions = el("div", { className: "row" }, el("button", { textContent: "Save menu" }), menu ? remove : null, status);
  form.append(el("label", {}, "Name, only for you", name), el("h2", { textContent: "Links" }), empty, box,
    el("h2", { textContent: "Where it shows" }), el("label", { className: "check" }, top, "Top of every page"), el("label", { className: "check" }, bottom, "Bottom of every page"), actions);
  draw();
  view.replaceChildren(el("link", { rel: "stylesheet", href: "/x/pages/editor.css" }), el("h1", { textContent: menu ? "Edit menu" : "New menu" }), tabs(el, "Menus"),
    el("div", { className: "menu-edit" }, form, adding));
}

// ---- editor ----

async function edit({ view, el, button, guard, notice, api, imageInput }, saved) {
  const [mine, others, menus] = await Promise.all([api("GET", PATTERNS + "?sort=name&per_page=200"), api("GET", PAGES + "?sort=title&per_page=200"), api("GET", MENUS + "?header=true")]);

  // The tick that puts this page in the menu at the top of the site.
  const mainMenu = menus.items[0];
  const listed = (m) => !!saved && (m?.items ?? []).some((it) => it.page === saved.id);
  let inMenu = listed(mainMenu);
  async function saveInMenu() {
    if (!mainMenu) return;
    const now = await api("GET", `${MENUS}/${mainMenu.id}`); // it may have changed since
    if (listed(now) === inMenu) return;
    const items = [];
    let gone = false;
    for (const { ...it } of now.items ?? []) {
      if (!it.sub) gone = false;
      else if (gone) delete it.sub; // what was under this page moves up
      if (!inMenu && it.page === saved.id) gone = !it.sub; else items.push(it);
    }
    if (inMenu) items.push({ page: saved.id });
    await api("PATCH", `${MENUS}/${mainMenu.id}`, { items });
  }

  // Every block gets an id while it's being edited. Ids aren't saved.
  let ids = 0;
  const withIds = (blocks) => (Array.isArray(blocks) ? blocks : []).map((b) => ({ ...structuredClone(b), id: "b" + ++ids, ...(b.type === "column" || b.type === "columns" || b.type === "section" ? { blocks: withIds(b.blocks) } : {}) }));
  const clean = (blocks) => blocks.map(({ id, ...b }) => (b.blocks ? { ...b, blocks: clean(b.blocks) } : b));
  const FIELDS = ["title", "slug", "description", "home"];
  const plain = () => ({ ...Object.fromEntries(FIELDS.map((k) => [k, page[k]])), blocks: clean(page.blocks) });
  const open = (from) => ({ title: from?.title ?? "", slug: from?.slug ?? "", description: from?.description ?? "", home: !!from?.home, blocks: withIds(from?.blocks ?? [p("")].map((b) => ({ ...b, text: [] }))) });

  // Unsaved work is kept in this browser, so a closed tab or an ended session loses nothing.
  const backup = () => `page-backup:${saved?.id ?? "new"}`;
  const kept = (() => { try { return JSON.parse(localStorage.getItem(backup())); } catch { return null; } })();
  let page = open(kept?.page ?? saved);
  let base = kept ? kept.base : saved?.updated; // the version these edits started from
  let autoSlug = !page.slug;

  const find = (id, blocks = page.blocks, parent = null) => {
    for (const [index, block] of blocks.entries()) {
      if (block.id === id) return { block, blocks, index, parent };
      const inner = block.blocks && find(id, block.blocks, block);
      if (inner) return inner;
    }
    return null;
  };

  // ---- changes and history ----

  const snapshot = () => JSON.stringify({ title: page.title, blocks: page.blocks });
  let now = snapshot(), past = [], future = [], last = {}, version = 0, dirty = !!kept, busy = false, selected = null;
  const status = el("span", { role: "status" });
  const showStatus = () => (status.textContent = dirty ? "Unsaved changes" : saved ? (saved.published ? "Published" : "Draft saved") : "New page");

  function touched() {
    version++;
    dirty = true;
    showStatus();
    try { localStorage.setItem(backup(), JSON.stringify({ base, page: plain() })); } catch {} // full or blocked storage: only the safety copy is lost
  }
  // Call after a change to the title or blocks. Changes with the same tag within a second undo together.
  function changed(tag) {
    if (!(tag && tag === last.tag && Date.now() - last.at < 1000)) { past.push(now); past = past.slice(-100); }
    last = { tag, at: Date.now() };
    future = [];
    now = snapshot();
    if (autoSlug) { page.slug = slugify(page.title); if (slugInput) slugInput.value = page.slug; }
    touched();
    undoButton.disabled = false;
    redoButton.disabled = true;
  }
  const travel = (from, to) => guard(async () => {
    if (!from().length) return;
    to().push(now);
    now = from().pop();
    Object.assign(page, JSON.parse(now));
    last = {};
    touched();
    undoButton.disabled = !past.length;
    redoButton.disabled = !future.length;
    if (selected && !find(selected)) selected = null;
    panel();
    await draw();
  })();
  const undo = () => travel(() => past, () => future);
  const redo = () => travel(() => future, () => past);

  // ---- canvas: the page as the site shows it, drawn by the server ----

  const frame = el("iframe", { src: "/x/pages/canvas", title: "Page. Click any text to change it." });
  let doc, main, nav, drawing = false, wanted = null;

  async function draw(focus) {
    if (focus) wanted = focus;
    if (drawing) return;
    drawing = true;
    try {
      let html, seen;
      do {
        seen = version;
        const res = await fetch("/x/pages/render", { method: "POST", headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }, body: JSON.stringify({ title: page.title, blocks: page.blocks }) });
        const got = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(got.message ?? got.error?.message ?? `The page can’t be drawn: the server answered ${res.status}.`);
        html = got.html;
      } while (seen !== version);
      main.innerHTML = html; // our own renderer, which escapes everything typed
      if (nav) main.prepend(nav);
      mark();
      if (wanted) caret(wanted);
      wanted = null;
    } finally { drawing = false; }
  }
  const node = (id) => main.querySelector(`[data-id="${id}"]`);
  function mark() {
    main.querySelectorAll(".selected").forEach((x) => x.classList.remove("selected"));
    if (selected) node(selected)?.classList.add("selected");
  }
  function caret(id, atEnd = false) {
    const at = node(id);
    if (!at) return;
    const box = at.matches("[data-field]") ? at : at.querySelector("[data-field]");
    frame.contentWindow.focus();
    (box ?? at).focus();
    if (box) {
      const r = doc.createRange();
      r.selectNodeContents(box);
      r.collapse(!atEnd);
      doc.getSelection().removeAllRanges();
      doc.getSelection().addRange(r);
    }
    at.scrollIntoView({ block: "nearest" });
  }
  function select(id) {
    if (id === "title") id = null;
    if (id === selected) return;
    selected = id;
    mark();
    panel();
  }

  // Copies what was typed in `box` into the page.
  function sync(box) {
    const id = box.closest("[data-id]").dataset.id, name = box.dataset.field;
    if (id === "title") {
      page.title = box.textContent;
      if (titleInput) titleInput.value = page.title;
      if (!page.title) box.replaceChildren();
    } else {
      const { block } = find(id);
      if (name === "items") {
        const items = [...box.querySelectorAll("li")].map(runs);
        block.items = items.length ? items : [runs(box)];
      } else {
        block[name] = name === "label" ? box.textContent : runs(box);
        if (!block[name].length) box.replaceChildren(); // shows the hint again
      }
    }
    changed(`${id}/${name}`);
  }

  const isText = (b) => b?.type === "paragraph" || b?.type === "heading";
  const paragraphAfter = (id, text) => {
    const made = withIds([{ type: "paragraph", text }])[0];
    const at = id === "title" ? { blocks: page.blocks, index: -1 } : find(id);
    at.blocks.splice(at.index + 1, 0, made);
    return made;
  };
  // Shows a new paragraph after `box` at once. Waiting for the server would lose what is typed meanwhile.
  function showParagraph(box, made, content) {
    const next = doc.createElement("p");
    if (made.text.length) next.append(content);
    Object.assign(next.dataset, { id: made.id, field: "text", empty: "Write something" });
    next.contentEditable = "true";
    box.after(next);
    changed();
    caret(made.id);
  }

  function onKey(e) {
    if (e.isComposing) return;
    const key = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && (key === "z" || key === "y")) { e.preventDefault(); return key === "y" || e.shiftKey ? redo() : undo(); }
    if (mod && key === "s") { e.preventDefault(); return save(); }
    const box = e.target.closest?.("[data-field]");
    if (!box) return;
    const id = box.closest("[data-id]").dataset.id, block = find(id)?.block, range = doc.getSelection().rangeCount && doc.getSelection().getRangeAt(0);
    if (!range) return;

    if (e.key === "Enter" && !e.shiftKey) {
      if (block?.type === "list") {
        // Enter on an empty last item leaves the list.
        const items = [...box.querySelectorAll("li")], li = items.at(-1);
        if (items.length > 1 && li.contains(range.startContainer) && !runs(li).length) {
          e.preventDefault();
          block.items = items.slice(0, -1).map(runs);
          li.remove();
          showParagraph(box, paragraphAfter(id, []));
        }
        return;
      }
      e.preventDefault();
      if (id === "title") return showParagraph(box, paragraphAfter(id, []));
      if (!isText(block)) return block.type === "button" ? undefined : doc.execCommand("insertLineBreak");
      range.deleteContents();
      const rest = doc.createRange();
      rest.selectNodeContents(box);
      rest.setStart(range.startContainer, range.startOffset);
      const content = rest.extractContents();
      block.text = runs(box);
      const made = paragraphAfter(id, runs(content));
      if (!block.text.length) box.replaceChildren();
      showParagraph(box, made, content);
    } else if (e.key === "Backspace" && range.collapsed && block) {
      const before = doc.createRange();
      before.selectNodeContents(box);
      before.setEnd(range.startContainer, range.startOffset);
      if (before.toString() || before.cloneContents().querySelector("br")) return;
      const { blocks, index } = find(id), prev = blocks[index - 1], empty = !box.textContent;
      if (isText(block) && isText(prev)) {
        e.preventDefault();
        const to = node(prev.id), mark = doc.createRange();
        mark.selectNodeContents(to);
        mark.collapse(false);
        const from = to.lastChild, length = from?.nodeType === 3 ? from.length : 0;
        to.append(...box.childNodes);
        box.remove();
        blocks.splice(index, 1);
        prev.text = runs(to);
        changed();
        caret(prev.id);
        if (from) length ? doc.getSelection().collapse(from, length) : (() => { const r = doc.createRange(); r.setStartAfter(from); doc.getSelection().removeAllRanges(); doc.getSelection().addRange(r); })();
      } else if (empty && (isText(block) || block.type === "list")) {
        e.preventDefault();
        blocks.splice(index, 1);
        box.remove();
        select(null);
        changed();
        if (prev) caret(prev.id, true);
      }
    }
  }

  // Pasted text comes in without its styling. Blank lines start new paragraphs.
  function onPaste(e) {
    e.preventDefault();
    const box = e.target.closest?.("[data-field]") ?? e.target.parentElement?.closest("[data-field]");
    if (!box) return;
    const id = box.closest("[data-id]").dataset.id, block = find(id)?.block;
    const text = e.clipboardData.getData("text/plain").replace(/\r/g, "").trim();
    if (!text) return;
    if (!isText(block)) return doc.execCommand("insertText", false, id === "title" || block?.type === "button" ? text.replace(/\s+/g, " ") : text);
    const [first, ...more] = text.split(/\n\s*\n/);
    doc.execCommand("insertText", false, first);
    if (!more.length) return;
    let at = id;
    for (const part of more) at = paragraphAfter(at, t(part.trim())).id;
    changed();
    draw(at);
  }

  // ---- adding, moving and removing ----

  function insert(blocks) {
    const made = withIds(blocks);
    const all = (parent) => made.every((b) => fits(b.type, parent));
    let at = selected && find(selected);
    if (at?.block.blocks && all(at.block)) at.block.blocks.push(...made);
    else {
      while (at && !all(at.parent)) at = at.parent && find(at.parent.id);
      if (at) {
        const blank = at.block.type === "paragraph" && !at.block.text?.length; // an empty paragraph makes way
        at.blocks.splice(blank ? at.index : at.index + 1, blank ? 1 : 0, ...made);
      } else page.blocks.push(...made);
    }
    changed();
    selected = made[0].id;
    panel();
    return draw(made[0].id);
  }

  function move(step) {
    const at = find(selected);
    const target = at.index + step;
    if (target >= 0 && target < at.blocks.length) {
      at.blocks.splice(at.index, 1);
      at.blocks.splice(target, 0, at.block);
    } else {
      // At the edge it moves out, next to whatever holds it.
      let up = at.parent && find(at.parent.id);
      while (up && !fits(at.block.type, up.parent)) up = up.parent && find(up.parent.id);
      if (!up) return notice(step < 0 ? "It’s already first." : "It’s already last.");
      at.blocks.splice(at.index, 1);
      up.blocks.splice(up.index + (step > 0 ? 1 : 0), 0, at.block);
    }
    changed();
    panel();
    return draw().then(() => node(selected)?.scrollIntoView({ block: "nearest" }));
  }

  // ---- side panels ----

  const adding = el("div", { className: "pe-side adding", role: "region", ariaLabel: "Add blocks" });
  const side = el("div", { className: "pe-side", role: "region", ariaLabel: "Settings" });
  const where = el("p", { className: "muted" });
  function inserter() {
    const own = mine.items.map((x) => el("div", { className: "pe-own" }, button(x.name, () => insert(x.blocks)),
      el("button", { type: "button", className: "quiet", textContent: "×", title: "Delete this pattern", ariaLabel: `Delete the pattern ${x.name}`, onclick: guard(async () => {
        if (!confirm(`Delete the pattern “${x.name}”? Pages that used it stay as they are.`)) return;
        await api("DELETE", `${PATTERNS}/${x.id}`);
        mine.items.splice(mine.items.indexOf(x), 1);
        inserter();
      }) })));
    adding.replaceChildren(where,
      el("h2", { textContent: "Blocks" }), el("div", { className: "pe-add" }, ...Object.entries(BLOCKS).map(([type, [name, start]]) => button(name, () => insert([{ type, ...start }])))),
      el("h2", { textContent: "Patterns" }), el("div", { className: "pe-add" }, ...Object.entries(STARTERS).map(([name, blocks]) => button(name, () => insert(blocks)))),
      ...(own.length ? [el("h2", { textContent: "Your patterns" }), el("div", { className: "pe-add" }, ...own)] : []));
  }

  let titleInput, slugInput, range;
  function panel() {
    const at = selected && find(selected);
    where.textContent = !at ? "Adds to the end of the page." : at.block.blocks ? `Adds inside the ${nameOf(at.block.type).toLowerCase()}.` : `Adds after the ${nameOf(at.block.type).toLowerCase()}.`;
    titleInput = slugInput = null;
    side.replaceChildren(...(at ? blockPanel(at) : pagePanel()).filter(Boolean));
  }

  function pagePanel() {
    const check = (label, key) => { const box = el("input", { type: "checkbox", checked: page[key], onchange: () => { page[key] = box.checked; touched(); } }); return el("label", { className: "check" }, box, label); };
    titleInput = el("input", { value: page.title, oninput: guard(async () => { page.title = titleInput.value; changed("title/text"); await draw(); }) });
    slugInput = el("input", { value: page.slug, maxLength: 80, spellcheck: false, oninput: () => { autoSlug = false; page.slug = slugInput.value; touched(); } });
    const about = el("textarea", { value: page.description, rows: 3, maxLength: 300, oninput: () => { page.description = about.value; touched(); } });
    return [el("h2", { textContent: "Page" }),
      el("label", {}, "Title", titleInput),
      el("label", {}, `Address, after ${location.host}/`, slugInput),
      el("label", {}, "Description for search engines (optional)", about),
      mainMenu ? (() => { const box = el("input", { type: "checkbox", checked: inMenu, onchange: () => { inMenu = box.checked; touched(); } }); return el("label", { className: "check" }, box, `Show in “${mainMenu.name}”`); })() : null,
      check("Use as homepage", "home"),
      el("p", {}, el("a", { href: "#x/pages/menus", textContent: "Edit menus" })),
      saved?.published ? button("Unpublish", () => save(false)) : null,
      saved ? button("Delete page", async () => {
        if (!confirm(`Delete “${saved.title}”? This can’t be undone.`)) return;
        await api("DELETE", `${PAGES}/${saved.id}`);
        localStorage.removeItem(backup());
        notice("Page deleted.");
        location.hash = "x/pages";
      }) : null];
  }

  function blockPanel({ block: b }) {
    const set = guard(async (key, value) => { b[key] = value; changed(`${b.id}/${key}`); await draw(); });
    const choose = (label, key, options, usual) => {
      const box = el("select", { onchange: () => set(key, options[box.selectedIndex][0]) }, ...options.map(([value, text]) => el("option", { textContent: text, selected: value === (b[key] ?? usual) })));
      return el("label", {}, label, box);
    };
    const tick = (label, key) => { const box = el("input", { type: "checkbox", checked: !!b[key], onchange: () => set(key, box.checked) }); return el("label", { className: "check" }, box, label); };
    const url = (label, value, go) => { const box = el("input", { value: value ?? "", placeholder: "/about or https://…", onchange: () => go(box) }); box.setAttribute("list", "pe-places"); return el("label", {}, label, box); };
    const image = (label, key) => {
      const picker = imageInput(label, b[key]);
      const store = guard(async () => { const got = await picker.save(); if (got !== (b[key] ?? "")) await set(key, got); });
      picker.addEventListener("change", store);
      picker.addEventListener("click", (e) => { if (e.target.tagName === "BUTTON") store(); });
      return picker;
    };
    const align = choose("Align", "align", [["left", "Left"], ["center", "Center"]], "left");
    const number = (label) => { const box = el("input", { type: "number", min: 1, max: 12, value: b.count ?? 3, onchange: () => { box.value = Math.min(12, Math.max(1, Math.round(box.value) || 3)); set("count", Number(box.value)); } }); return el("label", {}, label, box); };

    const settings = {
      heading: () => [choose("Size", "level", [[1, "Main heading (one per page)"], [2, "Large"], [3, "Medium"], [4, "Small"]], 2), align],
      paragraph: () => [align, tick("Large text", "large")],
      list: () => [tick("Numbered", "ordered")],
      image: () => {
        const alt = el("input", { value: b.alt ?? "", onchange: () => set("alt", alt.value) });
        return [image("Image", "url"), el("label", {}, "Describe it for people who can’t see it. Leave empty if it’s only decoration.", alt), choose("Width", "width", [["normal", "Same as text"], ["wide", "Wide"], ["full", "Full screen width"]], "normal")];
      },
      button: () => [url("Goes to", b.url, (box) => { box.value = address(box.value); set("url", box.value); }), b.url ? null : el("p", { className: "muted", textContent: "The button shows on the site once it has an address." }), align, tick("Outline only", "outline")],
      section: () => [choose("Background", "tone", [["plain", "None"], ["soft", "Soft"], ["contrast", "Contrast"], ["accent", "Accent color"]], "plain"), image("Background image (optional)", "image")],
      columns: () => {
        const box = el("select", { onchange: guard(async () => {
          const want = box.selectedIndex + 1;
          while (b.blocks.length < want) b.blocks.push(...withIds([column()]));
          // Fewer columns: what was in the extra ones moves into the last that stays.
          for (const extra of b.blocks.splice(want)) b.blocks.at(-1).blocks.push(...extra.blocks);
          changed();
          await draw();
        }) }, ...[1, 2, 3, 4].map((n) => el("option", { textContent: n, selected: n === b.blocks.length })));
        return [el("label", {}, "Number of columns", box)];
      },
      spacer: () => [choose("Height", "size", [["small", "Small"], ["medium", "Medium"], ["large", "Large"]], "medium")],
      posts: () => [number("How many posts")],
      products: () => [number("How many products")],
    };

    // Bold, italic and links work on the text selected in the page, which stays selected meanwhile.
    const format = (command, value) => {
      if (!range || range.collapsed && command !== "unlink") return notice("Select some words in the text first.");
      const box = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest("[data-field]");
      if (!box?.isConnected || box.closest("[data-id]").dataset.id !== b.id || box.dataset.field === "label") return notice("Select some words in this block first.");
      frame.contentWindow.focus();
      const sel = doc.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      doc.execCommand(command, false, value);
      sync(box);
    };
    const tool = (text, go) => Object.assign(button(text, go), { onmousedown: (e) => e.preventDefault() });
    const rich = ["paragraph", "heading", "list", "quote", "details", "image"].includes(b.type);
    const linkTo = url("Link for the selected words", "", (box) => (box.value = address(box.value)));
    const linkBox = linkTo.querySelector("input");

    const TEXT = ["paragraph", "heading", "list", "quote"];
    const turn = el("select", { onchange: guard(async () => {
      const lines = b.type === "list" ? b.items : [b.text];
      const type = TEXT[turn.selectedIndex];
      const one = lines.flatMap((x, i) => (i ? [{ t: "\n" }, ...x] : x));
      const { id } = b;
      for (const k of Object.keys(b)) delete b[k];
      Object.assign(b, BLOCKS[type][1], { id, type }, type === "list" ? { items: lines } : { text: one });
      changed();
      panel();
      await draw();
    }) }, ...TEXT.map((x) => el("option", { textContent: nameOf(x), selected: x === b.type })));

    const path = [];
    for (let at = find(b.id); at; at = at.parent && find(at.parent.id)) path.unshift(at.block);
    const crumb = (text, id) => { const x = button(text, () => select(id)); if (id === b.id) x.setAttribute("aria-current", "true"); return x; };
    const inColumns = b.type === "column";

    return [
      el("div", { className: "pe-path", role: "group", ariaLabel: "Selected block" }, crumb("Page", null), ...path.map((x) => crumb(nameOf(x.type), x.id))),
      TEXT.includes(b.type) ? el("label", {}, "Type", turn) : null,
      ...(settings[b.type]?.() ?? []),
      ...(rich ? [el("h2", { textContent: "Selected words" }), el("div", { className: "pe-tools" }, tool("Bold", () => format("bold")), tool("Italic", () => format("italic"))),
        linkTo, el("div", { className: "pe-tools" }, tool("Add link", () => {
          const to = address(linkBox.value);
          if (!to) return linkBox.focus();
          format("createLink", to);
        }), tool("Remove link", () => format("unlink")))] : []),
      el("h2", { textContent: "This block" }),
      el("div", { className: "pe-tools" }, button(inColumns ? "Move left" : "Move up", () => move(-1)), button(inColumns ? "Move right" : "Move down", () => move(1)),
        button("Duplicate", () => {
          const at = find(b.id);
          if (inColumns && at.blocks.length > 3) return notice("Four columns is the most that fit.");
          const copy = withIds([b])[0];
          at.blocks.splice(at.index + 1, 0, copy);
          selected = copy.id;
          changed();
          panel();
          return draw();
        }),
        button("Delete", () => {
          const at = find(b.id);
          if (inColumns && at.blocks.length === 1) return notice("Delete the columns block instead.");
          at.blocks.splice(at.index, 1);
          selected = null;
          changed();
          panel();
          return draw();
        })),
      inColumns ? null : button("Save as pattern", async () => {
        const name = prompt("Name this pattern")?.trim();
        if (!name) return;
        mine.items.push(await api("POST", PATTERNS, { name, blocks: clean([b]) }));
        inserter();
        notice(`“${name}” is now under Your patterns.`);
      }),
    ];
  }

  // ---- saving ----

  const save = guard(async (publish = saved?.published ?? false) => {
    if (busy) return;
    if (!page.title.trim()) throw new Error("Give the page a title first.");
    if (!/^[a-z0-9][a-z0-9-]*$/.test(page.slug)) { select(null); throw new Error("Give the page an address made of small letters, digits and hyphens."); }
    busy = true;
    try {
      if (page.slug !== saved?.slug && (await fetch("/" + page.slug)).ok) throw new Error(`Something else on your site already uses /${page.slug}. Choose another address.`);
      if (saved) {
        const there = await api("GET", `${PAGES}/${saved.id}`);
        if (there.updated !== base && !confirm("This page was changed somewhere else after you opened it. Save your version over it?")) return;
      }
      const sent = version, data = { ...plain(), published: publish }, was = saved?.published, old = backup();
      saved = saved ? await api("PATCH", `${PAGES}/${saved.id}`, data) : await api("POST", PAGES, data);
      base = saved.updated;
      await saveInMenu();
      localStorage.removeItem(old);
      autoSlug = false;
      if (version === sent) dirty = false; else touched(); // typed while it was saving
      history.replaceState(null, "", `#x/pages/${saved.id}`);
      actions();
      if (!selected) panel();
      banner.remove();
      notice(publish ? (was ? "Page updated." : `Page published at /${saved.slug}.`) : was ? "Page unpublished. It’s a draft now." : "Draft saved.");
    } finally { busy = false; }
  });

  const undoButton = Object.assign(button("Undo", undo), { disabled: true });
  const redoButton = Object.assign(button("Redo", redo), { disabled: true });
  const right = el("div", { className: "row" });
  function actions() {
    showStatus();
    right.replaceChildren(...[
      saved?.published ? el("a", { href: "/" + saved.slug, target: "_blank", textContent: "View page" }) : button("Save draft", () => save(false)),
      button(saved?.published ? "Update" : "Publish", () => save(true), ""),
    ]);
  }
  const phone = button("Phone width", () => phone.setAttribute("aria-pressed", frame.classList.toggle("phone")));
  phone.setAttribute("aria-pressed", "false");
  const banner = el("p", { className: "pe-kept" }, "Your unsaved changes from last time are back.", button("Discard them", async () => {
    if (!confirm("Discard your unsaved changes?")) return;
    localStorage.removeItem(backup());
    page = open(saved);
    base = saved?.updated;
    [now, past, future, dirty, selected, autoSlug] = [snapshot(), [], [], false, null, !page.slug];
    version++;
    undoButton.disabled = redoButton.disabled = true;
    banner.remove();
    showStatus();
    panel();
    await draw();
  }));
  const places = el("datalist", { id: "pe-places" }, ...["/", "/blog", "/shop", ...others.items.map((x) => "/" + x.slug)].map((value) => el("option", { value })));

  const root = el("div", { className: "pe", onkeydown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); } } },
    el("link", { rel: "stylesheet", href: "/x/pages/editor.css" }),
    el("div", { className: "pe-bar" }, el("h1", {}, el("a", { href: "#x/pages", textContent: "Pages" })), status, undoButton, redoButton, phone, right),
    kept ? banner : null, adding, frame, side, places);
  actions();
  inserter();
  panel();
  const loaded = new Promise((ok) => (frame.onload = ok));
  view.replaceChildren(root);
  await loaded;

  doc = frame.contentDocument;
  main = doc.querySelector("main");
  nav = main.querySelector("nav[aria-label=Site]"); // unless the theme has it in a header
  doc.addEventListener("input", (e) => { const box = e.target.closest?.("[data-field]"); if (box) sync(box); });
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("paste", onPaste);
  doc.addEventListener("drop", (e) => e.preventDefault()); // dropped content would bring foreign markup
  doc.addEventListener("focusin", (e) => { const id = e.target.closest?.("[data-id]")?.dataset.id; if (id) select(id); });
  doc.addEventListener("click", (e) => { if (e.target.closest("a")) e.preventDefault(); select(e.target.closest("[data-id]")?.dataset.id ?? null); });
  doc.addEventListener("selectionchange", () => {
    const sel = doc.getSelection();
    const from = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
    if (from?.closest("[data-field]")) range = sel.getRangeAt(0).cloneRange();
  });
  await draw(saved || kept ? null : "title");
}
