-- What each block looks like. The functions without `local` are used by the other files too.
-- To add a block type: add it to RENDER here, and to BLOCKS and `settings` in public/admin.js.

function list(v) return type(v) == "table" and v or {} end

-- Links may be web, mail or phone addresses, or places on this site, so never javascript:.
function link(url)
  if type(url) ~= "string" or url:find("[%s%c]") then return nil end
  local u = url:lower()
  if u == "/" or u:match("^https?://.") or u:match("^/[^/\\]") or u:match("^#.") or u:match("^mailto:.") or u:match("^tel:.") then return url end
end

local function picture(url)
  if type(url) == "string" and not url:find("[%s%c]") and (url:match("^https://.") or url:match("^/[^/\\]")) then return url end
end

local function inline(runs)
  local out, open = {}, nil
  for _, r in ipairs(list(runs)) do
    if type(r) == "table" and type(r.t) == "string" then
      local href = link(r.href)
      if href ~= open then
        out[#out + 1] = (open and "</a>" or "") .. (href and '<a href="' .. escape(href) .. '">' or "")
        open = href
      end
      local s = escape(r.t):gsub("\n", "<br>")
      if r.i == true then s = "<em>" .. s .. "</em>" end
      if r.b == true then s = "<strong>" .. s .. "</strong>" end
      out[#out + 1] = s
    end
  end
  return table.concat(out) .. (open and "</a>" or "")
end

-- `v` if it's one of the space-separated `allowed` words, else nothing.
local function one_of(v, allowed)
  return type(v) == "string" and v:match("^%l+$") and (" " .. allowed .. " "):find(" " .. v .. " ", 1, true) and v or nil
end

-- With `edit` set, blocks carry their id and their text can be typed into.

local RENDER = {}

local function tag(edit, b, name, class, inner)
  return "<" .. name .. (class ~= "" and ' class="' .. class .. '"' or "")
    .. (edit and ' tabindex="0" data-id="' .. escape(b.id) .. '"' or "") .. ">" .. inner .. "</" .. name .. ">"
end

function field(edit, name, hint)
  return edit and ' contenteditable="true" data-field="' .. name .. '" data-empty="' .. hint .. '"' or ""
end

-- A block that is only text: the element is both the block and the place to type.
local function words(edit, b, name, class, hint)
  if not edit and #list(b.text) == 0 then return "" end
  return "<" .. name .. (class ~= "" and ' class="' .. class .. '"' or "")
    .. (edit and ' data-id="' .. escape(b.id) .. '"' or "") .. field(edit, "text", hint) .. ">" .. inline(b.text) .. "</" .. name .. ">"
end

function render(edit, blocks, depth)
  local out = {}
  if depth > 6 then return "" end
  for _, b in ipairs(list(blocks)) do
    local draw = type(b) == "table" and type(b.type) == "string" and RENDER[b.type]
    if draw then out[#out + 1] = draw(edit, b, depth)
    elseif edit and type(b) == "table" then out[#out + 1] = tag(edit, b, "div", "b-note", "This block type isn't known here.") end
  end
  return table.concat(out)
end

function RENDER.heading(edit, b)
  local level = (b.level == 1 or b.level == 3 or b.level == 4) and b.level or 2
  return words(edit, b, "h" .. string.format("%d", level), one_of(b.align, "center") or "", "Heading")
end

function RENDER.paragraph(edit, b)
  local class = (one_of(b.align, "center") or "") .. (b.large == true and " lead" or "")
  return words(edit, b, "p", (class:gsub("^ ", "")), "Write something")
end

function RENDER.list(edit, b)
  local out = {}
  for _, item in ipairs(list(b.items)) do out[#out + 1] = "<li>" .. inline(item) .. "</li>" end
  if #out == 0 then out[1] = edit and "<li><br></li>" or "" end
  local name = b.ordered == true and "ol" or "ul"
  return "<" .. name .. (edit and ' data-id="' .. escape(b.id) .. '"' or "") .. field(edit, "items", "") .. ">" .. table.concat(out) .. "</" .. name .. ">"
end

function RENDER.quote(edit, b)
  local by = inline(b.by)
  return tag(edit, b, "blockquote", "b-quote", "<p" .. field(edit, "text", "The quote") .. ">" .. inline(b.text) .. "</p>"
    .. ((edit or by ~= "") and "<footer" .. field(edit, "by", "Who said it") .. ">" .. by .. "</footer>" or ""))
end

function RENDER.image(edit, b)
  local url, caption = picture(b.url), inline(b.caption)
  if not url and not edit then return "" end
  return tag(edit, b, "figure", "b-image" .. (b.width == "wide" and " wide" or b.width == "full" and " full" or ""),
    (url and '<img src="' .. escape(url) .. '" alt="' .. escape(b.alt) .. '" loading="lazy">' or '<div class="b-note">Choose an image in the block settings.</div>')
    .. ((edit or caption ~= "") and "<figcaption" .. field(edit, "caption", "Caption (optional)") .. ">" .. caption .. "</figcaption>" or ""))
end

function RENDER.button(edit, b)
  local text, url = escape(b.label), link(b.url)
  if not edit and (text == "" or not url) then return "" end
  local class = ' class="b-link' .. (b.outline == true and " outline" or "") .. '"'
  return tag(edit, b, "p", "b-button" .. (b.align == "center" and " center" or ""), edit and "<span" .. class .. field(edit, "label", "Button text") .. ">" .. text .. "</span>"
    or "<a" .. class .. ' href="' .. escape(url) .. '">' .. text .. "</a>")
end

function RENDER.details(edit, b)
  if edit then
    return tag(edit, b, "div", "b-details", '<div class="summary"' .. field(edit, "summary", "Question") .. ">" .. inline(b.summary) .. "</div><p" .. field(edit, "text", "Answer") .. ">" .. inline(b.text) .. "</p>")
  end
  return '<details class="b-details"><summary>' .. inline(b.summary) .. "</summary><p>" .. inline(b.text) .. "</p></details>"
end

function RENDER.separator(edit, b) return tag(edit, b, "div", "b-separator", "<hr>") end

function RENDER.spacer(edit, b) return tag(edit, b, "div", "b-spacer " .. (one_of(b.size, "small large") or "medium"), "") end

function RENDER.column(edit, b, depth) return tag(edit, b, "div", "b-column", render(edit, b.blocks, depth + 1)) end

function RENDER.columns(edit, b, depth)
  return tag(edit, b, "div", "b-columns wide n" .. math.max(1, math.min(4, #list(b.blocks))), render(edit, b.blocks, depth + 1))
end

function RENDER.section(edit, b, depth)
  local url = picture(b.image)
  local tone = url and "image" or one_of(b.tone, "soft contrast accent") or "plain"
  return tag(edit, b, "section", "b-section t-" .. tone, '<div class="b-inner">' .. render(edit, b.blocks, depth + 1) .. "</div>"
    .. (url and '<img class="b-backdrop" src="' .. escape(url) .. '" alt="">' or ""))
end

local function cards(edit, b, items, empty)
  if #items == 0 then return edit and tag(edit, b, "div", "b-note", empty) or "" end
  return tag(edit, b, "div", "wide", '<ul class="b-cards">' .. table.concat(items) .. "</ul>")
end

local function count(b) return type(b.count) == "number" and math.max(1, math.min(12, math.floor(b.count))) or 3 end

local function card(href, image, name, more)
  return '<li><a href="' .. href .. '">' .. (image and '<img src="' .. escape(image) .. '" alt="" loading="lazy">' or "")
    .. "<strong>" .. escape(name) .. "</strong></a>" .. more .. "</li>"
end

function RENDER.products(edit, b)
  local s, out = list(db.list("shop_settings", { per_page = 1 }))[1], {}
  for _, p in ipairs(s and db.list("shop_products", { where = { active = true }, sort = "-created", per_page = count(b) }) or {}) do
    out[#out + 1] = card("/shop/" .. (p.slug or p.id), picture(p.image), p.name, "<p>" .. string.format("%.2f ", p.price / 100) .. escape(s.currency) .. "</p>")
  end
  return cards(edit, b, out, "The newest products from the shop appear here.")
end

function RENDER.posts(edit, b)
  local out = {}
  for _, p in ipairs(list(db.list("posts", { where = { published = true }, sort = "-created", per_page = count(b) }))) do
    out[#out + 1] = card("/blog/" .. (p.slug or p.id), picture(p.image), p.title, (p.summary or "") ~= "" and "<p>" .. escape(p.summary) .. "</p>" or "")
  end
  return cards(edit, b, out, "The newest blog posts appear here.")
end

function has_h1(blocks, depth)
  for _, b in ipairs(depth > 6 and {} or list(blocks)) do
    if type(b) == "table" and ((b.type == "heading" and b.level == 1) or has_h1(b.blocks, depth + 1)) then return true end
  end
  return false
end
