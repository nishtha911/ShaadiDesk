const api = globalThis.browser ?? globalThis.chrome;
const SITES = [
  "https://shaadi-desk.amplify.app/*",
  "http://localhost/*",
  "http://127.0.0.1/*",
];

function createMenu() {
  api.contextMenus.removeAll(() => {
    api.contextMenus.create({
      id: "send-to-desk",
      title: "Send to ShaadiDesk",
      contexts: ["selection"],
      documentUrlPatterns: ["https://web.whatsapp.com/*"],
    });
  });
}

api.runtime.onInstalled.addListener(createMenu);
api.runtime.onStartup.addListener(createMenu);

api.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== "send-to-desk") return;
  const text = (info.selectionText || "").trim().slice(0, 500);
  if (!text) return;

  const tabs = await api.tabs.query({ url: SITES });
  const tab = tabs[0];
  if (!tab) {
    api.browserAction.setBadgeText({ text: "!" });
    setTimeout(() => api.browserAction.setBadgeText({ text: "" }), 4000);
    return;
  }

  const code = `window.postMessage({ type: "shaadidesk:incoming", text: ${JSON.stringify(text)} }, location.origin);`;
  await api.tabs.executeScript(tab.id, { code });
  await api.tabs.update(tab.id, { active: true });
  await api.windows.update(tab.windowId, { focused: true });
});
