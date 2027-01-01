# PocketBlood

A small website and backend in one program, written in [Blood](https://github.com/anomalyco/blood) and inspired by PocketBase.
You get an admin, a database, accounts, a REST API with live updates, and a site with themes and plugins.
Themes and plugins are plain files: change them while it runs, with no rebuild or restart.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/tinkerbaj/pocketblood)

![Choosing a theme in the admin changes the open shop beside it, and so does saving a color](docs/images/live.webp)

**[Watch the 45-second tour](docs/tour.mp4)** (no sound): a shop, themes, live editing and the page editor.

## What it can do

| | |
|---|---|
| **Sell things** | Products with stock and pictures, categories, a cart, orders, and an email for each order. Customers pay as you tell them to: there are no card payments |
| **Publish** | A blog, and pages you build from blocks, with menus and a phone preview |
| **Change its look while it runs** | Nine themes. Switch one, or save a file, and open pages update by themselves |
| **Store your app's data** | Collections you define in the admin, with a rule for who may list, view, create, update and delete |
| **Be a backend** | Accounts, a REST API, and live updates over server-sent events |
| **Grow** | Plugins in Lua, in a sandbox with time and memory limits: routes, events, HTML views and their own admin pages |
| **Stay small** | One program and one SQLite file. No Node, no Docker, no separate database |

The API in three lines, for a collection named `notes` that anyone may read and add to:

    curl http://127.0.0.1:8090/api/collections/notes/records -d '{"text":"Hello"}'
    curl "http://127.0.0.1:8090/api/collections/notes/records?sort=-created"
    curl -N "http://127.0.0.1:8090/api/realtime?topics=notes"     # prints each change as it happens

> **Early software.** Blood is pre-alpha, and its encryption code hasn't been audited. Try PocketBlood with data you can afford to lose.

- [What it can do](#what-it-can-do) and [pictures](#pictures)
- [Try it in your browser](#try-it-in-your-browser), with nothing to install
- [Install](#install): [Linux](#linux), [macOS](#macos), [Windows](#windows)
- [Start it](#start-it)
- [Use it](#use-it): [theme](#choose-a-theme), [shop](#open-a-shop), [blog](#write-a-blog), [pages and menus](#make-pages-and-menus), [logo and email](#add-your-logo-and-email)
- [Keep it running](#keep-it-running), [put it online](#put-it-online), [back up](#back-up), [update](#update)
- [If something goes wrong](#if-something-goes-wrong)
- For developers: [themes](#themes), [plugins](#plugins), [settings](#settings), [API](#api)

## Pictures

The products and posts are examples. A new site starts empty.

**Theme `velvet`**, the newest: the four latest products stand on a stair, and the category you point at shows its picture.

![Dark red homepage with four products in arches on rising steps](docs/images/velvet.webp)

| Categories in `velvet` | A product in `velvet` |
|---|---|
| <img src="docs/images/velvet-categories.webp" alt="Large category names beside an arch with a pan and a colander"> | <img src="docs/images/velvet-product.webp" alt="Product page with a watering can in a tall arch"> |

| Theme `bazaar` | Theme `evergreen` |
|---|---|
| <img src="docs/images/bazaar.webp" alt="Homepage with a red slider and a row of categories"> | <img src="docs/images/evergreen.webp" alt="Homepage with a green top and a row of products"> |

| Theme `mosaic` | A product in `bazaar` |
|---|---|
| <img src="docs/images/mosaic.webp" alt="Homepage with a blue panel beside a grid of products"> | <img src="docs/images/product.webp" alt="Product page with a picture, price and Add to cart button"> |

| The blog | Admin: page editor |
|---|---|
| <img src="docs/images/blog.webp" alt="List of blog posts with pictures"> | <img src="docs/images/admin-page-editor.webp" alt="Page editor with blocks on the left and the page in the middle"> |

| Admin: products | Admin: themes | Admin: settings |
|---|---|---|
| <img src="docs/images/admin-products.webp" alt="List of products with stock and prices"> | <img src="docs/images/admin-themes.webp" alt="List of themes, each with a Use theme button"> | <img src="docs/images/admin-settings.webp" alt="Settings with site name, logo and icon"> |

`broadsheet`, `garden`, `midnight`, `poster` and `default` are smaller themes for sites without a shop homepage.

On a phone:

<img src="docs/images/velvet-phone.webp" alt="The velvet homepage on a phone" width="260"> <img src="docs/images/phone-home.webp" alt="The bazaar homepage on a phone" width="260"> <img src="docs/images/phone-product.webp" alt="Product page on a phone" width="260">

## Try it in your browser

GitHub Codespaces runs PocketBlood on a computer at GitHub. You need a GitHub account, and it counts towards your account's free Codespaces hours.

1. Open <https://codespaces.new/tinkerbaj/pocketblood> and press **Create codespace**.
2. Wait a few minutes while it installs Blood and builds. The server then starts by itself.
3. In the terminal there, [make your admin account](#start-it) (step 1 only).
4. Open the **Ports** tab and press the globe next to **PocketBlood**. Add `/_/` to the address for the admin.

Only you can open that address. The codespace stops when you leave it alone for a while, and starts the server again when you come back.
GitHub deletes codespaces that aren't used for a long time, with everything in them, so use it to try things and not to run a real site.

If the page doesn't open, `cat /tmp/pocketblood.log` shows what the server printed.

## Install

| System | State |
|---|---|
| Linux, x86-64 | Built and tested here |
| Linux arm64, macOS 15+ on Apple Silicon | Blood supports them. PocketBlood's code compiles for macOS, but hasn't been run on either yet |
| Windows 10 and 11 | Use WSL2, which runs the Linux version. Blood for Windows itself is experimental |
| Intel Macs | Not supported by Blood |

### Linux

You need glibc 2.27 or newer, Clang 16 or newer, Git and curl. On x86-64, the processor should be an Intel from 2013 or an AMD from 2017, or newer.

    sudo apt install clang git curl      # Ubuntu 24.04 or Debian 13, or newer
    sudo dnf install clang git curl      # Fedora
    sudo pacman -S clang git curl        # Arch

Then install Blood, and build PocketBlood:

    curl -fsSL https://blood-lang.org/install.sh | BLOOD_VERSION=0.0.26 sh
    export PATH="$HOME/.blood/bin:$PATH"

    git clone https://github.com/tinkerbaj/pocketblood.git
    cd pocketblood
    blood build pocketblood.main --opt 1 -o pocketblood

The build takes a few minutes. This project uses Blood 0.0.26. If you already have a newer Blood that refuses it, run `export BLOOD_TOOLCHAIN=0.0.26` first.
Add the `export` line to `~/.bashrc` or `~/.zshrc`, so that new terminals find `blood` too.

### macOS

You need macOS 15 or newer on Apple Silicon. Install Apple's command line tools, which include Clang and Git:

    xcode-select --install

Then follow the second block of commands under [Linux](#linux). They are the same.

### Windows

1. Open PowerShell as administrator, run this, and restart the computer:

       wsl --install -d Ubuntu-24.04

2. Open **Ubuntu** from the Start menu and choose a user name and password.
3. In that window, follow the steps under [Linux](#linux). Keep the project in the Linux home folder, not under `/mnt/c`, which is much slower.

Open the site in your usual Windows browser. The address is the same: <http://localhost:8090>.

Blood also has an [experimental Windows version](https://github.com/anomalyco/blood/blob/HEAD/docs/windows-bootstrap.md). PocketBlood's code compiles for it, but hasn't been run there.

## Start it

**1. Make your admin account.** The first line asks for the password without showing it. It needs at least 10 characters.

    read -rs PW
    printf '%s' "$PW" | ./pocketblood admin you@example.com; unset PW

**2. Start the server.**

    ./pocketblood serve

**3. Open it.** The site is at <http://127.0.0.1:8090/> and the admin at <http://127.0.0.1:8090/_/>. Press Ctrl+C in the terminal to stop it.

| Command | What it does |
|---|---|
| `./pocketblood serve [DIR] [PORT]` | Starts the server. DIR has `admin/`, `themes/` and `plugins/`, and is this folder if you leave it out. The port is 8090 |
| `./pocketblood admin EMAIL [DIR]` | Adds an admin. Reads the password from standard input |
| `./pocketblood password EMAIL [DIR]` | Changes a forgotten password and signs that account out. Reads it the same way |

To use another port: `./pocketblood serve . 9000`.

## Use it

Everything here is in the admin, at `/_/`.

### Choose a theme

Under **Themes**, press **Use theme**. Open pages change by themselves. You can edit a theme's files there or in your own editor.

### Open a shop

1. Open **Shop** and fill in the name, currency, delivery price and how to pay. That text is shown after an order; there are no card payments.
2. Add **Products** with a price, stock and image, and put them in **Categories**.
3. Choose `velvet`, `bazaar`, `evergreen` or `mosaic` as the theme, which make the homepage out of your products. `bazaar` also shows your **Slides**.
4. Orders arrive under **Orders**, where you mark them as paid, shipped or cancelled. Cancelling puts the stock back.

The shop is at `/shop`, and a product at an address such as `/shop/blue-mug`.

### Write a blog

Open **Blog posts**, press **Set up the blog**, then **Write a new post**. Published posts are at `/blog`.

### Make pages and menus

Open **Pages** and press **Set up pages**. You build a page out of blocks and patterns, then publish it. Menus are made there too, for the top and the
bottom of the site.

### Add your logo and email

Open **Settings**. The logo can be a PNG, JPEG or WebP.

For email, enter your provider's SMTP details, save, and press **Send test email**. For Gmail, the server is `smtp.gmail.com`, the port 587, and the
password an [app password](https://support.google.com/accounts/answer/185833), not your normal one. From then on, customers get an email for each
order, and so does your contact address.

### Turn plugins on and off

Under **Plugins**. One that is off keeps its data.

## Keep it running

**Linux** (and WSL2 with systemd). Save this as `~/.config/systemd/user/pocketblood.service`, with your own folder:

    [Unit]
    Description=PocketBlood

    [Service]
    WorkingDirectory=%h/pocketblood
    ExecStart=%h/pocketblood/pocketblood serve
    Restart=on-failure

    [Install]
    WantedBy=default.target

Then start it, now and whenever the computer starts:

    systemctl --user enable --now pocketblood
    loginctl enable-linger "$USER"
    journalctl --user -u pocketblood -f     # what it prints

**macOS.** Save this as `~/Library/LaunchAgents/pocketblood.plist`, with your own folder. It starts when you sign in:

    <?xml version="1.0" encoding="UTF-8"?>
    <!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
    <plist version="1.0"><dict>
      <key>Label</key><string>pocketblood</string>
      <key>WorkingDirectory</key><string>/Users/YOU/pocketblood</string>
      <key>ProgramArguments</key><array><string>/Users/YOU/pocketblood/pocketblood</string><string>serve</string></array>
      <key>RunAtLoad</key><true/>
      <key>KeepAlive</key><true/>
    </dict></plist>

    launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/pocketblood.plist

## Put it online

PocketBlood listens on 127.0.0.1 only, over HTTP/1.1, so nobody else can reach it yet. Put [Caddy](https://caddyserver.com) in front.
It gets the HTTPS certificate by itself and adds HTTP/2, which lets all of a browser's tabs and live updates share one connection.

On a server, with a domain that points to it and ports 80 and 443 open:

    sudo caddy reverse-proxy --from example.com --to 127.0.0.1:8090

To try HTTPS on your own computer, run `caddy run` in this folder and open <https://localhost:8443>.

Before you do, know that nothing limits login attempts yet, so use a long admin password. Then enter the site's address under **Settings**, for
the links in emails.

## Back up

Everything you make is in `data/`: the database and the uploaded images. Changed themes and plugins are in their own folders. Stop the server, then:

    tar czf pocketblood-backup.tar.gz data themes plugins

To restore, unpack it in the project folder. Keep backups private: they hold customers' details and the mail password.

## Update

Make a backup first. If you changed the themes or plugins that come with it, `git pull` may ask you to commit or stash that.

    git pull
    blood build pocketblood.main --opt 1 -o pocketblood

Then restart the server. It updates the database by itself.

## If something goes wrong

| What you see | What to do |
|---|---|
| `blood: command not found` | `export PATH="$HOME/.blood/bin:$PATH"` |
| `older than the minimum allowed checkout pin` | Your Blood is newer than this project's. Run `export BLOOD_TOOLCHAIN=0.0.26`, then build again |
| The build can't find `clang`, or says it is too old | Install Clang 16 or newer |
| `Illegal instruction` | The processor is older than Blood expects. Build with `BLOOD_CPU=generic blood build pocketblood.main --opt 1 -o pocketblood` |
| The server says the address is in use | Something else has port 8090. Use another: `./pocketblood serve . 9000` |
| `no admin yet` | Make one: see [Start it](#start-it) |
| Can't sign in | `./pocketblood password you@example.com` |
| A plugin does nothing | Open **Plugins**: the log at the bottom says why |
| An email isn't sent | Open **Settings**: each email has its reason. The mail server must support TLS 1.3 |

## Themes

A theme is a folder, `themes/NAME/`:

| Part | What it is |
|---|---|
| `public/` | Styles, scripts, fonts, images and pages, served at `/`. `theme.css` holds the colors and fonts, which the admin UI uses too. |
| `views/PLUGIN/*.html` | Used in place of that plugin's views with the same name. |
| `views/*.html` | Used for every plugin. One `views/layout.html` frames the whole site, and `{{> head}}` in it loads what each plugin needs. |

`velvet`, `mosaic`, `evergreen` and `bazaar` are shop themes: their `views/shop/home.html` makes the homepage out of your products.
`bazaar` also has a slider and a section for each category. Both are edited in the admin, under Shop.
`<nav aria-label="Categories" data-shop-categories></nav>` in a layout is filled with links to the categories.
In a layout, `data-shop-name` on an element fills in the site's name (the shop's, if the site has none), and `<nav aria-label="Footer"></nav>` is where the
footer menu goes.

Pages that load `/_/live.js` update by themselves when a file changes or you switch themes.

Finished pages and started plugins are kept in memory (up to 32 MB) until something changes. Anything done through the
admin or the API shows at once, and files or a database changed by another program show within a second. A page that a
plugin makes for a signed-in account, that writes to the database or that prints to the log is made anew each time.
A plugin's files run once after each change, not for every request.

## Plugins

A plugin is a folder, `plugins/NAME/`:

| Part | What it is |
|---|---|
| `plugin.lua` | The code. Other `.lua` files next to it run first, in name order; what they share must be global. |
| `views/*.html` | The HTML of its pages, which a theme can replace. |
| `public/` | Styles, scripts and images, served at `/x/NAME/`. `public/admin.js` adds a page to the admin. |

The code runs in a sandbox with time and memory limits, but can read and change every record.

    route("GET", "/hello", function(req) return { json = { hi = req.query.name } } end)  -- GET /x/hello
    on("before_create", function(e) if e.record.title == "" then error("no title") end end)

- Events: `before_` and `after_` with `create`, `update` or `delete`. `before_` can change `e.record` or refuse.
- `e` has `event`, `collection`, `record`, `old` and `auth`. `req` has `method`, `path`, `query`, `body` and `auth`.
- A route that returns `{ redirect = "/address" }` sends the browser there.
- `address(collection, "/base/", text, id)` makes a free, readable `slug` for a record, so "Red mug" gets `/base/red-mug`.
  The shop and the blog use it for `/shop/PRODUCT` and `/blog/POST`.
- A route also answers without `/x`, so `/blog` is `/x/blog`, unless the theme has a file there.
- `site(function(req) ... end)` is asked for any address nothing else has, and for `/`. Return nil to pass it on.
  `plugins/pages/` uses it to serve pages built from blocks in the admin.
- In `where`, and in `?field=value` of the API, a `json` field matches when its list holds the text.
- `db.list(collection, {where=, sort=, page=, per_page=})`, `db.get(collection, id, {fields})` (all fields if you name none), `db.create`, `db.update`, `db.delete`,
  `json.encode`, `json.decode`, and `print` for the plugin log.
- `mail(to, subject, text)` leaves an email to be sent and answers whether it could. `website()` has the site's `name`, `description`, `url`
  and `email`. Both come from **Settings** in the admin.
- `on("page", function(e) ... end)` can change any finished HTML page of the site through `e.record.html`; `e.path` is
  its address. `plugins/pages/menus.lua` puts the menus in this way: it fills `<nav aria-label="Site">`, and keeps links in it
  marked `data-keep`.
- An empty Lua table becomes `{}` in JSON, never `[]`.

### Views, and changing them in a theme

`view("list", { title = "Blog", posts = {...} })` fills in `views/list.html` and returns the HTML:

    <h1>{{title}}</h1>                                     escaped; {{{title}}} puts HTML in as it is
    {{#posts}}<h2>{{title}}</h2>{{/posts}}                 for each, or only if there is one
    {{^posts}}<p>No posts yet.</p>{{/posts}}               only if there is none
    {{> image}} {{! a note }} {{author.name}}              another view, a comment, a value inside another

A theme's `themes/THEME/views/PLUGIN/list.html` is used in its place, or else its `themes/THEME/views/list.html`. In the admin, open a plugin and choose
"Change it in THEME" to start from a copy. If the theme's version has a mistake, the plugin's own is shown and the
plugin log says why. `escape(text)` makes text safe for HTML you build in Lua.

### A page in the admin

A plugin with `public/admin.js` gets its own link in the admin menu. `blog`, `shop` and `pages` are full examples.

    export const title = "Hello";
    export default async function ({ view, el, api }) {
      const all = await api("GET", "/collections");
      view.replaceChildren(el("h1", { textContent: `${all.length} collections` }));
    }

The function also gets `button`, `guard` (shows errors), `notice`, `at` (builds a path) and `imageInput(label, url)` (a picker
whose `save()` uploads the image and returns its address), then the rest of the
address: `#x/hello/a/b` passes `"a", "b"`. Anyone can read this file, so keep secrets out of it.

## Settings

**Settings** in the admin has the site's name, description, logo, icon, address and contact email, and the mail server (SMTP).

- The name goes into every element a theme marks `data-shop-name`, and the logo into the first link with that mark. A page without
  one shows the logo above its menu. A theme can style it as `.logo`.
- Emails wait in the database and go out one at a time, up to four tries each. The shop sends one to the customer and one to the contact
  address for each order. One address gets at most 5 an hour.
- [bloodhq/mail](https://github.com/bloodhq/mail) sends them. It needs a server with TLS 1.3, and Blood's TLS hasn't been audited.
- The mail password is kept in `data/pocketblood.db` as it is, because the mail server needs it. Keep that file and its backups private.

## API

Send `Authorization: Bearer TOKEN` with the token from `POST /api/auth/login`.

| Path | Methods |
|---|---|
| `/api/auth/login`, `register`, `logout`, `me` | POST, POST, POST, GET |
| `/api/collections[/NAME]` | GET, POST, PUT, DELETE (admin) |
| `/api/collections/NAME/records[/ID]` | GET, POST, PATCH, DELETE |
| `/api/settings` | GET, PATCH (admin) |
| `/api/mail` | GET the latest emails, POST `{"to"}` for a test (admin) |
| `/api/files` | POST an image of up to 1 MB (admin); the answer has its `url` |
| `/api/realtime?topics=NAME,NAME` | GET, server-sent events |

Lists take `page`, `per_page`, `sort=-field` and `field=value`. Each rule is `public`, `auth`, `owner` or `admin`.

## Working on it

    blood check     # types
    blood test      # tests

The `.blood` files are the program. `admin/`, `themes/` and `plugins/` are read while it runs, so changing them needs no build.
