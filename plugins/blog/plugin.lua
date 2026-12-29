-- A blog at /blog, with posts at /blog/ADDRESS, styled by the active theme.
-- Posts live in the `posts` collection: title, slug, summary, body, image (text) and published (bool).
-- Write them in the admin, under Blog posts: that page is public/admin.js.
-- A theme can replace any file of views/ with its own at themes/NAME/views/blog/.
-- In a body, a blank line starts a paragraph, "## " a heading, and [text](https://...) is a link.

local TITLE = "Blog"
local PER_PAGE = 10
local MONTHS = { "January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December" }

local function date(at)
  local y, m, d = at:match("^(%d+)-(%d+)-(%d+)")
  return tonumber(d) .. " " .. MONTHS[tonumber(m)] .. " " .. y
end

-- Everything is escaped first, and links may only be web addresses or pages of this site.
local function format(body)
  local out = {}
  for block in (escape(body):gsub("\r", "") .. "\n\n"):gmatch("(.-)\n%s*\n") do
    block = block:gsub("^%s+", ""):gsub("%[([^%]\n]+)%]%(([^%s%)]+)%)", function(text, url)
      if url:match("^https?://") or url:match("^/[^/]") then return '<a href="' .. url .. '">' .. text .. "</a>" end
    end)
    local heading = block:match("^## ([^\n]+)$")
    if heading then out[#out + 1] = "<h2>" .. heading .. "</h2>"
    elseif block ~= "" then out[#out + 1] = "<p>" .. block:gsub("\n", "<br>") .. "</p>" end
  end
  return table.concat(out, "\n")
end

local function page(title, content, status)
  return { status = status or 200, body = view("layout", { plugin = "blog", title = title, content = content }) }
end

local function link(p) return "/blog/" .. (p.slug or p.id) end

-- What the views get for a post: its record, with a readable date and only a safe image address.
local function shown(p)
  local url = p.image or ""
  p.image = (url:match("^https://") or url:match("^/[^/]")) and url or false
  p.url = link(p)
  p.day, p.date = p.created:match("^[%d-]+"), date(p.created)
  return p
end

local function posts(n)
  return db.list("posts", { where = { published = true }, sort = "-created", page = n, per_page = PER_PAGE })
end

route("GET", "/blog", function(req)
  local n = math.max(1, math.min(100000, math.floor(tonumber(req.query.page) or 1)))
  local list = posts(n)
  for _, p in ipairs(list or {}) do shown(p) end
  return page(TITLE, view("list", { title = TITLE, ready = list ~= nil, posts = list or {}, newer = n > 1 and n - 1,
    older = list and #list == PER_PAGE and #posts(n + 1) > 0 and n + 1 }))
end)

site(function(req)
  local slug = req.path:match("^/blog/([^/]+)/?$")
  if not slug then return nil end
  local found = db.list("posts", { where = { slug = slug }, per_page = 1 })
  local p = found and (found[1] or db.get("posts", slug))
  if not p or not p.published then return page("Post not found", view("not-found"), 404) end
  p.body = format(p.body)
  return page(p.title, view("post", shown(p)))
end)

-- Links from before posts had their own addresses.
route("GET", "/blog/post", function(req)
  local p = req.query.id and db.get("posts", req.query.id)
  if not p or not p.published then return page("Post not found", view("not-found"), 404) end
  return { redirect = link(p) }
end)

-- An address given in the admin is tidied, and an empty one is made from the title. A new title keeps the old address.
local function addressed(e)
  local r, old = e.record, e.old or {}
  if e.collection ~= "posts" or (r.slug == nil and old.slug) then return end
  r.slug = address("posts", "/blog/", (r.slug or "") ~= "" and r.slug or r.title or old.title, old.id)
end
on("before_create", addressed)
on("before_update", addressed)
