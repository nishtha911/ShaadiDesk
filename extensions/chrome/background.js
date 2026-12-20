const SITES = [
  "https://shaadi-desk.amplify.app/*",
  "http://localhost:*/*",
  "http://127.0.0.1/*",
];

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "send-to-desk",
    title: "Send to ShaadiDesk",
    contexts: ["selection"],
    documentUrlPatterns: ["https://web.whatsapp.com/*"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== "send-to-desk") return;
  const text = (info.selectionText || "").trim().slice(0, 500);
  if (!text) return;

  const [tab] = await chrome.tabs.query({ url: SITES });
  if (!tab) {
    chrome.action.setBadgeText({ text: "!" });
    setTimeout(() => chrome.action.setBadgeText({ text: "" }), 4000);
    return;
  }

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    args: [text],
    func: (t) => window.postMessage({ type: "shaadidesk:incoming", text: t }, location.origin),
  });
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
});
