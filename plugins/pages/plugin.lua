-- Pages built from blocks, at /ADDRESS, styled by the active theme and edited in the admin under Pages.
-- Menus made there show on the whole site.
-- A page is a record in `site_pages`. Its `blocks` are a list of { type = ..., ... }, and columns,
-- column and section hold more `blocks`. Text is a list of runs: { t = "text", b = bold, i = italic, href = link }.
-- blocks.lua turns them into HTML, menus.lua makes the menus, and public/admin.js is the editor.
-- A theme can replace any file of views/ with its own at themes/NAME/views/pages/.

local MAX_BLOCKS = 100000 -- bytes of JSON

-- The page's title is its main heading, unless a block already is one.
local function content(edit, p)
  local title = ""
  if not has_h1(p.blocks, 0) then
    title = "<h1" .. (edit and ' data-id="title"' .. field(edit, "text", "Page title") or "") .. ">" .. escape(p.title) .. "</h1>"
  end
  return title .. render(edit, p.blocks, 0)
end

site(function(req)
  local where = { published = true }
  if req.path == "/" then where.home = true
  else
    where.slug = req.path:match("^/([%l%d%-]+)/?$")
    if not where.slug then return nil end
  end
  local p = list(db.list("site_pages", { where = where, sort = "-updated", per_page = 1 }))[1]
  if p then return { body = view("layout", { plugin = "page", title = p.title, description = p.description or "", content = content(false, p) }) } end
end)

-- ---- rules for saved pages ----

local function check(e)
  if e.collection ~= "site_pages" then return end
  local r = e.record
  local slug = r.slug
  if slug ~= nil then
    if type(slug) ~= "string" or #slug > 80 or not slug:match("^[%l%d][%l%d%-]*$") then
      error("the address can use only small letters, digits and hyphens", 0)
    end
    local other = db.list("site_pages", { where = { slug = slug }, per_page = 1 })[1]
    if other and not (e.old and e.old.id == other.id) then error("another page already uses the address /" .. slug, 0) end
  end
  if r.blocks ~= nil and (type(r.blocks) ~= "table" or #json.encode(r.blocks) > MAX_BLOCKS) then error("the page is too long; split it into two", 0) end
end

on("before_create", check)
on("before_update", check)

-- There is one homepage, one header menu and one footer menu, so the last one chosen takes over.
local ONE = { site_pages = { "home" }, site_menus = { "header", "footer" } }
local function only_one(e)
  for _, field in ipairs(ONE[e.collection] or {}) do
    for _, r in ipairs(e.record[field] and db.list(e.collection, { where = { [field] = true } }) or {}) do
      if r.id ~= e.record.id then db.update(e.collection, r.id, { [field] = false }) end
    end
  end
end
on("after_create", only_one)
on("after_update", only_one)

-- ---- the editor ----

route("POST", "/pages/render", function(req)
  if not req.auth or req.auth.role ~= "admin" then return { status = 403, json = { message = "Sign in again to go on editing." } } end
  local ok, p = pcall(json.decode, req.body)
  if not ok or type(p) ~= "table" then return { status = 400, json = { message = "This page can't be read." } } end
  return { json = { html = content(true, p) } }
end)

route("GET", "/pages/canvas", function()
  return { body = view("layout", { plugin = "page", title = "Page", editing = true }) }
end)
