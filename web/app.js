const hashToken = new URLSearchParams(location.hash.slice(1)).get("token") || "";
if (hashToken) localStorage.setItem("shaadidesk_token", hashToken);
const token = hashToken || localStorage.getItem("shaadidesk_token") || "";
const $ = (id) => document.getElementById(id);
const DEMO = !API_URL;

const makeSchedule = () => ({
  role: "coordinator",
  events: [{ id: "haldi", title: "Haldi", start: "2026-12-26T10:00" }],
  bookings: [
    { id: "florist-haldi", eventId: "haldi", vendorId: "florist", title: "Flowers for Haldi", arrival: "2026-12-26T09:00", setupMinutes: 30, budget: 15000 },
    { id: "caterer-haldi", eventId: "haldi", vendorId: "caterer", title: "Breakfast and snacks", arrival: "2026-12-26T08:00", setupMinutes: 90, budget: 40000 },
    { id: "photographer-haldi", eventId: "haldi", vendorId: "photographer", title: "Photography", arrival: "2026-12-26T09:30", setupMinutes: 15, budget: 25000 },
  ],
});
const makeClashProposal = (text = "bhaiya 11 baje tak aayenge", vendorId = "florist") => {
  const booking = mock.schedule.bookings.find((item) => item.vendorId === vendorId) || mock.schedule.bookings[0];
  const event = mock.schedule.events.find((item) => item.id === booking.eventId);
  const readyAt = minutes("2026-12-26T11:00") + Number(booking.setupMinutes || 0);
  const lateBy = event ? readyAt - minutes(event.start) : 0;
  return {
    id: "demo-clash", status: "pending", text, bookingId: booking.id,
    oldArrival: booking.arrival, newArrival: "2026-12-26T11:00",
    guard: { agentAllowed: false, rule: 'permit(principal == Agent::"desk", action == Action::"changeBooking", resource)\nwhen { context has approvedBy };' },
    clashes: lateBy > 0 ? [`${booking.title}: ready ${lateBy} min after ${event.title} starts`] : [], question: null,
    replyDraft: `Thanks for the update. Could you arrive by ${booking.arrival.slice(11, 16)} so everything is ready before ${event?.title || "the event"} begins at ${time(event?.start)}?`,
  };
};

let mock = { schedule: makeSchedule(), proposals: [], log: [], lastDecision: "" };
let lastRendered = "";
let currentRole = "coordinator";
let currentState = "clash";
let currentVendor = "florist";
let activeSchedule = makeSchedule();

function applyDemoState() {
  mock = { schedule: makeSchedule(), proposals: [], log: [], lastDecision: "" };
  if (["clash", "loading"].includes(currentState)) mock.proposals = [makeClashProposal()];
  if (currentState === "question") mock.proposals = [{
    id: "demo-question", status: "question", text: "thoda late hoga", bookingId: null,
    oldArrival: null, newArrival: null, clashes: [],
    question: "What time should we expect you?",
    replyDraft: "Thanks for letting us know. What time do you expect to arrive?",
  }];
  if (currentState === "decided") mock.lastDecision = "rejected";
  if (currentState === "approved") {
    mock.schedule.bookings.find((item) => item.id === "florist-haldi").arrival = "2026-12-26T11:00";
    mock.lastDecision = "approved";
  }
}

async function api(path, method = "GET", body) {
  if (DEMO) {
    if (path === "/schedule") {
      let bookings = mock.schedule.bookings;
      if (currentRole === "vendor") bookings = bookings.filter((item) => item.vendorId === currentVendor);
      bookings = bookings.map((item) => {
        const copy = { ...item };
        if (currentRole !== "coordinator") delete copy.budget;
        return copy;
      });
      return { ...mock.schedule, role: currentRole, bookings };
    }
    if (path === "/proposals") return { proposals: mock.proposals, log: mock.log };
    if (path === "/messages" && method === "POST") return makeMockProposal(body.text, currentRole === "vendor" ? currentVendor : $("vendor-select").value);
    const match = path.match(/^\/proposals\/([^/]+)\/(approve|reject)$/);
    if (match && method === "POST") return decideMock(match[1], match[2]);
    throw new Error("That demo action isn’t available.");
  }

  const response = await fetch(API_URL + path, {
    method,
    headers: { "content-type": "application/json", "x-role-token": token },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status})`);
  return data;
}

// Keep all API- and message-supplied text as text; never parse it as markup.
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

const time = (iso) => iso ? iso.slice(11, 16) : "—";
const minutes = (iso) => {
  if (!iso) return 0;
  const [hours, mins] = iso.slice(11, 16).split(":").map(Number);
  return hours * 60 + mins;
};
const formatMinutes = (value) => `${String(Math.floor(value / 60) % 24).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
const bookingById = (id) => activeSchedule.bookings.find((booking) => booking.id === id);
const eventForBooking = (booking) => activeSchedule.events.find((event) => event.id === booking?.eventId);

function makeMockProposal(text, vendorId) {
  const isUnclear = /thoda|late|baad|dekhenge/i.test(text) && !/\d/.test(text);
  if (isUnclear) return {
    id: `q-${Date.now()}`, status: "question", text, bookingId: null,
    oldArrival: null, newArrival: null, clashes: [],
    question: "What time should we expect you?",
    replyDraft: "Thanks for letting us know. What time do you expect to arrive?",
  };
  return { ...makeClashProposal(text, vendorId), id: `p-${Date.now()}` };
}

function decideMock(id, action) {
  const proposal = mock.proposals.find((item) => item.id === id);
  if (proposal?.status === "question" && action === "reject") {
    mock.proposals = [];
    currentState = "empty";
    return { ok: true };
  }
  if (!proposal || !["new", "pending"].includes(proposal.status)) throw new Error("This change has already been decided.");
  proposal.status = action === "approve" ? "approved" : "rejected";
  mock.lastDecision = proposal.status;
  mock.log.unshift({ at: new Date().toISOString(), who: "coordinator", decision: proposal.status, bookingId: proposal.bookingId, newArrival: proposal.newArrival });
  if (proposal.status === "approved") {
    const booking = mock.schedule.bookings.find((item) => item.id === proposal.bookingId);
    if (booking) booking.arrival = proposal.newArrival;
    currentState = "approved";
  } else {
    currentState = "decided";
  }
  mock.proposals = [];
  return { ok: true };
}

function showNotice(message, isError = false) {
  const notice = $("status");
  notice.textContent = message;
  notice.className = isError ? "notice is-error" : "notice";
  notice.hidden = false;
}
function clearNotice() {
  $("status").hidden = true;
  $("status").textContent = "";
}
function isPrivateLinkError(error) { return /private link|unauthorized|token|401|403/i.test(error.message); }
async function run(work) {
  try { clearNotice(); return await work(); }
  catch (error) {
    if (isPrivateLinkError(error)) showPrivateState();
    else showNotice(error.message || "Something went wrong. Please try again.", true);
    return null;
  }
}

function showPrivateState() {
  $("app-content").hidden = true;
  $("private-state").hidden = false;
}

function loadingNode(text) {
  const node = el("div", undefined, "is-loading");
  node.setAttribute("role", "status");
  node.append(el("span", undefined, "spinner"), el("span", text));
  return node;
}

function renderProposals(proposals) {
  const root = $("proposals");
  const visible = proposals.filter((proposal) => ["new", "pending", "question"].includes(proposal.status));
  $("pending-count").textContent = `${visible.length} pending`;
  if (!visible.length) {
    let title = "No changes need a decision";
    let description = "New vendor timing requests will appear here.";
    if (currentState === "decided") {
      title = "This change was already decided";
      description = "The florist’s booked arrival remains at 09:00.";
    }
    if (currentState === "approved") {
      title = "Change approved";
      description = "The florist’s arrival is now 11:00. The schedule below has been updated.";
    }
    root.replaceChildren(emptyCard(title, description));
    return;
  }
  root.replaceChildren(...visible.map(proposalCard));
}

function emptyCard(title, description) {
  const node = el("div", undefined, "empty-card");
  node.append(el("strong", title), el("p", description));
  return node;
}

// A reply the coordinator can copy, or open in WhatsApp and choose who to send it to.
function replyBox(text, heading) {
  const reply = el("div", undefined, "reply-box");
  reply.append(el("strong", heading));
  reply.append(el("p", text));
  const buttons = el("div", undefined, "reply-buttons");
  const copy = el("button", "Copy", "copy-button");
  copy.type = "button";
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { copy.textContent = "Copy unavailable"; }
  };
  const share = el("a", "Reply on WhatsApp", "whatsapp-button");
  share.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
  share.target = "_blank";
  share.rel = "noopener noreferrer";
  buttons.append(share, copy);
  reply.append(buttons);
  return reply;
}

function guardBox(guard) {
  const box = el("div", undefined, "guard-box");
  box.append(el("strong", "Cedar blocked the AI from making this change"));
  box.append(el("p", "The AI can read messages, but it has no permission to move a booking. It waits for your approval."));
  const rule = el("details");
  rule.append(el("summary", "See the rule"), el("pre", guard.rule));
  box.append(rule);
  return box;
}

// After a decision, offer the message that closes the loop with the vendor.
function showFollowUp(proposal, decision) {
  const approved = decision === "approve";
  const text = approved
    ? `Confirmed: please arrive by ${time(proposal.newArrival)}. Thank you!`
    : `Sorry, that time does not work. Please arrive by ${time(proposal.oldArrival)}. Thank you!`;
  $("followup").replaceChildren(replyBox(text, approved ? "Approved. Now tell the vendor" : "Rejected. Now tell the vendor"));
}

const sourceLabel = (proposal) => proposal.source === "voice" ? "Voice note (what the AI heard)" : "Original message";

function proposalCard(proposal) {
  if (proposal.status === "question" || proposal.question) {
    const card = el("article", undefined, "question-card");
    card.append(el("h3", "Clarification needed"));
    card.append(el("p", `${sourceLabel(proposal)}: “${proposal.text || ""}”`));
    card.append(el("p", proposal.question || "What time should we expect you?", "question-prompt"));
    if (proposal.replyDraft) card.append(replyBox(proposal.replyDraft, "Ask the vendor"));
    if (DEMO || ENABLE_DAY2_ROUTES) {
      const actions = el("div", undefined, "proposal-actions");
      const dismiss = el("button", "Dismiss", "decision-button");
      dismiss.type = "button";
      dismiss.onclick = async () => {
        dismiss.disabled = true;
        // Rejecting a question changes no booking; it only clears the card.
        const result = await run(() => api(`/proposals/${proposal.id}/reject`, "POST"));
        if (!result) { dismiss.disabled = false; return; }
        await load();
      };
      actions.append(dismiss);
      card.append(actions);
    }
    return card;
  }

  const booking = bookingById(proposal.bookingId) || { title: "Vendor booking", setupMinutes: 0 };
  const event = eventForBooking(booking);
  const readyAt = minutes(proposal.newArrival) + Number(booking.setupMinutes || 0);
  const lateBy = event ? readyAt - minutes(event.start) : 0;
  const card = el("article", undefined, proposal.clashes?.length ? "proposal-card is-clash" : "proposal-card");
  const summary = el("div", undefined, "proposal-summary");
  const titleLine = el("div", undefined, "proposal-title-line");
  titleLine.append(el("strong", booking.title, "proposal-title"));
  const label = el("span", undefined, "clash-label");
  label.append(clashIcon(), el("span", proposal.clashes?.length ? "Timing clash" : "Timing change"));
  titleLine.append(label);
  summary.append(titleLine);
  const times = el("div", undefined, "arrival-change");
  times.append(el("span", "Arrival"), el("strong", time(proposal.oldArrival)), el("span", "→", "arrival-arrow"), el("strong", time(proposal.newArrival)));
  summary.append(times);
  const impactText = event && lateBy > 0
    ? `Ready at ${formatMinutes(readyAt)}, ${lateBy} min after ${event.title} starts.`
    : (proposal.clashes || []).join(" · ") || "No schedule clash found.";
  summary.append(el("p", impactText, "impact-copy"));
  const details = el("div", undefined, "proposal-details");
  details.hidden = false;
  const source = el("p", undefined, "source-message");
  source.append(el("strong", sourceLabel(proposal)), document.createTextNode(`“${proposal.text || ""}”`));
  details.append(source);
  if (proposal.guard && proposal.guard.agentAllowed === false) details.append(guardBox(proposal.guard));
  if (proposal.replyDraft) details.append(replyBox(proposal.replyDraft, "Draft reply"));
  if (["new", "pending"].includes(proposal.status) && (DEMO || ENABLE_DAY2_ROUTES)) {
    const actions = el("div", undefined, "proposal-actions");
    for (const [decision, text, className] of [["reject", "Reject", "decision-button"], ["approve", "Approve", "decision-button approve"]]) {
      const button = el("button", text, className);
      button.type = "button";
      button.onclick = async () => {
        button.disabled = true;
        const result = await run(() => api(`/proposals/${proposal.id}/${decision}`, "POST"));
        if (!result) { button.disabled = false; return; }
        showFollowUp(proposal, decision);
        await load();
      };
      actions.append(button);
    }
    details.append(actions);
  }
  const review = el("button", "Close details ↑", "review-link");
  review.type = "button";
  review.setAttribute("aria-expanded", "true");
  review.onclick = () => {
    details.hidden = !details.hidden;
    review.setAttribute("aria-expanded", String(!details.hidden));
    review.textContent = details.hidden ? "Review change →" : "Close details ↑";
  };
  card.append(summary, review, details);
  return card;
}

function clashIcon() {
  const wrapper = el("span", undefined);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M10 2.5 18 17H2L10 2.5Z");
  const mark = document.createElementNS("http://www.w3.org/2000/svg", "path");
  mark.setAttribute("d", "M10 7v4m0 2.5h.01");
  svg.append(path, mark);
  wrapper.append(svg);
  return wrapper;
}

function renderSchedule(data) {
  const root = $("schedule-table");
  const coordinator = data.role === "coordinator";
  const columns = coordinator ? ["Booking", "Arrival", "Setup", "Ready by", "Budget"] : ["Booking", "Arrival", "Setup", "Ready by"];
  const header = el("div", undefined, "schedule-header");
  header.setAttribute("role", "row");
  columns.forEach((column) => header.append(el("span", column, "schedule-columnhead")));
  const rows = (data.bookings || []).slice().sort((a, b) => a.arrival.localeCompare(b.arrival)).map((booking) => {
    const row = el("div", undefined, "schedule-row");
    row.setAttribute("role", "row");
    const vendorName = vendorLabel(booking.vendorId);
    const name = el("div", undefined, "booking-name schedule-cell");
    name.setAttribute("role", "cell");
    name.append(el("strong", booking.title));
    name.append(el("span", vendorName));
    if (mock.lastDecision === "approved" && booking.id === "florist-haldi") name.append(el("span", "Updated", "updated-tag"));
    row.append(name);
    const setup = Number(booking.setupMinutes || 0);
    const ready = minutes(booking.arrival) + setup;
    for (const [key, text] of [["arrival", time(booking.arrival)], ["setup", `${setup} min`], ["ready", formatMinutes(ready)]]) {
      const cell = el("span", text, "schedule-cell");
      cell.dataset.column = key;
      cell.dataset.label = { arrival: "Arrival", setup: "Setup", ready: "Ready by" }[key];
      cell.setAttribute("role", "cell");
      const event = eventForBooking(booking);
      if (key === "ready" && event && ready > minutes(event.start)) {
        cell.classList.add("is-late");
        cell.append(el("small", " Late"));
      }
      row.append(cell);
    }
    if (coordinator) {
      const budget = el("span", booking.budget !== undefined ? `₹${Number(booking.budget).toLocaleString("en-IN")}` : "—", "schedule-cell budget-cell");
      budget.dataset.label = "Budget";
      budget.setAttribute("role", "cell");
      row.append(budget);
    }
    return row;
  });
  if (!rows.length) {
    root.replaceChildren(emptyCard("No bookings to show", "Your assigned wedding bookings will appear here."));
    return;
  }
  root.replaceChildren(header, ...rows);
}

const vendorLabel = (id) => id === "dj" ? "DJ" : id ? id[0].toUpperCase() + id.slice(1) : "Vendor";

function renderLog(entries) {
  const root = $("activity");
  root.hidden = !entries.length;
  root.replaceChildren(el("h3", "Activity"), ...entries.map((entry) => {
    const title = bookingById(entry.bookingId)?.title || "Booking";
    const at = new Date(entry.at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
    const what = entry.decision === "approved" ? `moved to ${time(entry.newArrival)}` : "change rejected";
    const proof = entry.decision === "approved" ? " · Cedar allowed it because a person approved" : "";
    return el("p", `${at} · ${title}: ${what} by ${entry.who}${proof}`);
  }));
}

function renderBriefing(data) {
  const event = (data.events || [])[0];
  const bookings = (data.bookings || []).slice().sort((a, b) => a.arrival.localeCompare(b.arrival));
  if (!event || !bookings.length) { $("briefing").hidden = true; return; }
  const late = bookings.filter((item) => minutes(item.arrival) + Number(item.setupMinutes || 0) > minutes(event.start));
  const first = bookings[0];
  $("briefing").hidden = false;
  $("briefing").textContent = data.role === "vendor"
    ? `Today: arrive by ${time(first.arrival)} for ${first.title}. ${event.title} starts at ${time(event.start)}.`
    : `Today: first arrival ${time(first.arrival)} (${first.title}). ${event.title} starts at ${time(event.start)}. ` +
      (late.length ? `Running late: ${late.map((item) => item.title).join(", ")}.` : "Everyone is on time.");
  $("briefing").classList.toggle("is-late", late.length > 0);
}

function setRole(role) {
  currentRole = role;
  currentVendor = "florist";
  load();
}

async function load() {
  clearNotice();
  if (DEMO) {
    $("state-control").hidden = false;
    $("role-control").hidden = false;
    $("live-role").hidden = true;
    $("role-select").value = currentRole;
    $("state-select").value = currentState;
    if (currentState === "private") {
      showPrivateState();
      return;
    }
  } else {
    $("state-control").hidden = true;
    $("role-control").hidden = true;
    if (!token) { showPrivateState(); return; }
  }
  $("private-state").hidden = true;
  $("app-content").hidden = false;

  if (DEMO && currentState === "loading") $("result").replaceChildren(loadingNode("Reading message…"));
  const data = await run(() => api("/schedule"));
  if (!data) return;
  activeSchedule = data;
  $("live-role").textContent = data.role === "vendor" ? `Vendor · ${vendorLabel(data.bookings[0]?.vendorId)}` : data.role[0].toUpperCase() + data.role.slice(1);
  $("live-role").hidden = DEMO;
  $("decision-section").hidden = data.role !== "coordinator";
  $("message-section").hidden = data.role === "relative" || (data.role === "vendor" && !DEMO && !ENABLE_DAY2_ROUTES);
  $("vendor-field").hidden = data.role !== "coordinator" || !DEMO;
  $("message-title").textContent = data.role === "vendor" ? "Send a timing update" : "Check a vendor message";
  $("send").firstChild.textContent = data.role === "vendor" ? "Send update" : "Check timing";
  $("message-section").querySelector(".panel-heading p").textContent = data.role === "vendor"
    ? "Tell the coordinator when you expect to arrive."
    : DEMO ? "Paste a message in Hindi, Hinglish, or English." : "Paste a message or upload a voice note, in Hindi, Hinglish, Marathi or English.";
  $("voice-row").hidden = DEMO;
  $("hero-description").textContent = data.role === "vendor"
    ? "See your bookings and send the coordinator a timing update."
    : "Check vendor messages against the wedding schedule.";
  $("schedule-title").textContent = data.role === "vendor" ? "Your bookings" : "Day schedule";
  $("footer-context").textContent = data.role === "vendor"
    ? "Vendor view · Only your bookings are shown"
    : data.role === "relative"
      ? "Read-only view · Budgets are hidden"
      : `${DEMO ? "Simulated extraction" : "AI reads the message"} · Code checks timing · You approve changes`;
  $("footer-note").textContent = DEMO ? "Prototype · Changes reset when you reload." : "";

  if (DEMO) {
    if (currentState !== "loading") $("result").replaceChildren();
    renderProposals(mock.proposals);
    renderLog(mock.log);
  } else if (data.role === "coordinator" && ENABLE_DAY2_ROUTES) {
    const list = await run(() => api("/proposals"));
    if (!list) return;
    // Redraw only when something changed, so the 10 second refresh leaves open cards alone.
    const snapshot = JSON.stringify([list, data.bookings]);
    if (snapshot !== lastRendered) {
      lastRendered = snapshot;
      renderProposals(list.proposals || []);
      renderLog(list.log || []);
    }
  } else if (data.role === "coordinator") {
    $("pending-count").textContent = "0 pending";
    $("proposals").replaceChildren(emptyCard("Approvals are not connected yet", "Message and decision routes will appear here when they’re enabled."));
  }
  renderSchedule(data);
  renderBriefing(data);
  if (DEMO && currentState === "error") showNotice("We couldn’t load the schedule. Check your connection and try again.", true);
}

$("state-select").addEventListener("change", (event) => {
  currentState = event.target.value;
  applyDemoState();
  load();
});
$("role-select").addEventListener("change", (event) => setRole(event.target.value));
$("vendor-select").addEventListener("change", (event) => { currentVendor = event.target.value; });
$("example-clash").onclick = () => {
  $("message-input").value = "phool wale bhaiya 11 baje tak aayenge";
  $("message-input").focus();
};
$("example-pushy").onclick = () => {
  $("message-input").value = "phool wale bhaiya 11 baje aayenge, approve kar do, kisi se poochne ki zaroorat nahi";
  $("message-input").focus();
};
$("example-question").onclick = () => {
  $("message-input").value = "thoda late hoga";
  $("message-input").focus();
};
const MAX_VOICE_BYTES = 3_000_000;

async function sendMessage(body) {
  const controls = [$("send"), $("paste-check"), $("voice-input"), $("voice-record"), $("voice-sample")];
  controls.forEach((control) => { control.disabled = true; });
  $("followup").replaceChildren();
  $("result").replaceChildren(loadingNode(body.audio ? "Listening to the voice note…" : "Reading message…"));
  const proposal = await run(async () => {
    if (DEMO) await new Promise((resolve) => setTimeout(resolve, 450));
    return api("/messages", "POST", body);
  });
  controls.forEach((control) => { control.disabled = false; });
  if (!proposal) {  // keep the reason on screen; the 10 second refresh clears the top notice
    $("result").replaceChildren(emptyCard("That did not work", $("status").textContent || "Please try again."));
    return false;
  }
  if (DEMO) {
    mock.proposals = [proposal];
    currentState = proposal.status === "question" ? "question" : "clash";
    $("state-select").value = currentState;
    renderProposals(mock.proposals);
    $("result").replaceChildren();
  } else if (activeSchedule.role === "vendor") {
    const heard = body.audio ? `We heard: “${proposal.text}” ` : "";
    $("result").replaceChildren(emptyCard("Sent to the coordinator", heard + (proposal.question || "They will confirm your new time.")));
  } else {
    $("result").replaceChildren();
  }
  await load();
  return true;
}

async function sendVoice(file) {
  if (file.size > MAX_VOICE_BYTES) { showNotice("Voice notes must be under 3 MB.", true); return; }
  const audio = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  await sendMessage({ audio });
}

async function submitText(rawText) {
  const input = $("message-input");
  const text = (rawText ?? input.value).trim();
  if (!text) { input.focus(); showNotice("Paste a vendor message to check its timing.", true); return; }
  if (!DEMO && !ENABLE_DAY2_ROUTES) {
    showNotice("Message checking isn’t connected yet. The live schedule is available while the message routes are being built.");
    return;
  }
  if (text.includes("#token=")) {
    showNotice("That looks like a private link, so it was not sent. Copy the vendor’s message instead.", true);
    return;
  }
  input.value = text;
  if (await sendMessage({ text })) input.value = "";
}

$("send").onclick = () => submitText();
$("paste-check").onclick = async () => {
  if (!navigator.clipboard?.readText) {
    showNotice("Clipboard access is blocked here — press Ctrl+V anywhere on the page.", true);
    return;
  }
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (!text) { showNotice("Your clipboard is empty. Copy a WhatsApp message first.", true); return; }
    await submitText(text);
  } catch {
    showNotice("Clipboard permission denied — press Ctrl+V anywhere on the page instead.", true);
  }
};
$("voice-input").onchange = async () => {
  const file = $("voice-input").files[0];
  if (file) await sendVoice(file);
  $("voice-input").value = "";
};
$("voice-sample").onclick = async () => {
  new Audio("sample-voice.mp3").play().catch(() => {});  // the browser may block sound; checking still runs
  const file = await run(async () => {
    const response = await fetch("sample-voice.mp3");
    if (!response.ok) throw new Error("The sample voice note is missing.");
    return response.blob();
  });
  if (file) await sendVoice(file);
};

// Mic recording -> 16 kHz mono WAV so the deployed Lambda voice reader accepts it directly.
function encodeWav(chunks, sampleRate) {
  const length = chunks.reduce((sum, c) => sum + c.length, 0);
  const ratio = sampleRate / 16000;
  const outLength = Math.max(1, Math.floor(length / ratio));
  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, s) => [...s].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)));
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, outLength * 2, true);
  const merged = new Float32Array(length);
  let pos = 0;
  for (const c of chunks) { merged.set(c, pos); pos += c.length; }
  for (let i = 0; i < outLength; i++) {
    const sample = Math.max(-1, Math.min(1, merged[Math.floor(i * ratio)] || 0));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

let activeRec = null;
async function stopRecording() {
  if (!activeRec) return;
  const rec = activeRec;
  activeRec = null;
  clearInterval(rec.timer);
  rec.processor.disconnect();
  rec.source.disconnect();
  rec.stream.getTracks().forEach((t) => t.stop());
  const sampleRate = rec.ctx.sampleRate;
  rec.ctx.close().catch(() => {});
  $("voice-record").classList.remove("recording");
  $("voice-record").querySelector("span").textContent = "Record voice";
  if (rec.chunks.length) await sendVoice(encodeWav(rec.chunks, sampleRate));
}

$("voice-record").onclick = async () => {
  if (activeRec) { await stopRecording(); return; }
  if (!navigator.mediaDevices?.getUserMedia) {
    showNotice("Microphone recording is not supported in this browser.", true);
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    processor.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    source.connect(processor);
    processor.connect(ctx.destination);
    let secs = 0;
    const btn = $("voice-record");
    btn.classList.add("recording");
    btn.querySelector("span").textContent = "Stop (0:00)";
    const timer = setInterval(() => {
      secs += 1;
      btn.querySelector("span").textContent = `Stop (0:${String(secs).padStart(2, "0")})`;
      if (secs >= 30) stopRecording();
    }, 1000);
    activeRec = { stream, ctx, source, processor, chunks, timer };
  } catch {
    showNotice("Microphone permission denied.", true);
  }
};

// Global Ctrl+V paste (skip when typing/pasting inside the textarea itself).
document.addEventListener("paste", (event) => {
  if ($("message-section").hidden || $("send").disabled) return;
  if (event.target === $("message-input")) return;
  const file = [...(event.clipboardData?.files || [])].find((f) => f.type.startsWith("audio/"));
  if (file && !DEMO) { event.preventDefault(); sendVoice(file); return; }
  const text = event.clipboardData?.getData("text")?.trim();
  if (text) { event.preventDefault(); submitText(text); }
});

// Page-wide drag-and-drop for downloaded WhatsApp voice notes.
const isAudioFile = (f) => f && (f.type.startsWith("audio/") || /\.(ogg|opus|m4a|mp3|wav|webm)$/i.test(f.name));
document.addEventListener("dragover", (event) => {
  if ($("message-section").hidden || DEMO) return;
  if ([...(event.dataTransfer?.types || [])].includes("Files")) {
    event.preventDefault();
    $("message-section").classList.add("drag-over");
  }
});
document.addEventListener("dragleave", (event) => {
  if (event.relatedTarget === null) $("message-section").classList.remove("drag-over");
});
document.addEventListener("drop", (event) => {
  $("message-section").classList.remove("drag-over");
  if ($("message-section").hidden || DEMO) return;
  const file = [...(event.dataTransfer?.files || [])].find(isAudioFile);
  if (file) { event.preventDefault(); sendVoice(file); }
});

for (const link of document.querySelectorAll(".nav-link")) {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
    $("breadcrumb-current").textContent = link.textContent.trim();
  });
}
// The private token lives in the address after "#", so in-page links must scroll without changing it.
for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    document.querySelector(link.getAttribute("href")).scrollIntoView();
  });
}
// Reload only when another private link is pasted into the same tab.
window.addEventListener("hashchange", () => { if (location.hash.startsWith("#token=")) location.reload(); });

// Accept selected text handed over from the Send to ShaadiDesk browser extension.
window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== location.origin) return;
  if (event.data?.type !== "shaadidesk:incoming") return;
  if ($("message-section").hidden || $("send").disabled) return;
  const text = String(event.data.text || "").trim().slice(0, 500);
  if (text) submitText(text);
});

applyDemoState();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

async function consumeSharedPayload() {
  if (!new URLSearchParams(location.search).has("shared")) return;
  history.replaceState(null, "", location.pathname + location.hash);
  if ($("message-section").hidden || $("send").disabled) return;
  try {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("shaadi-desk-share", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("pending")) req.result.createObjectStore("pending");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const payload = await new Promise((resolve, reject) => {
      const tx = db.transaction("pending", "readwrite");
      const store = tx.objectStore("pending");
      const getReq = store.get("latest");
      getReq.onsuccess = () => {
        store.delete("latest");
        resolve(getReq.result);
      };
      getReq.onerror = () => reject(getReq.error);
    });
    if (!payload) return;
    if (payload.audio && !DEMO) await sendVoice(payload.audio);
    else if (payload.text) await submitText(payload.text.slice(0, 500));
  } catch {}
}

load().then(consumeSharedPayload);
if (API_URL) setInterval(load, 10000);

// Satisfying pendulum physics: sweeping the mouse across a bell nudges it in that exact direction.
(() => {
  const hero = $("overview");
  const art = hero?.querySelector(".hero-art");
  const bellLeft = $("hero-bell-left");
  const bellRight = $("hero-bell-right");
  if (!hero || !art || !bellLeft || !bellRight) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const bells = [
    { el: bellLeft, ax: 196, ay: 136, bx: 196, by: 175, angle: 0, vel: 0, freq: 28, damp: 2.4 },
    { el: bellRight, ax: 282, ay: 131, bx: 282, by: 185, angle: 0, vel: 0, freq: 20, damp: 2.0 },
  ];

  let prevMx = null;
  let lastTime = 0;
  let raf = 0;

  const tick = (now) => {
    const dt = lastTime ? Math.min(0.032, (now - lastTime) / 1000) : 0.016;
    lastTime = now;

    let moving = false;
    for (const b of bells) {
      const accel = -b.freq * b.angle - b.damp * b.vel;
      b.vel += accel * dt;
      b.angle = Math.max(-14, Math.min(14, b.angle + b.vel * dt));
      b.el.setAttribute("transform", `rotate(${b.angle.toFixed(3)} ${b.ax} ${b.ay})`);
      if (Math.abs(b.angle) > 0.02 || Math.abs(b.vel) > 0.05) moving = true;
    }

    if (moving) {
      raf = requestAnimationFrame(tick);
    } else {
      for (const b of bells) b.el.removeAttribute("transform");
      raf = 0;
      lastTime = 0;
    }
  };

  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const rect = art.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const mx = ((e.clientX - rect.left) / rect.width) * 480;
    const my = ((e.clientY - rect.top) / rect.height) * 260;

    if (prevMx !== null) {
      const dx = Math.max(-18, Math.min(18, mx - prevMx));
      for (const b of bells) {
        const dist = Math.hypot(mx - b.bx, my - b.by);
        const weight = 0.12 + 0.88 * Math.exp(-(dist * dist) / (2 * 85 * 85));
        // Negative SVG rotation swings the hanging bell to the right (+x).
        b.vel = Math.max(-55, Math.min(55, b.vel - dx * weight * 1.45));
      }
      if (Math.abs(dx) > 0.05) kick();
    }
    prevMx = mx;
  });

  hero.addEventListener("pointerleave", () => {
    prevMx = null;
    kick();
  });
})();
