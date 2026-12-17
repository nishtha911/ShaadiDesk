# Nishtha (P1): web app

Read `00-team-setup.md` first. You own the `web/` folder. It is plain HTML, CSS and JavaScript, so there is nothing to build or install.

**Your AWS part:** Amplify, which hosts your files at a public link.

## Thursday: page with pretend data, then put it online

- [ ] Create `web/config.js`
- [ ] Create `web/index.html`, `web/app.js`, `web/style.css`
- [ ] Test it on your computer
- [ ] Deploy to Amplify

`web/config.js`
```javascript
const API_URL = "";   // Empty means pretend data. Paste Dhruv's API URL here on Friday.
```

`web/index.html`
```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Shaadi Desk</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <h1>Shaadi Desk</h1>
  <p id="status"></p>
  <section>
    <h2>Paste a message</h2>
    <textarea id="text" maxlength="500" rows="3" placeholder="bhaiya 11 baje tak aayenge"></textarea>
    <button id="send">Check message</button>
    <div id="result"></div>
  </section>
  <section><h2>Waiting for you</h2><div id="proposals"></div></section>
  <section><h2>Schedule</h2><div id="schedule"></div></section>
  <script src="config.js"></script>
  <script src="app.js"></script>
</body>
</html>
```

`web/app.js`
```javascript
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
```

`web/style.css`
```css
body { font-family: system-ui, sans-serif; max-width: 40rem; margin: auto; padding: 1rem; }
textarea { width: 100%; box-sizing: border-box; font: inherit; }
button { padding: .6rem 1rem; margin: .3rem .3rem 0 0; }
.card { border: 1px solid #ddd; border-radius: 8px; padding: .8rem; margin: .5rem 0; }
.clash { color: #a00; font-weight: 600; }
.warn { color: #8a5a00; }
```

### Test on your computer
```powershell
python -m http.server 8000 --directory web
```
Open http://localhost:8000. You should see the clash in red. Press `Ctrl+C` to stop.

### Deploy to Amplify
1. In File Explorer, open `web`, select **all files inside it**, right-click and compress to ZIP. Do not zip the folder itself.
2. Sign in to the AWS console and check the region is **Mumbai**.
3. Search for **Amplify** and choose to create an app **without Git** (upload code).
4. Drag in the ZIP, name the app `shaadi-desk`, then **Create and deploy**.
5. Copy the public link and send it to Dhruv and Raj.

To update later, make a new ZIP and use **Deploy updates**.

**Done when:** the public link shows the page on your phone.

## Friday: connect the real API

- [ ] Paste Dhruv's `ApiUrl` into `config.js` (no `/` at the end).
- [ ] Get the coordinator link from Raj. It looks like `https://YOUR-SITE/#token=...`.
- [ ] Deploy again and paste the florist message.

**If something fails:** press `F12`. In **Console**, a "CORS" error means send it to Dhruv. In **Network**, click the red request and send Raj the status number and response.

**Done when:** the pasted message shows the clash from the real system.

## Saturday: make it clear for a stranger

- [ ] Show "Reading message..." while waiting.
- [ ] Put the clash at the top, large and red.
- [ ] Check the vendor and relative links show only what they should.
- [ ] Add a morning briefing card if everything else works.
- [ ] Ask someone outside the team to use it without your help, and fix where they hesitate.

## Sunday

- [ ] Final deploy by 12 noon, then stop changing things.
- [ ] Help Dhruv record the video. Write the README section "How to use it".
