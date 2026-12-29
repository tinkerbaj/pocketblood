-- The menus made in the admin, and the hook that puts them into every page of the site.
-- ---- menus ----
-- A record in `site_menus` has `items` in order: { label, url } or { page = id, label }. An item with
-- `sub` set belongs under the last one without it.

local MAX_ITEMS = 100

-- The menu shown in `place` ("header" or "footer") as { label, url, subs }, or nil if there is none.
-- Pages bring their current title and address, and stay out while they're drafts.
local function menu(place)
  local m = list(db.list("site_menus", { where = { [place] = true }, sort = "-updated", per_page = 1 }))[1]
  if not m then return nil end
  local out, top = {}, nil
  for _, it in ipairs(list(m.items)) do
    local item
    if type(it) == "table" then
      local label = type(it.label) == "string" and it.label or ""
      if it.page == nil then item = { label = label, url = link(it.url) }
      else
        local p = type(it.page) == "string" and db.get("site_pages", it.page, { "title", "slug", "published", "home" })
        if p and p.published then item = { label = label ~= "" and label or p.title, url = p.home and "/" or "/" .. p.slug } end
      end
      if item and item.label == "" then item = nil end
    end
    if item and it.sub == true and top then top.subs[#top.subs + 1] = item
    elseif item then
      item.subs = {}
      out[#out + 1] = item
    end
    -- What was under a hidden page moves up a level instead of joining the item before it.
    if type(it) ~= "table" or it.sub ~= true then top = item end
  end
  return out
end

local STYLE = '<link rel="stylesheet" href="/x/pages/menu.css">'

local function mark(m, path)
  m.url = m.url or false
  m.current = m.url == path
  return m
end

local function header(path)
  local items = menu("header")
  if not items then return nil end
  local out = {}
  for i, m in ipairs(items) do
    for _, x in ipairs(m.subs) do mark(x, path) end
    m.id, m.group = i, #m.subs > 0
    if mark(m, path).url or m.group then out[#out + 1] = m end
  end
  return view("menu", { items = out })
end

local function footer(path)
  local out = {}
  for _, m in ipairs(menu("footer") or {}) do
    if m.url then out[#out + 1] = mark(m, path) end
    for _, x in ipairs(m.subs) do if x.url then out[#out + 1] = mark(x, path) end end
  end
  return #out > 0 and view("footer", { links = out }) or ""
end

-- Puts the menus into every page of the site: the theme's homepage, the blog, the shop and these pages.
-- Without a header menu each page keeps its own links. Links marked data-keep, like the cart, always stay.
on("page", function(e)
  local html, path = e.record.html, (e.path:gsub("^/x/", "/"))
  local top, bottom = header(path), footer(path)
  if top then
    local from, open = html:find('<nav [^>]*aria%-label="?Site"?[^>]*>')
    local close = open and html:find("</nav>", open + 1, true)
    if close then
      for kept in html:sub(open + 1, close - 1):gmatch("<a [^>]*data%-keep.-</a>") do top = top .. " " .. kept end
      html = html:sub(1, from - 1) .. STYLE .. html:sub(from, open) .. top .. html:sub(close)
    else
      local _, main = html:find("<main[^>]*>")
      if main then html = html:sub(1, main) .. STYLE .. '<nav aria-label="Site">' .. top .. "</nav>" .. html:sub(main + 1) end
    end
  end
  -- A theme can say where the footer menu goes with <nav aria-label="Footer"></nav>.
  local place = html:find('<nav aria-label="Footer"></nav>', 1, true)
  if place then
    e.record.html = html:sub(1, place - 1) .. bottom .. html:sub(place + 31)
    return
  end
  local last = bottom ~= "" and html:find("</main>", 1, true)
  if last then html = html:sub(1, last - 1) .. (top and "" or STYLE) .. bottom .. html:sub(last) end
  e.record.html = html
end)

local function check_menu(e)
  if e.collection ~= "site_menus" or e.record.items == nil then return end
  if type(e.record.items) ~= "table" or #e.record.items > MAX_ITEMS or #json.encode(e.record.items) > 50000 then
    error("a menu can hold up to " .. MAX_ITEMS .. " links", 0)
  end
end

on("before_create", check_menu)
on("before_update", check_menu)
