const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
const $ = (id) => document.getElementById(id);

const MOCK = {
  "/schedule": { role: "coordinator",
    events: [{ id: "haldi", title: "Haldi", start: "2026-12-26T10:00" }],
    bookings: [{ id: "florist-haldi", eventId: "haldi", title: "Flowers for haldi",
                 arrival: "2026-12-26T09:00", budget: 15000 }] },
  "/proposals": { proposals: [{ id: "demo", status: "pending", text: "11 baje tak aayenge",
    oldArrival: "2026-12-26T09:00", newArrival: "2026-12-26T11:00",
    clashes: ["Flowers for haldi: ready 90 min after Haldi starts"], replyDraft: "Can you come by 9?" }] },
};

async function api(path, method = "GET", body) {
  if (!API_URL) return MOCK[path] || MOCK["/proposals"].proposals[0];
  const res = await fetch(API_URL + path, {
    method,
    headers: { "content-type": "application/json", "x-role-token": token },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.message || "Request failed");
  return data;
}

// Always use textContent: vendor messages must never be run as HTML.
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

const time = (iso) => iso ? iso.slice(11, 16) : "";

function card(p, withButtons) {
  const box = el("div", "", "card");
  box.append(el("p", `"${p.text}"`));
  if (p.question) box.append(el("p", "Question: " + p.question, "warn"));
  if (p.newArrival) box.append(el("p", `${time(p.oldArrival)} to ${time(p.newArrival)}`));
  (p.clashes || []).forEach((c) => box.append(el("p", c, "clash")));
  if (p.replyDraft) box.append(el("p", "Draft reply: " + p.replyDraft));
  if (withButtons && p.status === "pending") {
    for (const action of ["approve", "reject"]) {
      const button = el("button", action);
      button.onclick = async () => {
        button.disabled = true;
        await run(() => api(`/proposals/${p.id}/${action}`, "POST"));
        setTimeout(load, 2000);
      };
      box.append(button);
    }
  }
  return box;
}

async function run(work) {
  try { $("status").textContent = ""; return await work(); }
  catch (error) { $("status").textContent = error.message; }
}

async function load() {
  const data = await run(() => api("/schedule"));
  if (!data) return;
  $("schedule").replaceChildren(...data.events.flatMap((e) => [
    el("h3", `${e.title} at ${time(e.start)}`),
    ...data.bookings.filter((b) => b.eventId === e.id).map((b) =>
      el("p", `${b.title}: arrives ${time(b.arrival)}` + (b.budget ? ` (Rs ${b.budget})` : ""))),
  ]));
  if (data.role === "coordinator") {
    const list = (await run(() => api("/proposals"))) || { proposals: [] };
    $("proposals").replaceChildren(...list.proposals
      .filter((p) => p.status === "pending").map((p) => card(p, true)));
  } else {
    $("proposals").parentElement.hidden = true;
  }
  $("send").parentElement.hidden = data.role === "relative";
}

$("send").onclick = async () => {
  const text = $("text").value.trim();
  if (!text) return;
  $("send").disabled = true;
  const proposal = await run(() => api("/messages", "POST", { text }));
  $("send").disabled = false;
  if (proposal) {
    $("result").replaceChildren(card(proposal, false));
    setTimeout(load, 2000);
  }
};

window.addEventListener("hashchange", () => location.reload());
load();
if (API_URL) setInterval(load, 10000);  // picks up messages sent by vendors
