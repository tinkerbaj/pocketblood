// Applies theme changes to an open page: a new stylesheet, or a reload if the HTML changed.
// A browser allows six connections to a site, so all open tabs share one stream: the tab that
// holds the lock listens and tells the others, and when it closes the next one takes over.
const tabs = new BroadcastChannel("theme");
tabs.onmessage = apply;

function listen() {
  new EventSource("/api/realtime?topics=_theme").addEventListener("theme", () => {
    tabs.postMessage("theme");
    apply();
  });
}
// Browsers offer locks only on HTTPS and localhost. Elsewhere each tab listens for itself.
if (navigator.locks) navigator.locks.request("theme-stream", () => { listen(); return new Promise(() => {}); });
else listen();

function apply() {
  if (!location.pathname.startsWith("/_/")) return location.reload();
  const old = document.querySelector("link[data-theme]");
  const next = old.cloneNode();
  next.href = "/_/theme.css?" + Date.now();
  next.onload = () => old.remove();
  old.after(next);
}
