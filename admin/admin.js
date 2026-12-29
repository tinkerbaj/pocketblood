const $ = (id) => document.getElementById(id);
const view = $("view");
let token = sessionStorage.getItem("token");
let stream; // the open realtime request, if any

// Builds an element. Text is always set as text, so record contents can't become markup.
function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k != null));
  return node;
}
const button = (text, onclick, className = "quiet") => el("button", { type: "button", textContent: text, onclick: guard(onclick), className });

let hide;
function notice(text) {
  $("notice").textContent = text;
  clearTimeout(hide);
  hide = setTimeout(() => ($("notice").textContent = ""), 6000);
}
const guard = (fn) => async (...a) => {
  try { await fn(...a); } catch (e) { notice(e.message); }
};

async function api(method, path, body, asBlob) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch("/api" + path, { method, headers, body: typeof body === "string" || body == null || body instanceof Blob ? body : JSON.stringify(body) });
  if (res.ok && asBlob) return res.blob();
  const text = await res.text();
  if (res.status === 401 && token) signedOut();
  if (!res.ok) {
    let message = `The server answered ${res.status}.`;
    try { const e = JSON.parse(text); message = e.error?.message ?? e.message ?? message; } catch {}
    throw new Error(message);
  }
  return res.headers.get("content-type")?.startsWith("application/json") ? JSON.parse(text) : text;
}
const at = (...parts) => "/" + parts.map(encodeURIComponent).join("/");

function signedOut() {
  token = null;
  ready = null;
  sessionStorage.removeItem("token");
  stream?.abort();
  $("app").hidden = true;
  $("login").hidden = false;
}

// ---- collections ----

const RULES = ["admin", "owner", "auth", "public"];
const KINDS = ["text", "number", "bool", "json"];
const pick = (label, options, value) => el("label", {}, label, el("select", {}, ...options.map((o) => el("option", { textContent: o, selected: o === value }))));

async function collections() {
  const all = await api("GET", "/collections");
  const name = el("input", { required: true, pattern: "[A-Za-z][A-Za-z0-9_\\-]*" });
  const form = el("form", { className: "row", onsubmit: guard(async (e) => {
    e.preventDefault();
    await api("POST", "/collections", { name: name.value, fields: [{ name: "title", kind: "text", required: true }] });
    location.hash = "collections/" + name.value;
  }) }, el("label", {}, "New collection", name), el("button", { textContent: "Create collection" }));
  view.replaceChildren(el("h1", { textContent: "Collections" }),
    all.length ? el("ul", { className: "list" }, ...all.map((c) => el("li", {},
      el("a", { href: "#collections/" + c.name, textContent: c.name }),
      el("span", { className: "muted", textContent: `${c.fields.length} fields, list: ${c.rules.list}` }))))
      : el("p", { className: "muted", textContent: "No collections yet. Create one to start storing records." }),
    form);
}

async function oneCollection(name) {
  const c = (await api("GET", "/collections")).find((x) => x.name === name);
  if (!c) throw new Error(`There is no collection “${name}”.`);
  const records = el("div");
  let page = 1;
  const load = async () => {
    const got = await api("GET", at("collections", name, "records") + `?page=${page}`);
    const cols = ["id", ...c.fields.map((f) => f.name)];
    const show = (v) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));
    records.replaceChildren(
      el("div", { className: "scroll" }, el("table", {},
        el("thead", {}, el("tr", {}, ...cols.map((k) => el("th", { textContent: k, scope: "col" })), el("th", { textContent: "Actions", scope: "col" }))),
        el("tbody", {}, ...got.items.map((r) => el("tr", {}, ...cols.map((k) => el("td", { textContent: show(r[k]) })),
          el("td", {}, button("Edit", () => edit(r)), " ", button("Delete", async () => {
            await api("DELETE", at("collections", name, "records", r.id));
            notice("Record deleted.");
          }))))))),
      el("div", { className: "row" }, el("span", { className: "muted", textContent: `${got.total} records` }),
        page > 1 ? button("Previous", () => (page--, load())) : null,
        page * 30 < got.total ? button("Next", () => (page++, load())) : null));
  };

  const text = el("textarea", { rows: 8, spellcheck: false });
  const save = el("button", { textContent: "Add record" });
  let editing = null;
  const blank = () => {
    editing = null;
    save.textContent = "Add record";
    text.value = JSON.stringify(Object.fromEntries(c.fields.map((f) => [f.name, { text: "", number: 0, bool: false, json: null }[f.kind]])), null, 2);
  };
  const edit = (r) => {
    editing = r.id;
    save.textContent = "Save record";
    text.value = JSON.stringify(Object.fromEntries(c.fields.map((f) => [f.name, r[f.name]])), null, 2);
    text.focus();
  };
  blank();
  const recordForm = el("form", { onsubmit: guard(async (e) => {
    e.preventDefault();
    const path = at("collections", name, "records");
    await (editing ? api("PATCH", path + at(editing), text.value) : api("POST", path, text.value));
    notice(editing ? "Record saved." : "Record added.");
    blank();
  }) }, el("label", {}, "Record as JSON", text), el("div", { className: "row" }, save, button("Clear", blank)));

  const fields = el("div");
  const addField = (f = { name: "", kind: "text", required: false }) => {
    const row = el("div", { className: "row" }, el("label", {}, "Field", el("input", { value: f.name, required: true })), pick("Kind", KINDS, f.kind),
      el("label", { className: "check" }, el("input", { type: "checkbox", checked: f.required }), "Required"));
    row.append(button("Remove", () => row.remove()));
    fields.append(row);
  };
  c.fields.forEach(addField);
  const rules = el("div", { className: "row" }, ...["list", "view", "create", "update", "delete"].map((r) => pick(r, RULES, c.rules[r])));
  const schema = el("form", { onsubmit: guard(async (e) => {
    e.preventDefault();
    const [list, vw, create, update, del] = [...rules.querySelectorAll("select")].map((s) => s.value);
    await api("PUT", at("collections", name), {
      name,
      fields: [...fields.children].map((row) => ({ name: row.querySelector("input").value, kind: row.querySelector("select").value, required: row.querySelector("[type=checkbox]").checked })),
      rules: { list, view: vw, create, update, delete: del },
    });
    notice("Collection saved.");
    route();
  }) }, fields, button("Add field", () => addField()), el("h2", { textContent: "Who can do what" }), rules,
    el("div", { className: "row" }, el("button", { textContent: "Save collection" })));

  const confirmName = el("input", { autocomplete: "off" });
  const remove = el("form", { className: "row", onsubmit: guard(async (e) => {
    e.preventDefault();
    if (confirmName.value !== name) throw new Error("Type the collection's name to delete it.");
    await api("DELETE", at("collections", name));
    location.hash = "collections";
  }) }, el("label", {}, `Type “${name}” to delete it and all its records`, confirmName), el("button", { textContent: "Delete collection" }));

  view.replaceChildren(el("h1", { textContent: name }), records, recordForm, el("h2", { textContent: "Fields" }), schema, el("h2", { textContent: "Delete" }), remove);
  await load();
  listen(name, guard(load));
}

// EventSource can't send the token, so the stream is read with fetch. A hidden tab lets go of it,
// because a browser allows only six connections to a site, and catches up when it's shown again.
async function listen(topic, onRecord) {
  const mine = (stream = new AbortController());
  for (let first = true; !mine.signal.aborted; first = false) {
    if (document.hidden) await new Promise((ok) => document.addEventListener("visibilitychange", ok, { once: true }));
    if (mine.signal.aborted) return;
    const turn = new AbortController();
    const hide = () => document.hidden && turn.abort();
    document.addEventListener("visibilitychange", hide);
    try {
      const res = await fetch(`/api/realtime?topics=${encodeURIComponent(topic)}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.any([mine.signal, turn.signal]) });
      if (!res.ok) return;
      if (!first) onRecord();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let r = await reader.read(); !r.done; r = await reader.read()) if (r.value.includes("event: record")) onRecord();
    } catch {} finally { document.removeEventListener("visibilitychange", hide); }
    if (!mine.signal.aborted && !document.hidden) await new Promise((ok) => setTimeout(ok, 2000));
  }
}

// ---- themes and plugins ----

function editor(label, value, save) {
  const area = el("textarea", { rows: 20, spellcheck: false, value });
  return el("form", { onsubmit: guard(async (e) => { e.preventDefault(); await save(area.value); }) },
    el("label", {}, label, area), el("div", { className: "row" }, el("button", { textContent: "Save" })));
}

const show = (...kids) => view.replaceChildren(...kids.filter((k) => k != null));
const fileAt = (kind, name, file) => at(kind, name, ...file.split("/"));
const EDITABLE = /\.(html|css|js|json|svg|txt|lua)$/;
const NAME = "[A-Za-z][A-Za-z0-9_\\-]*";
const viewIn = (plugin, file) => file.replace(/^views\//, `views/${plugin}/`); // where a theme keeps its own version

// One group of files on a theme's or a plugin's page. `more` adds something after a file's name.
const group = (base, title, about, files, more) => files.length ? [el("h2", { textContent: title }), el("p", { className: "muted", textContent: about }),
  el("ul", { className: "list" }, ...files.map((f) => el("li", {},
    EDITABLE.test(f) ? el("a", { href: `#${base}/${f}`, textContent: f }) : el("span", { textContent: f }), more?.(f))))] : [];

function newFile(kind, name, files, placeholder) {
  const input = el("input", { required: true, placeholder });
  return el("form", { className: "row", onsubmit: guard(async (e) => {
    e.preventDefault();
    if (!EDITABLE.test(input.value)) throw new Error("The name must end in .html, .css, .js, .json, .svg, .txt or .lua.");
    if (files.includes(input.value)) throw new Error("That file already exists.");
    await api("PUT", fileAt(kind, name, input.value), "");
    location.hash = `${kind}/${name}/${input.value}`;
  }) }, el("label", {}, "New file", input), el("button", { textContent: "Create file" }));
}

async function themes(name, ...rest) {
  if (name && rest.length) {
    const file = rest.join("/");
    const path = fileAt("themes", name, file);
    const text = await api("GET", path);
    const [, plugin, own] = file.match(/^views\/([^/]+)\/(.+)$/) ?? [];
    return show(el("h1", { textContent: `${name}/${file}` }), el("p", {}, el("a", { href: "#themes/" + name, textContent: `All files of ${name}` })),
      plugin ? el("p", { className: "muted" }, "Used in place of a view with this name from the plugin ", el("a", { href: `#plugins/${plugin}`, textContent: plugin }), ".") : null,
      editor("File contents", text, async (v) => { await api("PUT", path, v); notice("Saved. Open pages update within a second."); }),
      el("p", {}, button("Delete file", async () => {
        if (!confirm(`Delete ${name}/${file}? This can’t be undone.` + (plugin ? ` If the plugin has its own ${own}, the site uses that again.` : ""))) return;
        await api("DELETE", path);
        location.hash = plugin ? "plugins/" + plugin : "themes/" + name;
      })));
  }
  const all = await api("GET", "/themes");
  if (name) {
    const theme = all.find((t) => t.name === name);
    if (!theme) throw new Error(`There is no theme “${name}”.`);
    const base = "themes/" + name;
    const { files } = theme;
    const shared = files.filter((f) => /^views\/[^/]+$/.test(f));
    const groups = [...new Set(files.map((f) => f.match(/^views\/([^/]+)\//)?.[1]).filter(Boolean))];
    return show(el("h1", { textContent: name }), el("p", {}, el("a", { href: "#themes", textContent: "All themes" })),
      ...group(base, "Public files", "Styles, scripts, fonts, images and pages, served at /. theme.css has the colors and fonts.", files.filter((f) => f.startsWith("public/"))),
      ...group(base, "Views for the whole site", "Used by every plugin. layout.html is the frame around each page.", shared),
      ...groups.flatMap((p) => group(base, `Views for ${p}`, `Used in place of the plugin ${p}’s own.`, files.filter((f) => f.startsWith(`views/${p}/`)))),
      newFile("themes", name, files, "views/layout.html"));
  }
  const input = el("input", { required: true, pattern: NAME });
  show(el("h1", { textContent: "Themes" }),
    el("ul", { className: "list" }, ...all.map((t) => el("li", {}, el("a", { href: "#themes/" + t.name, textContent: t.name }),
      t.active ? el("span", { className: "muted", textContent: "In use" })
        : button("Use theme", async () => { await api("PATCH", "/settings", { theme: t.name }); notice(`Now using ${t.name}.`); route(); })))),
    el("form", { className: "row", onsubmit: guard(async (e) => {
      e.preventDefault();
      // A new theme starts as a copy of the one in use, with its fonts and images.
      if (all.some((t) => t.name === input.value)) throw new Error("That theme already exists.");
      const from = all.find((t) => t.active);
      for (const f of from.files) await api("PUT", fileAt("themes", input.value, f), await api("GET", fileAt("themes", from.name, f), null, true));
      notice(`${input.value} is a copy of ${from.name}.`);
      route();
    }) }, el("label", {}, "New theme", input), el("button", { textContent: "Copy current theme" })));
}

const NEW_PLUGIN = `route("GET", "/NAME", function(req)\n  return view("page", { name = req.query.name or "world" })\nend)\n`;
const NEW_VIEW = `<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Hello</title>\n<link rel="stylesheet" href="/theme.css">\n<link rel="stylesheet" href="/style.css">\n<main>\n<h1>Hello, {{name}}</h1>\n</main>\n</html>\n`;

// `plugin.lua` goes last: without it a folder isn't a plugin, so a half-sent one never runs.
async function putPlugin(name, files) {
  const last = (f) => f[0] === "plugin.lua";
  for (const [file, body] of [...files.filter((f) => !last(f)), ...files.filter(last)]) await api("PUT", fileAt("plugins", name, file), body);
}

async function onePlugin(name) {
  const [all, themes] = await Promise.all([api("GET", "/plugins"), api("GET", "/themes")]);
  const plugin = all.find((p) => p.name === name);
  if (!plugin) throw new Error(`There is no plugin “${name}”.`);
  const theme = themes.find((t) => t.active);
  const views = plugin.files.filter((f) => /^views\/.+\.html$/.test(f));
  const part = (...args) => group("plugins/" + name, ...args);
  show(el("h1", { textContent: name }), el("p", {}, el("a", { href: "#plugins", textContent: "All plugins" })),
    plugin.error ? el("p", { textContent: "Doesn’t compile: " + plugin.error }) : null,
    ...part("Views", `The HTML of its pages. Your theme can have its own version of each, which stays when the plugin changes.`, views, (f) => {
      const mine = viewIn(name, f);
      const theirs = [mine, f].find((v) => theme.files.includes(v)); // its version for this plugin, or one for the whole site
      const go = `themes/${theme.name}/${theirs ?? mine}`;
      if (theirs) return el("a", { href: "#" + go, textContent: `${theme.name} has its own version` });
      return button(`Change it in ${theme.name}`, async () => {
        await api("PUT", fileAt("themes", theme.name, mine), await api("GET", fileAt("plugins", name, f)));
        location.hash = go;
      });
    }),
    ...part("Public files", `Styles, scripts and images, served at /x/${name}/.`, plugin.files.filter((f) => f.startsWith("public/"))),
    ...part("Code", "plugin.lua runs last, after the other .lua files.", plugin.files.filter((f) => !f.startsWith("public/") && !views.includes(f))),
    newFile("plugins", name, plugin.files, "views/page.html"));
}

async function plugins(name, ...rest) {
  if (rest.length) {
    const file = rest.join("/");
    const path = fileAt("plugins", name, file);
    const text = await api("GET", path);
    return show(el("h1", { textContent: `${name}/${file}` }), el("p", {}, el("a", { href: "#plugins/" + name, textContent: `All files of ${name}` })),
      editor("File contents", text, async (v) => { await api("PUT", path, v); await (ready = loadPluginPages()); notice("Saved. The next request uses it."); }),
      file === "plugin.lua" ? null : el("p", {}, button("Delete file", async () => {
        if (!confirm(`Delete ${name}/${file}? This can’t be undone.`)) return;
        await api("DELETE", path);
        location.hash = "plugins/" + name;
      })));
  }
  if (name) return onePlugin(name);
  // Turning a plugin on or off, or adding one, comes back here, so the menu stays right.
  await (ready = loadPluginPages());
  const [all, log] = await Promise.all([api("GET", "/plugins"), api("GET", "/plugin-log")]);
  const input = el("input", { required: true, pattern: NAME });
  const upload = el("input", { type: "file", webkitdirectory: true, onchange: guard(async () => {
    const files = [...upload.files].map((f) => { const [, ...path] = f.webkitRelativePath.split("/"); return [path.join("/"), f]; })
      .filter(([path]) => !/(^|\/)\./.test(path)); // leaves out .git, .DS_Store and the like
    const id = upload.files[0]?.webkitRelativePath.split("/")[0];
    upload.value = "";
    if (!id) return;
    if (all.some((p) => p.name === id)) throw new Error(`“${id}” is already installed. Delete it first to replace it.`);
    if (!files.some(([path]) => path === "plugin.lua")) throw new Error(`“${id}” has no plugin.lua, so it isn’t a plugin folder.`);
    await putPlugin(id, files);
    notice(`“${id}” is installed.`);
    route();
  }) });
  show(el("h1", { textContent: "Plugins" }),
    el("p", { className: "muted", textContent: "A plugin can read and change every record, so install only code you trust." }),
    el("ul", { className: "list" }, ...all.map((p) => el("li", {}, el("a", { href: "#plugins/" + p.name, textContent: p.name }),
      p.error ? el("span", { textContent: "Doesn’t compile: " + p.error }) : null,
      button(p.enabled ? "Turn off" : "Turn on", async () => { await api("PATCH", at("plugins", p.name), { enabled: !p.enabled }); route(); }),
      button("Delete", async () => {
        if (p.enabled) throw new Error("Turn the plugin off before you delete it.");
        if (!confirm(`Delete the plugin “${p.name}” and its ${p.files.length} files? This can’t be undone. Its records stay.`)) return;
        await api("DELETE", at("plugins", p.name));
        route();
      })))),
    el("div", { className: "row" },
      el("form", { className: "row", onsubmit: guard(async (e) => {
        e.preventDefault();
        if (all.some((p) => p.name === input.value)) throw new Error("That plugin already exists.");
        await putPlugin(input.value, [["plugin.lua", NEW_PLUGIN.replace("NAME", input.value)], ["views/page.html", NEW_VIEW]]);
        location.hash = "plugins/" + input.value;
      }) }, el("label", {}, "New plugin", input), el("button", { textContent: "Create plugin" })),
      el("label", {}, "Or install a plugin folder", upload)),
    el("h2", { textContent: "Log" }),
    el("pre", { textContent: log.map((l) => `${l.at}  ${l.plugin}  ${l.line}`).join("\n") || "Nothing logged yet." }));
}

// ---- accounts ----

async function accounts() {
  const [all, settings] = await Promise.all([api("GET", "/accounts"), api("GET", "/settings")]);
  const box = el("input", { type: "checkbox", checked: settings.allow_signup, onchange: guard(async () => {
    await api("PATCH", "/settings", { allow_signup: box.checked });
    notice(box.checked ? "Anyone can now sign up." : "Sign-up is closed.");
  }) });
  view.replaceChildren(el("h1", { textContent: "Accounts" }), el("label", { className: "check" }, box, "Let anyone sign up"),
    el("ul", { className: "list" }, ...all.map((a) => el("li", {}, el("span", { textContent: a.email }), el("span", { className: "muted", textContent: a.role }),
      a.role === "admin" ? null : button("Delete", async () => { await api("DELETE", at("accounts", a.id)); route(); })))));
}

// ---- images ----

// Makes an image at most 1600 px and 1 MB, which is what the server takes. Drawing it again also
// drops hidden data such as where a photo was taken.
async function shrink(file) {
  const picture = await createImageBitmap(file).catch(() => { throw new Error("This browser can’t open that file as an image."); });
  for (let size = 1600; ; size *= 0.75) {
    const scale = Math.min(1, size / Math.max(picture.width, picture.height));
    const canvas = el("canvas", { width: Math.max(1, picture.width * scale), height: Math.max(1, picture.height * scale) });
    const draw = canvas.getContext("2d");
    const encode = (type) => new Promise((ok) => canvas.toBlob(ok, type, 0.85));
    draw.drawImage(picture, 0, 0, canvas.width, canvas.height);
    let blob = await encode("image/webp");
    if (blob?.type !== "image/webp") { // Safari can't write WebP, and JPEG has no transparency
      draw.globalCompositeOperation = "destination-over";
      draw.fillStyle = "#fff";
      draw.fillRect(0, 0, canvas.width, canvas.height);
      blob = await encode("image/jpeg");
    }
    if (blob.size <= 1_000_000) return blob;
  }
}

// A file picker with a preview. `save()` uploads a newly chosen image and answers with its address,
// so nothing is uploaded until the form is saved.
function imageInput(label, url) {
  let chosen = null; // the shrunken image, or a promise of it
  const preview = el("img", { className: "preview", alt: "" });
  const show = (src) => { preview.hidden = remove.hidden = !src; if (src) preview.src = src; };
  const input = el("input", { type: "file", accept: "image/*", onchange: guard(async () => {
    if (!input.files[0]) return;
    const mine = (chosen = shrink(input.files[0]));
    try {
      const blob = await mine;
      if (chosen === mine) show(URL.createObjectURL(blob));
    } catch (e) { if (chosen === mine) { chosen = null; input.value = ""; } throw e; }
  }) });
  const remove = button("Remove image", () => { chosen = null; url = ""; input.value = ""; show(""); });
  const node = el("div", { className: "stack" }, el("label", {}, label, input), preview, el("div", {}, remove));
  node.save = async () => {
    if (chosen) { url = (await api("POST", "/files", await chosen)).url; chosen = null; }
    return url ?? "";
  };
  show(url);
  return node;
}

// ---- settings ----

const PORTS = { starttls: 587, tls: 465, none: 25 };

async function settings() {
  const [s, mails] = await Promise.all([api("GET", "/settings"), api("GET", "/mail")]);
  const input = (key, props = {}) => el("input", { value: s[key] ?? "", ...props });
  const values = (inputs) => Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value]));
  const field = (text, node, hint) => el("label", {}, text, node, hint && el("span", { className: "muted", textContent: hint }));

  const site = { site_name: input("site_name", { maxLength: 100 }), site_description: input("site_description", { maxLength: 300 }),
    site_url: input("site_url", { type: "url", placeholder: "https://example.com" }), site_email: input("site_email", { type: "email" }) };
  const logo = imageInput("Logo", s.logo), icon = imageInput("Icon, shown in the browser tab (square)", s.icon);
  const siteForm = el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    await api("PATCH", "/settings", { ...values(site), logo: await logo.save(), icon: await icon.save() });
    notice("Site settings saved.");
  }) }, field("Site name", site.site_name, "Shown on every page, in place of the shop’s name."), field("Description", site.site_description, "For search engines."), logo, icon,
    field("Site address", site.site_url, "Used for links in emails. Leave it empty until the site is online."),
    field("Contact email", site.site_email, "Gets an email for each new order, and the replies to emails you send."), el("div", {}, el("button", { textContent: "Save site settings" })));

  const host = input("smtp_host", { placeholder: "smtp.example.com", spellcheck: false });
  const port = input("smtp_port", { type: "number", min: 1, max: 65535, required: true });
  const security = el("select", { onchange: () => { port.value = PORTS[security.value]; } }, ...Object.entries({ starttls: "STARTTLS (usual, port 587)", tls: "TLS from the start (port 465)", none: "None (only a server on this computer)" })
    .map(([value, text]) => el("option", { value, textContent: text, selected: value === s.smtp_security })));
  const user = input("smtp_user", { autocomplete: "off", spellcheck: false }), from = input("smtp_from", { type: "email" });
  const password = el("input", { type: "password", autocomplete: "new-password", placeholder: s.smtp_password_set ? "Saved. Leave empty to keep it." : "" });
  const mailForm = el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    await api("PATCH", "/settings", { smtp_host: host.value, smtp_port: Number(port.value), smtp_security: security.value, smtp_user: user.value, smtp_from: from.value,
      ...(password.value && { smtp_password: password.value }) });
    notice(host.value ? "Email settings saved. Send a test to check them." : "Email is off.");
    route();
  }) }, field("Mail server (SMTP)", host, "Your email provider’s help pages list it. Leave it empty to turn email off."), field("Security", security), field("Port", port),
    field("User name", user, "Usually your full email address."), field("Password", password, "Gmail and some others need an app password. If you change the mail server, enter it again."),
    field("Emails come from", from, "Most providers only accept your own address."), el("div", {}, el("button", { textContent: "Save email settings" })));

  const to = el("input", { type: "email", required: true, value: s.site_email ?? "" });
  const STATES = { waiting: "Waiting", sending: "Sending", sent: "Sent", failed: "Not sent" };
  const list = el("div");
  const show = (all) => list.replaceChildren(all.length ? el("ul", { className: "list" }, ...all.map((m) => el("li", {}, el("span", { textContent: `${m.subject}, to ${m.recipient}` }),
    el("span", { className: "muted", textContent: new Date(m.at).toLocaleString() }), el("span", { textContent: STATES[m.status] + (m.error ? `: ${m.error}` : "") + (m.status === "waiting" && m.error ? ". It will be tried again." : "") }))))
    : el("p", { className: "muted", textContent: "No emails yet." }));
  show(mails);
  const testForm = el("form", { className: "row", onsubmit: guard(async (e) => {
    e.preventDefault();
    let all = await api("POST", "/mail", { to: to.value });
    const { id } = all[0];
    notice("Sending…");
    for (let n = 0; n < 70; n++) {
      show(all);
      const m = all.find((x) => x.id === id);
      if (!list.isConnected || !m) return;
      if (m.status === "sent") return notice("The mail server accepted it. Look in the inbox, and in spam.");
      if (m.status === "failed") throw new Error(`Not sent: ${m.error}`);
      await new Promise((ok) => setTimeout(ok, 1000));
      all = await api("GET", "/mail");
    }
  }) }, el("label", {}, "Send a test to", to), el("button", { textContent: "Send test email", className: "quiet" }));

  view.replaceChildren(el("h1", { textContent: "Settings" }), el("h2", { textContent: "Site" }), siteForm,
    el("h2", { textContent: "Email" }), el("p", { textContent: "Once this is set up, customers get an email for each order they place." }), mailForm, testForm,
    el("h2", { textContent: "Latest emails" }), list);
}

// ---- pages that plugins add ----

// A plugin with a public/admin.js adds a page. The module exports `title`, and a default
// function that gets these helpers and the rest of the address: #x/NAME/a/b calls it with "a", "b".
const helpers = { view, el, button, guard, notice, api, at, imageInput };
let added = {};
let ready;

async function loadPluginPages() {
  const found = {};
  await Promise.all((await api("GET", "/plugins")).filter((p) => p.enabled).map(async ({ name }) => {
    const url = `/x/${name}/admin.js?v=${Date.now()}`; // a new address, so an edited plugin isn't cached
    try {
      if ((await fetch(url)).ok) found[name] = await import(url);
    } catch (e) { notice(`The admin page of “${name}” doesn’t load: ${e.message}`); }
  }));
  added = found;
  document.querySelectorAll("nav a[data-plugin]").forEach((a) => a.remove());
  for (const name of Object.keys(added).sort()) {
    const a = el("a", { href: `#x/${name}`, textContent: added[name].title ?? name });
    a.dataset.plugin = name;
    document.querySelector("nav").append(a);
  }
}

async function pluginPage(name, ...rest) {
  if (!Object.hasOwn(added, name)) throw new Error(`The plugin “${name}” has no admin page, or is turned off.`);
  await added[name].default(helpers, ...rest);
}

// ---- start ----

const pages = { x: pluginPage, collections: (n) => (n ? oneCollection(n) : collections()), themes, plugins, accounts, settings };
const route = guard(async () => {
  if (!token) return signedOut();
  stream?.abort();
  $("login").hidden = true;
  $("app").hidden = false;
  const [page, ...rest] = (location.hash.slice(1) || "collections").split("/").map(decodeURIComponent);
  await (ready ??= loadPluginPages());
  const here = page === "x" ? `#x/${rest[0]}` : "#" + page;
  for (const a of document.querySelectorAll("nav a")) a.hash === here ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  await (pages[page] ?? pages.collections)(...rest);
});
addEventListener("hashchange", async () => { await route(); view.focus(); });
$("logout").onclick = guard(async () => { await api("POST", "/auth/logout"); signedOut(); });
$("login").onsubmit = guard(async (e) => {
  e.preventDefault();
  const form = new FormData(e.target);
  const got = await api("POST", "/auth/login", Object.fromEntries(form));
  token = got.token;
  const me = await api("GET", "/auth/me");
  if (me.role !== "admin") { signedOut(); throw new Error("Only admins can use this page."); }
  sessionStorage.setItem("token", token);
  e.target.reset();
  route();
});
route();
