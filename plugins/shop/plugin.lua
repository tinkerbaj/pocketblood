-- A small shop at /shop, with products at /shop/ADDRESS, styled by the active theme and managed in the admin under Shop (public/admin.js).
-- A theme can replace any file of views/ with its own at themes/NAME/views/shop/. Orders are in orders.lua.
-- Prices are whole cents. Customers pay as the shop's payment instructions say: nothing is charged here.

local PER_PAGE = 24

local function page(title, content, status, live)
  return { status = status or 200, body = view("layout", { plugin = "shop", title = title, content = content, live = live }) }
end

local function missing(what) return page(what .. " not found", view("not-found", { what = what }), 404) end

local function lines(s) return (escape(s):gsub("\r?\n", "<br>")) end

local function safe(url) return url and (url:match("^https://") or url:match("^/[^/]")) and url or false end

-- The categories in their order, numbered 1 to 8 in turn as `n`, which themes can use for colors. A product's
-- `categories` is a list of their ids.
local function all_categories()
  local all = db.list("shop_categories", { sort = "position" }) or {}
  for i, c in ipairs(all) do c.n, c.url, c.image = (i - 1) % 8 + 1, "/shop/category/" .. (c.slug or c.id), safe(c.image) end
  return all
end

local function link(p) return "/shop/" .. (p.slug or p.id) end

-- What the views get for a product: its record, with prices and stock as they are shown and only a safe image address.
local function shown(p, s)
  p.url, p.image = link(p), safe(p.image)
  p.price, p.sold_out, p.max = money(p.price, s), p.stock == 0, math.min(99, p.stock or 99)
  p.description = lines(p.description)
  return p
end

local function newest(n, category)
  return db.list("shop_products", { where = { active = true, categories = category }, sort = "-created", per_page = n }) or {}
end

-- All products, or those of the category `c`.
local function listing(req, s, categories, c)
  local n = math.max(1, math.min(100000, math.floor(tonumber(req.query.page) or 1)))
  local function products(at)
    return db.list("shop_products", { where = { active = true, categories = c and c.id }, sort = "name", page = at, per_page = PER_PAGE }) or {}
  end
  local list = products(n)
  for _, p in ipairs(list) do shown(p, s) end
  return page(c and c.name or s.name, view("list", { title = c and c.name or s.name, category = c or false, categories = categories, has_categories = #categories > 0,
    base = c and c.url or "/shop", products = list, previous = n > 1 and n - 1,
    next = #list == PER_PAGE and #products(n + 1) > 0 and n + 1 }), 200, true)
end

route("GET", "/shop", function(req)
  local s = settings()
  return s and listing(req, s, all_categories()) or page("Shop", view("not-ready"))
end)

site(function(req)
  local slug = req.path:match("^/shop/category/([^/]+)/?$")
  local s = slug and settings()
  if not s then return nil end
  local categories = all_categories()
  for _, c in ipairs(categories) do
    if c.slug == slug or c.id == slug then
      c.current = true
      return listing(req, s, categories, c)
    end
  end
  return missing("Category")
end)

site(function(req)
  local slug = req.path:match("^/shop/([^/]+)/?$")
  local s = slug and settings()
  if not s then return nil end
  local p = db.list("shop_products", { where = { slug = slug }, per_page = 1 })[1] or db.get("shop_products", slug)
  if not p or not p.active then return missing("Product") end
  local mine, has = {}, {}
  for _, id in ipairs(type(p.categories) == "table" and p.categories or {}) do has[id] = true end
  for _, c in ipairs(all_categories()) do if has[c.id] then mine[#mine + 1] = c end end
  p.categories, p.has_categories, p.related, p.more = mine, #mine > 0, mine[1] or false, {}
  local others = p.related and newest(5, p.related.id) or {}
  if #others < 2 then p.related, others = false, newest(5) end
  for _, other in ipairs(others) do
    if other.id ~= p.id and #p.more < 4 then p.more[#p.more + 1] = shown(other, s) end
  end
  p.others = #p.more > 0
  p.delivery = s.shipping > 0 and money(s.shipping, s)
  return page(p.name, view("product", shown(p, s)), 200, true)
end)

-- Links from before products had their own addresses.
route("GET", "/shop/product", function(req)
  local p = req.query.id and db.get("shop_products", req.query.id)
  if not p or not p.active then return missing("Product") end
  return { redirect = link(p) }
end)

-- The homepage, for themes that have a views/shop/home.html. The plugin has none, so others keep their index.html.
site(function(req)
  local s = req.path == "/" and settings()
  if not s then return nil end
  local seen, featured, products, low = {}, {}, {}, {}
  for i, p in ipairs(newest(14)) do
    local to = i <= 4 and featured or products
    to[#to + 1], seen[p.id] = shown(p, s), true
  end
  for _, p in ipairs(db.list("shop_products", { where = { active = true }, sort = "price", per_page = 20 })) do
    if not seen[p.id] and #low < 6 then low[#low + 1] = shown(p, s) end
  end
  local posts = db.list("posts", { where = { published = true }, sort = "-created", per_page = 3 }) or {}
  for _, p in ipairs(posts) do p.url, p.image = "/blog/" .. (p.slug or p.id), safe(p.image) end
  local categories, rows = all_categories(), {}
  for _, c in ipairs(categories) do
    c.products = newest(6, c.id)
    c.image = c.image or c.products[1] and safe(c.products[1].image)
    if #rows < 4 and #c.products > 0 then
      for _, p in ipairs(c.products) do shown(p, s) end
      rows[#rows + 1] = c
    end
  end
  local slides = db.list("shop_slides", { sort = "position", per_page = 8 }) or {}
  for _, x in ipairs(slides) do x.url, x.image = safe(x.url) or "/shop", safe(x.image) end
  -- Without slides, the newest products take their place.
  for i = 1, #slides == 0 and math.min(3, #featured) or 0 do
    local p = featured[i]
    slides[i] = { title = p.name, text = p.price, button = "View product", url = p.url, image = p.image }
  end
  local ok, html = pcall(view, "home", { title = s.name, slides = slides, categories = categories, has_categories = #categories > 0,
    rows = rows, featured = featured, products = products, low = low, from = low[1] and low[1].price,
    posts = posts, has_posts = #posts > 0, delivery = s.shipping > 0 and money(s.shipping, s) })
  if ok then return page(s.name, html, 200, true) end
  if not html:find("there is no view 'home'", 1, true) then print("the theme's view 'home' failed: " .. html) end
end)

-- Puts `content` into every element of `html` whose tag has the attribute `mark`. `keep` leaves in what is there.
-- It looks for the plain text first, because a pattern tried at every "<" of a long page is slow.
local function fill(html, mark, content, keep)
  local at = 1
  while true do
    local from, to = html:find(mark, at, true)
    local open = from and html:find(">", to, true)
    if not open then return html end
    at = to + 1
    if html:sub(math.max(1, from - 500), from - 1):find("<%a[^<>]*%s$") then
      local rest = keep and open + 1 or html:find("<", open, true) or #html + 1
      html = html:sub(1, open) .. content .. html:sub(rest)
      at = open + #content + 1
    end
  end
end

-- The shop's name goes wherever a theme has an element marked data-shop-name, and links to the categories
-- into <nav data-shop-categories></nav>, on any page of the site.
on("page", function(e)
  local html = e.record.html
  local s = html:find("data-shop-name", 1, true) and settings()
  if s then html = fill(html, "data-shop-name", escape(s.name)) end
  if html:find("data-shop-categories", 1, true) then
    local path, out = e.path:gsub("^/x/", "/"), {}
    for _, c in ipairs(all_categories()) do
      out[#out + 1] = '<a href="' .. escape(c.url) .. '"' .. (c.url == path and ' aria-current="page"' or "") .. ">" .. escape(c.name) .. "</a>"
    end
    html = fill(html, "data-shop-categories", table.concat(out, " "), true)
  end
  e.record.html = html
end)

-- No live.js here: a theme change would reload the page and lose what the customer typed.
route("GET", "/shop/cart", function()
  if not settings() then return missing("Cart") end
  return page("Cart", view("cart"))
end)

-- Anyone with the link can open this page, so it leaves out the customer's details.
route("GET", "/shop/order", function(req)
  local s, o = settings(), req.query.id and db.get("shop_orders", req.query.id)
  if not s or not o then return missing("Order") end
  local items = {}
  for i, l in ipairs(o.items) do items[i] = { qty = l.qty, name = l.name, price = money(l.price * l.qty, o) } end
  return page("Your order", view("order", { number = o.id:sub(1, 8), status = o.status, items = items, shipping = money(o.shipping, o),
    total = money(o.total, o), payment = o.status == "new" and lines(s.payment) }))
end)
