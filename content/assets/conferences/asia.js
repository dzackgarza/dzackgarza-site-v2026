const panel = document.querySelector("#asia-conferences");
const status = document.querySelector("#asia-conferences-status");
const list = document.querySelector("#asia-conferences-events");
let rendered = false;

const isoDate = /^\d{4}-\d{2}-\d{2}$/u;
const localToday = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(new Date());

async function snapshot(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-cache" });
  if (!response.ok) throw new Error(`Conference feed: HTTP ${response.status}`);
  const data = await response.json();
  if (!isoDate.test(data.checked) || !Array.isArray(data.events) || !data.events.every((event) =>
    event && typeof event.title === "string" && typeof event.venue === "string" &&
    typeof event.dates === "string" && isoDate.test(event.end) &&
    (event.url === null || (typeof event.url === "string" && /^https?:\/\//iu.test(event.url))))) {
    throw new Error("Invalid conference feed");
  }
  return data;
}

function show(data, fallback) {
  const items = data.events.filter((event) => event.end >= localToday).map((event) => {
    const item = document.createElement("li");
    const title = document.createElement(event.url ? "a" : "strong");
    title.textContent = event.title;
    if (event.url) title.href = event.url;
    item.append(title, document.createTextNode(` · ${event.dates} · ${event.venue}`));
    return item;
  });
  list.replaceChildren(...items);
  rendered = true;
  const basis = fallback ? "Saved snapshot" : "Source last checked";
  status.textContent = `${basis}: ${data.checked}.${items.length ? "" : " No upcoming or ongoing events in this snapshot."}`;
}

snapshot(panel.dataset.fallback)
  .then((data) => show(data, true))
  .catch(() => { status.textContent = "Saved snapshot unavailable. Checking the latest feed…"; })
  .then(() => snapshot(panel.dataset.current))
  .then((data) => show(data, false))
  .catch(() => {
    if (!rendered) status.textContent = "The conference feed is unavailable. See the source calendar above.";
  });
