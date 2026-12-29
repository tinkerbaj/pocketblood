export const title = "Blog posts";

const RECORDS = "/collections/posts/records";
const FIELDS = [
  { name: "title", kind: "text", required: true },
  { name: "slug", kind: "text" },
  { name: "summary", kind: "text" },
  { name: "body", kind: "text" },
  { name: "image", kind: "text" },
  { name: "published", kind: "bool" },
];

export default async function (admin, id, page) {
  const { view, el, button, api } = admin;
  const posts = (await api("GET", "/collections")).find((c) => c.name === "posts");
  if (!posts) {
    return view.replaceChildren(el("h1", { textContent: title }),
      el("p", { textContent: "The blog keeps its posts in a collection named posts, which doesn’t exist yet." }),
      button("Set up the blog", async () => {
        await api("POST", "/collections", { name: "posts", fields: FIELDS });
        await list(admin, 1);
      }, ""));
  }
  // Blogs set up before posts had images get the field here.
  if (!posts.fields.some((f) => f.name === "image")) {
    await api("PUT", "/collections/posts", { ...posts, fields: [...posts.fields, { name: "image", kind: "text", required: false }] });
  }
  if (id && id !== "page") return edit(admin, id === "new" ? null : await api("GET", `${RECORDS}/${encodeURIComponent(id)}`));
  await list(admin, Number(page) || 1);
}

async function list({ view, el, api }, page) {
  const { items, total } = await api("GET", `${RECORDS}?page=${page}`);
  const date = (at) => new Date(at).toLocaleDateString(undefined, { dateStyle: "medium" });
  view.replaceChildren(el("h1", { textContent: title }),
    el("p", {}, el("a", { href: "#x/blog/new", textContent: "Write a new post" })),
    total ? el("ul", { className: "list" }, ...items.map((p) => el("li", {},
      el("a", { href: `#x/blog/${p.id}`, textContent: p.title }),
      el("span", { className: "muted", textContent: `${p.published ? "Published" : "Draft"}, ${date(p.created)}` }),
      p.published ? el("a", { href: `/blog/${p.slug ?? p.id}`, target: "_blank", textContent: "View" }) : null)))
      : el("p", { className: "muted", textContent: "No posts yet." }),
    el("div", { className: "row" },
      page > 1 ? el("a", { href: `#x/blog/page/${page - 1}`, textContent: "Newer posts" }) : null,
      page * 30 < total ? el("a", { href: `#x/blog/page/${page + 1}`, textContent: "Older posts" }) : null));
}

function edit({ view, el, button, guard, notice, api, imageInput }, post) {
  const image = imageInput("Image, shown above the text (optional)", post?.image);
  const name = el("input", { value: post?.title ?? "", required: true });
  const slug = el("input", { value: post?.slug ?? "", spellcheck: false });
  const summary = el("input", { value: post?.summary ?? "" });
  const body = el("textarea", { value: post?.body ?? "", rows: 18 });
  const published = el("input", { type: "checkbox", checked: post?.published ?? false });
  const form = el("form", { className: "stack", onsubmit: guard(async (e) => {
    e.preventDefault();
    const data = { title: name.value, slug: slug.value, summary: summary.value, body: body.value, image: await image.save(), published: published.checked };
    if (post) await api("PATCH", `${RECORDS}/${post.id}`, data);
    else await api("POST", RECORDS, data);
    notice(data.published ? "Post published." : "Draft saved.");
    location.hash = "x/blog";
  }) },
    el("label", {}, "Title", name),
    el("label", {}, `Address, after ${location.host}/blog/ (leave empty to make it from the title)`, slug),
    el("label", {}, "Summary, shown in the list", summary),
    el("label", {}, "Text. Leave a blank line between paragraphs. A line of its own that starts with ## is a heading. Links: [text](https://…)", body),
    image,
    el("label", { className: "check" }, published, "Published"),
    el("div", { className: "row" }, el("button", { textContent: "Save post" }),
      post ? button("Delete post", async () => {
        if (!confirm(`Delete “${post.title}”? This can’t be undone.`)) return;
        await api("DELETE", `${RECORDS}/${post.id}`);
        notice("Post deleted.");
        location.hash = "x/blog";
      }) : null));
  view.replaceChildren(el("h1", { textContent: post ? "Edit post" : "New post" }),
    el("p", {}, el("a", { href: "#x/blog", textContent: "All posts" })), form);
}
