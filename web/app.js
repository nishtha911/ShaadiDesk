const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
const ENABLE_DAY2_ROUTES = false;
const $ = (id) => document.getElementById(id);
const isMock = !API_URL;

const freshSchedule = () => ({
  role: "coordinator",
  events: [{ id: "haldi", title: "Haldi", start: "2026-12-26T10:00" }],
  bookings: [
    { id: "florist-haldi", eventId: "haldi", vendorId: "florist", title: "Flowers for haldi", arrival: "2026-12-26T09:00", setupMinutes: 30, budget: 15000 },
    { id: "caterer-haldi", eventId: "haldi", vendorId: "caterer", title: "Breakfast and snacks", arrival: "2026-12-26T08:00", setupMinutes: 90, budget: 40000 },
    { id: "photographer-haldi", eventId: "haldi", vendorId: "photographer", title: "Photography", arrival: "2026-12-26T09:30", setupMinutes: 15, budget: 25000 },
  ],
});
const demoProposal = () => ({
  id: "demo", status: "pending", text: "bhaiya 11 baje tak aayenge", bookingId: "florist-haldi",
  oldArrival: "2026-12-26T09:00", newArrival: "2026-12-26T11:00",
  clashes: ["Flowers for haldi: ready 90 min after Haldi starts"],
  question: null, replyDraft: "Thanks for letting us know. Could you please arrive by 9:00 so the flowers are ready before the Haldi starts at 10:00?",
});
let mock = { schedule: freshSchedule(), proposals: [demoProposal()], lastDecision: "" };
let currentRole = "coordinator";
let currentState = "clash";
let activeSchedule = freshSchedule();

async function api(path, method = "GET", body) {
  if (!API_URL) {
    if (path === "/schedule") {
      const bookings = currentRole === "vendor"
        ? mock.schedule.bookings.filter((booking) => booking.vendorId === "florist")
        : mock.schedule.bookings;
      return {
        ...mock.schedule,
        role: currentRole,
        bookings: bookings.map((booking) => {
          const copy = { ...booking };
          if (currentRole !== "coordinator") delete copy.budget;
          return copy;
        }),
      };
    }
    if (path === "/proposals") return { proposals: mock.proposals };
    if (path === "/messages" && method === "POST") return makeMockProposal(body.text);
    const match = path.match(/^\/proposals\/([^/]+)\/(approve|reject)$/);
    if (match && method === "POST") return decideMock(match[1], match[2]);
    throw new Error("That demo action isn’t available.");
  }
  const res = await fetch(API_URL + path, {
    method,
    headers: { "content-type": "application/json", "x-role-token": token },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data.error || data.message || `Request failed (${res.status})`);
  return data;
}

// All message and API supplied text is inserted as text, never parsed as HTML.
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (cls) node.className = cls;
  return node;
}
const time = (iso) => iso ? iso.slice(11, 16) : "—";
const bookingById = (id) => activeSchedule.bookings.find((b) => b.id === id) || mock.schedule.bookings.find((b) => b.id === id);

function makeMockProposal(text) {
  const isUnclear = /thoda|later|late|baad|dekhenge/i.test(text) && !/\d/.test(text);
  if (isUnclear) return {
    id: `q-${Date.now()}`, status: "question", text, bookingId: null,
    oldArrival: null, newArrival: null, clashes: [],
    question: "What time should we expect you, and which booking is this about?",
    replyDraft: "Thanks for the update. Could you share your expected arrival time?",
  };
  const proposal = { ...demoProposal(), id: `p-${Date.now()}`, text: text || demoProposal().text };
  return proposal;
}

function decideMock(id, action) {
  const proposal = mock.proposals.find((item) => item.id === id) || (id === "demo" ? demoProposal() : null);
  if (!proposal || proposal.status !== "pending") throw new Error("This change has already been decided.");
  proposal.status = action === "approve" ? "approved" : "rejected";
  mock.lastDecision = proposal.status;
  currentState = proposal.status === "approved" ? "approved" : "decided";
  if (proposal.status === "approved") {
    const booking = mock.schedule.bookings.find((b) => b.id === proposal.bookingId);
    if (booking) booking.arrival = proposal.newArrival;
  }
  mock.proposals = mock.proposals.filter((item) => item.id !== id);
  return { ok: true };
}

function clearStatus() {
  $("status").hidden = true;
  $("status").textContent = "";
}
function setStatus(message) {
  const status = $("status");
  status.textContent = message;
  status.hidden = false;
}
function isPrivateLinkError(error) {
  return /private link|unauthorized|token|401|403/i.test(error.message);
}
async function run(work) {
  try { clearStatus(); return await work(); }
  catch (error) {
    if (isPrivateLinkError(error)) showPrivateState();
    else setStatus(error.message || "Something went wrong. Please try again.");
    return null;
  }
}

function makeTimeline(data) {
  const root = $("schedule");
  const rows = [];
  for (const event of data.events || []) {
    rows.push({ time: event.start, title: event.title, detail: "The ceremony begins", event: true });
    for (const booking of (data.bookings || []).filter((item) => item.eventId === event.id)) {
      rows.push({ time: booking.arrival, title: booking.title, detail: "Vendor arrival", booking, event: false });
    }
  }
  rows.sort((a, b) => (a.time || "").localeCompare(b.time || "") || Number(b.event) - Number(a.event));
  if (!rows.length) {
    root.replaceChildren(emptyCard("No timings added yet", "The day plan will appear here when it’s ready."));
    return;
  }
  root.replaceChildren(...rows.map((row) => {
    const changed = row.booking && mock.lastDecision === "approved" && row.booking.arrival === "2026-12-26T11:00";
    const line = el("div", undefined, `timeline-row${changed ? " is-changed" : ""}`);
    line.append(el("time", time(row.time), "timeline-time"));
    line.append(el("span", undefined, `timeline-marker${row.event ? " is-event" : ""}${row.booking && row.booking.arrival > "2026-12-26T10:00" ? " is-alert" : ""}`));
    const content = el("div", undefined, "timeline-content");
    const title = el("h3", undefined);
    title.append(document.createTextNode(row.title));
    if (changed) title.append(el("span", "TIME UPDATED", "changed-chip"));
    content.append(title);
    content.append(el("p", row.detail));
    if (row.booking && data.role === "coordinator" && row.booking.budget !== undefined) {
      content.append(el("span", `Budget · Rs ${Number(row.booking.budget).toLocaleString("en-IN")}`, "timeline-budget"));
    }
    line.append(content);
    return line;
  }));
}

function emptyCard(title, description) {
  const box = el("div", undefined, "empty-card");
  box.append(el("strong", title), el("p", description));
  return box;
}

function proposalCard(proposal, canDecide = true) {
  if (proposal.status === "question" || proposal.question) {
    const box = el("article", undefined, "question-card");
    box.append(el("h3", "We need one more detail"));
    box.append(el("p", "No change has been suggested yet. We won’t guess the timing."));
    box.append(el("p", `Vendor message: “${proposal.text || ""}”`, "message-quote"));
    box.append(el("p", `Question to send: ${proposal.question || "What time should we expect you?"}`, "question-prompt"));
    if (proposal.replyDraft) box.append(el("p", `Draft reply: ${proposal.replyDraft}`));
    return box;
  }
  const card = el("article", undefined, `proposal-card${proposal.clashes?.length ? " is-clash" : ""}`);
  const top = el("div", undefined, "proposal-topline");
  const alert = el("span", undefined, "alert-label");
  alert.append(el("span", "!", "alert-symbol"), el("span", proposal.clashes?.length ? "TIMING CLASH · REVIEW BEFORE APPROVING" : "TIMING CHANGE · YOUR APPROVAL NEEDED"));
  top.append(alert, el("span", "Pending approval", "proposal-status"));
  card.append(top);
  const body = el("div", undefined, "proposal-body");
  const booking = bookingById(proposal.bookingId) || { title: "Vendor booking" };
  const event = activeSchedule.events.find((item) => item.id === booking.eventId);
  const titleRow = el("div", undefined, "proposal-title-row");
  titleRow.append(el("h3", booking.title));
  if (event) titleRow.append(el("span", `For ${event.title}`, "event-chip"));
  body.append(titleRow);
  body.append(el("p", "Requested arrival time", "proposal-subtitle"));
  const compare = el("div", undefined, "change-compare");
  const oldSide = el("div", undefined, "time-side");
  oldSide.append(el("small", "Booked arrival"), el("strong", time(proposal.oldArrival)));
  const newSide = el("div", undefined, "time-side new");
  newSide.append(el("small", "Requested arrival"), el("strong", time(proposal.newArrival)));
  compare.append(oldSide, el("span", "→", "change-arrow"), newSide);
  body.append(compare);
  if (proposal.clashes?.length) {
    const impact = el("div", undefined, "impact-strip");
    impact.append(el("span", "!", "impact-icon"));
    const impactCopy = el("div", undefined, "impact-copy");
    impactCopy.append(el("strong", event ? `${event.title} starts at ${time(event.start)}` : "This change affects the schedule"));
    impactCopy.append(el("span", proposal.clashes[0]));
    impact.append(impactCopy);
    body.append(impact);
  }
  const source = el("p", undefined, "source-message");
  source.append(el("strong", "Original message · "), document.createTextNode(`“${proposal.text || ""}”`));
  body.append(source);
  if (proposal.replyDraft) {
    const reply = el("div", undefined, "reply-row");
    const copy = el("div", undefined, "reply-copy");
    copy.append(el("strong", "Reply draft"), el("p", proposal.replyDraft));
    const copyButton = el("button", "Copy reply", "copy-button");
    copyButton.type = "button";
    copyButton.onclick = async () => {
      try {
        await navigator.clipboard.writeText(proposal.replyDraft);
        copyButton.textContent = "Copied";
      } catch { copyButton.textContent = "Select and copy"; }
    };
    reply.append(copy, copyButton);
    body.append(reply);
  }
  if (canDecide && proposal.status === "pending") {
    const actions = el("div", undefined, "proposal-actions");
    for (const [action, label, cls] of [["reject", "Reject change", "button button-danger"], ["approve", "Approve change", "button button-primary"]]) {
      const button = el("button", label, cls);
      button.type = "button";
      button.onclick = async () => {
        button.disabled = true;
        const outcome = await run(() => api(`/proposals/${proposal.id}/${action}`, "POST"));
        if (!outcome) { button.disabled = false; return; }
        if (isMock) $("state-select").value = currentState;
        await load();
      };
      actions.append(button);
    }
    body.append(actions);
  }
  card.append(body);
  return card;
}

function applyDemoState() {
  mock = { schedule: freshSchedule(), proposals: [demoProposal()], lastDecision: "" };
  if (currentState === "empty") mock.proposals = [];
  if (currentState === "question") mock.proposals = [{
    id: "question", status: "question", text: "thoda late hoga", bookingId: null,
    question: "What time should we expect you, and which booking is this about?",
    replyDraft: "Thanks for the update. Could you share your expected arrival time?",
  }];
  if (currentState === "decided") {
    mock.proposals = [];
    mock.lastDecision = "rejected";
  }
  if (currentState === "approved") {
    const florist = mock.schedule.bookings.find((b) => b.id === "florist-haldi");
    florist.arrival = "2026-12-26T11:00";
    mock.proposals = [];
    mock.lastDecision = "approved";
  }
}

function showPrivateState() {
  $("app-content").hidden = true;
  $("private-state").hidden = false;
  $("role-label").textContent = "Private link";
  clearStatus();
}

function renderDemoControls() {
  $("demo-controls").hidden = !isMock;
  if (!isMock) return;
  $("role-select").value = currentRole;
  $("state-select").value = currentState;
  $("role-select").onchange = async (event) => { currentRole = event.target.value; await load(); };
  $("state-select").onchange = async (event) => { currentState = event.target.value; applyDemoState(); await load(); };
}

async function load() {
  renderDemoControls();
  $("private-state").hidden = true;
  $("app-content").hidden = false;
  if (isMock) {
    if (currentState === "private") { showPrivateState(); return; }
    if (currentState === "error") { setStatus("We couldn’t load the wedding plan. Check your connection and try again."); }
    if (currentState === "loading") {
      $("result").replaceChildren(loadingCard("Reading message…"));
    } else {
      $("result").replaceChildren();
    }
    mock.schedule.role = currentRole;
  }
  $("role-label").textContent = currentRoleLabel();
  const data = await run(() => api("/schedule"));
  if (!data) return;
  activeSchedule = data;
  if (!isMock) currentRole = data.role;
  $("app-content").className = `role-${data.role}`;
  $("role-label").textContent = currentRoleLabel(data.role);
  const coordinator = data.role === "coordinator";
  const vendor = data.role === "vendor";
  $("message-section").hidden = data.role === "relative" || (vendor && !isMock && !ENABLE_DAY2_ROUTES);
  $("decision-section").hidden = !coordinator;
  $("message-section").parentElement.querySelector(".privacy-note").hidden = !coordinator;
  if (vendor) {
    $("message-title").textContent = "Send a timing update";
    $("message-input").placeholder = "e.g. I’ll reach by 9:30";
    $("send").lastChild.textContent = "→";
    $("send").firstChild.textContent = "Send update";
    $("message-section").querySelector(".panel-intro").textContent = "Tell the coordinator when you expect to arrive.";
  } else {
    $("message-title").textContent = "Check a vendor’s timing";
    $("message-input").placeholder = "e.g. bhaiya 11 baje tak aayenge";
    $("send").firstChild.textContent = "Check timing";
    $("message-section").querySelector(".panel-intro").textContent = "Paste the vendor’s message. We’ll compare it with the schedule.";
  }
  $("timeline-title").textContent = vendor ? "Your bookings" : "Day schedule";
  if (!isMock && coordinator && ENABLE_DAY2_ROUTES) {
    const list = await run(() => api("/proposals"));
    if (!list) return;
    renderProposals(list.proposals || [], true);
  } else if (isMock) {
    renderProposals(mock.proposals, coordinator);
  } else if (coordinator) {
    renderProposals([], true);
  }
  makeTimeline(data);
  if (isMock && currentState === "loading") {
    $("message-section").hidden = false;
    $("result").replaceChildren(loadingCard("Reading message…"));
  }
  if (currentState === "error" && isMock) setStatus("We couldn’t load the wedding plan. Check your connection and try again.");
}

function currentRoleLabel(role = currentRole) {
  if (role === "vendor") return isMock ? "Florist" : "Vendor";
  return role === "relative" ? "Relative" : "Coordinator";
}

function renderProposals(proposals, coordinator) {
  const root = $("proposals");
  const open = proposals.filter((p) => p.status === "pending" || p.status === "new" || p.status === "question");
  $("pending-count").textContent = String(open.length);
  if (!open.length) {
    let title = "All caught up";
    let desc = "There are no timing changes waiting for your decision.";
    if (currentState === "decided") { title = "This change was already decided"; desc = "It can’t be approved again. The schedule still shows the booked timing."; }
    if (currentState === "approved") { title = "Change approved"; desc = "The florist’s arrival is now 11:00. The schedule below is updated."; }
    root.replaceChildren(emptyCard(title, desc));
  } else {
    root.replaceChildren(...open.map((p) => proposalCard(p, coordinator && p.status !== "question")));
  }
}

function loadingCard(label) {
  const card = el("div", undefined, "is-loading");
  card.setAttribute("role", "status");
  card.append(el("span", undefined, "spinner"), el("span", label));
  return card;
}

$("send").onclick = async () => {
  const input = $("message-input");
  const text = input.value.trim();
  if (!text) { input.focus(); input.setCustomValidity("Paste a vendor message first."); input.reportValidity(); input.setCustomValidity(""); return; }
  if (!isMock && !ENABLE_DAY2_ROUTES) {
    setStatus("Message checking is not connected yet. The live schedule is available while the message routes are being built.");
    return;
  }
  const send = $("send");
  send.disabled = true;
  $("result").replaceChildren(loadingCard("Reading message…"));
  const proposal = await run(async () => {
    if (isMock) {
      await new Promise((resolve) => setTimeout(resolve, 650));
    }
    return api("/messages", "POST", { text });
  });
  send.disabled = false;
  if (!proposal) { $("result").replaceChildren(); return; }
  if (isMock) {
    mock.proposals = proposal.status === "question" ? [proposal] : [proposal, ...mock.proposals.filter((p) => p.id !== proposal.id)];
    currentState = proposal.status === "question" ? "question" : "clash";
    $("state-select").value = currentState;
  }
  $("result").replaceChildren(proposalCard(proposal, false));
  $("message-input").value = "";
  if (isMock && proposal.status !== "question") mock.proposals = [proposal];
  if (isMock) {
    $("decision-section").hidden = currentRole !== "coordinator";
    renderProposals(mock.proposals, currentRole === "coordinator");
    makeTimeline(await api("/schedule"));
  } else {
    await load();
  }
};

$("message-input").addEventListener("input", (event) => {
  $("character-count").textContent = `${event.target.value.length} / 500`;
});

if (isMock) {
  $("demo-controls").hidden = false;
  applyDemoState();
  renderDemoControls();
  $("role-select").onchange = async (event) => {
    currentRole = event.target.value;
    await load();
  };
  $("state-select").onchange = async (event) => {
    currentState = event.target.value;
    applyDemoState();
    await load();
  };
  load();
} else if (!token) {
  showPrivateState();
} else {
  load();
}
window.addEventListener("hashchange", () => location.reload());
if (API_URL) setInterval(load, 10000);
