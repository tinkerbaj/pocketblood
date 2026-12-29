-- Carts, orders and stock. The functions without `local` are used by plugin.lua too.
-- Requests run one at a time, so checking stock and then taking it can't oversell.

function settings()
  local all = db.list("shop_settings", { per_page = 1 })
  return all and all[1]
end

function money(cents, s) return string.format("%.2f %s", cents / 100, s.currency) end
local function whole(n, max) return type(n) == "number" and n >= 0 and n <= max and n == math.floor(n) end

local function refuse(status, message) return { status = status, json = { message = message } } end

-- Prices a cart from the database, never from what the browser sent. Problems are per line.
local function price_cart(items)
  if type(items) ~= "table" or #items == 0 or #items > 50 then return nil end
  local seen, lines, subtotal, ok = {}, {}, 0, true
  for _, item in ipairs(items) do
    if type(item) ~= "table" or type(item.id) ~= "string" or not whole(item.qty, 99) or item.qty == 0 or seen[item.id] then return nil end
    seen[item.id] = true
    local p = db.get("shop_products", item.id)
    local line = { id = item.id, qty = item.qty, name = p and p.active and p.name or "A product that is no longer sold", price = 0 }
    if not p or not p.active then line.problem = "Remove it to continue."
    else
      line.price = p.price
      if p.stock and item.qty > p.stock then line.problem = p.stock == 0 and "Sold out. Remove it to continue." or "Only " .. p.stock .. " left." end
    end
    if line.problem then ok = false end
    subtotal = subtotal + line.price * line.qty
    lines[#lines + 1] = line
  end
  return lines, subtotal, ok
end

route("GET", "/shop/quote", function(req)
  local s, items = settings(), {}
  if not s then return refuse(404, "The shop isn't set up.") end
  for id, qty in (req.query.items or ""):gmatch("(%w+):(%d+)") do items[#items + 1] = { id = id, qty = tonumber(qty) } end
  local lines, subtotal, ok = price_cart(items)
  if not lines then return refuse(400, "This cart can't be read.") end
  for _, l in ipairs(lines) do l.text = money(l.price * l.qty, s) end
  return { json = { lines = lines, ok = ok, total = subtotal + s.shipping, shipping_text = money(s.shipping, s), total_text = money(subtotal + s.shipping, s) } }
end)

local function text(v, max, needed)
  if v == nil and not needed then return "" end
  if type(v) ~= "string" or #v > max or (needed and not v:match("%S")) then return nil end
  return v
end

route("POST", "/shop/order", function(req)
  local s = settings()
  if not s then return refuse(404, "The shop isn't set up.") end
  local read, b = pcall(json.decode, req.body)
  if not read or type(b) ~= "table" then return refuse(400, "This order can't be read.") end
  local name, email, address = text(b.name, 800, true), text(b.email, 254, true), text(b.address, 4000, true)
  local phone, note, key = text(b.phone, 200), text(b.note, 4000), text(b.key, 64, true)
  if not name or not address then return refuse(400, "Enter your name and delivery address.") end
  if not email or not email:match("^[^%s@]+@[^%s@]+$") then return refuse(400, "Enter a valid email address.") end
  if not phone or not note or not key or #key < 16 then return refuse(400, "This order can't be read.") end

  -- The browser sends the same key if it retries, so a lost answer can't make a second order.
  local before = db.list("shop_orders", { where = { key = key }, per_page = 1 })
  if before[1] then return { json = { id = before[1].id } } end

  local lines, subtotal, ok = price_cart(b.items)
  if not lines then return refuse(400, "This cart can't be read.") end
  if not ok or b.total ~= subtotal + s.shipping then
    return refuse(409, "Prices or stock changed. Check the updated cart, then place your order again.")
  end
  local order = db.create("shop_orders", { key = key, status = "new", name = name, email = email, phone = phone, address = address,
    note = note, items = lines, shipping = s.shipping, total = b.total, currency = s.currency })
  for _, l in ipairs(lines) do
    local p = db.get("shop_products", l.id)
    if p.stock then db.update("shop_products", l.id, { stock = p.stock - l.qty }) end
  end
  local number = order.id:sub(1, 8)
  print("new order " .. number .. ": " .. money(order.total, order))
  -- Without a mail server these do nothing. The customer's email repeats nothing they typed, since the address may be a stranger's.
  local web, list = website(), {}
  for _, l in ipairs(lines) do list[#list + 1] = l.qty .. " x " .. l.name .. ": " .. money(l.price * l.qty, order) end
  list[#list + 1] = "Delivery: " .. money(order.shipping, order)
  list[#list + 1] = "Total: " .. money(order.total, order)
  list = table.concat(list, "\n") .. "\n"
  mail(email, "Your order " .. number, "Thank you for your order " .. number .. ".\n\n" .. list
    .. ((s.payment or "") ~= "" and "\nHow to pay\n" .. s.payment .. "\n" or "")
    .. (web.url ~= "" and "\nSee your order: " .. web.url .. "/shop/order?id=" .. order.id .. "\n" or ""))
  if web.email ~= "" then
    mail(web.email, "New order " .. number .. ", " .. money(order.total, order), list .. "\n" .. name .. "\n" .. email .. "\n"
      .. phone .. "\n" .. address .. "\n\n" .. note .. "\n" .. (web.url ~= "" and "\n" .. web.url .. "/_/#x/shop/orders/" .. order.id .. "\n" or ""))
  end
  return { status = 201, json = { id = order.id } }
end)

-- ---- rules for changes made in the admin ----

local function check(e)
  local r, old = e.record, e.old or {}
  if e.collection == "shop_products" then
    -- An address given in the admin is tidied, and an empty one is made from the name. A new name keeps the old address.
    if r.slug ~= nil or not old.slug then
      r.slug = address("shop_products", "/shop/", (r.slug or "") ~= "" and r.slug or r.name or old.name, old.id)
    end
    if r.price ~= nil and not whole(r.price, 1e9) then error("the price must be whole cents, 0 or more", 0) end
    if r.stock ~= nil and not whole(r.stock, 1e9) then error("the stock must be a whole number, 0 or more", 0) end
  elseif e.collection == "shop_categories" then
    if r.slug ~= nil or not old.slug then
      r.slug = address("shop_categories", "/shop/category/", (r.slug or "") ~= "" and r.slug or r.name or old.name, old.id)
    end
  elseif e.collection == "shop_settings" then
    if r.shipping ~= nil and not whole(r.shipping, 1e9) then error("the delivery price must be whole cents, 0 or more", 0) end
    if r.currency ~= nil and not r.currency:match("^%u%u%u$") then error("the currency must be three capital letters, such as EUR", 0) end
  end
end
on("before_create", check)
on("before_update", check)

-- Cancelling puts the stock back once. It is final, because the stock may be sold again by then.
on("before_update", function(e)
  local to = e.record.status
  if e.collection ~= "shop_orders" or to == nil or to == e.old.status then return end
  if to ~= "new" and to ~= "paid" and to ~= "shipped" and to ~= "cancelled" then error("unknown order status", 0) end
  if e.old.status == "cancelled" then error("a cancelled order can't be reopened", 0) end
  if to ~= "cancelled" then return end
  for _, l in ipairs(e.old.items) do
    local p = db.get("shop_products", l.id)
    if p and p.stock then db.update("shop_products", l.id, { stock = p.stock + l.qty }) end
  end
end)
