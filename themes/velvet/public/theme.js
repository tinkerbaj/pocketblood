// The picture you click grows into the picture of the product page, in browsers that can do it.
document.addEventListener("click", (e) => {
  const img = e.target.closest?.("a[href^='/shop/']")?.querySelector("img");
  if (img) img.style.viewTransitionName = "product";
});
addEventListener("pageshow", () => { for (const img of document.querySelectorAll("img[style]")) img.style.viewTransitionName = ""; });
