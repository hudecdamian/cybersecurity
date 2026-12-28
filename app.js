// Sample data only. Real alerts are stored locally in IndexedDB on the device.
const sampleAlerts = [
  { time: "18:38", title: "Suspicious PowerShell", risk: "High", host: "HomeLab", tactic: "Execution", technique: "T1059.001",
    reason: "3 of 5 indicators: -nop, iex, DownloadString",
    command: "powershell.exe -nop -c \"Write-Output 'iex DownloadString test'\"" },
  { time: "18:21", title: "Run key written", risk: "Medium", host: "HomeLab", tactic: "Persistence", technique: "T1547.001",
    reason: "Value written under CurrentVersion\\Run",
    command: "reg add \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\" /v HomeLabTest2 /t REG_SZ /d \"hostname\" /f" },
  { time: "18:07", title: "Scheduled task created", risk: "Medium", host: "HomeLab", tactic: "Persistence", technique: "T1053.005",
    reason: "schtasks.exe with /create",
    command: "schtasks /create /tn \"HomeLabTest\" /tr \"hostname\" /sc once /st 23:59" },
  { time: "17:52", title: "Discovery burst", risk: "Medium", host: "HomeLab", tactic: "Discovery", technique: "T1016, T1033, T1087.001",
    reason: "3 different techniques within 5 minutes",
    command: "whoami; net user; ipconfig /all;" }
];

const DB_NAME = "homelab-alerts-db";
const STORE_NAME = "alerts";

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function loadSavedAlerts() {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve(req.result.sort((a, b) => b.timestamp - a.timestamp));
    req.onerror = () => reject(req.error);
  })).catch(() => []);
}

function clearSavedAlerts() {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const req = tx.objectStore(STORE_NAME).clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  }));
}

const list = document.getElementById("list");
const detail = document.getElementById("detail");
const status = document.getElementById("status");
const mode = document.getElementById("mode");
const clearBtn = document.getElementById("clear");

function el(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

let selected = sampleAlerts[0];

function show(alert, button) {
  selected = alert;
  list.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", "false"));
  button.setAttribute("aria-pressed", "true");
  const fields = document.createElement("dl");
  [
    ["Risk", alert.risk],
    ["Host", alert.host || "HomeLab"],
    ["Tactic", alert.tactic],
    ["Technique", alert.technique],
    ["Reason", alert.reason]
  ].forEach(([name, value]) => fields.append(el("dt", name), el("dd", value)));
  detail.replaceChildren(el("h2", alert.title), fields, el("pre", alert.command));
  detail.hidden = false;
}

async function render() {
  const saved = await loadSavedAlerts();
  const usingLive = saved.length > 0;
  const alerts = usingLive ? saved : sampleAlerts;

  if (mode) {
    mode.textContent = usingLive ? `live · ${saved.length} saved` : "demo · sample data";
  }
  if (clearBtn) {
    clearBtn.hidden = !usingLive;
  }

  list.replaceChildren();
  alerts.forEach((alert, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(el("span", alert.time), el("span", alert.title), el("span", alert.risk, alert.risk.toLowerCase()));
    button.addEventListener("click", () => show(alert, button));
    const item = document.createElement("li");
    item.append(button);
    list.append(item);
    if (i === 0) show(alert, button);
  });
}

render();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
  navigator.serviceWorker.addEventListener("message", event => {
    if (event.data && event.data.type === "NEW_ALERT") render();
  });
}

if (clearBtn) {
  clearBtn.addEventListener("click", async () => {
    await clearSavedAlerts();
    status.textContent = "Saved alerts cleared.";
    render();
  });
}

document.getElementById("test").addEventListener("click", async () => {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    status.textContent = "This browser does not support notifications here. Try adding the app to your home screen.";
    return;
  }
  if (await Notification.requestPermission() !== "granted") {
    status.textContent = "Notifications are blocked. Allow them in the browser settings.";
    return;
  }
  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification(`[${selected.risk.toUpperCase()}] ${selected.title}`, {
    body: `HomeLab · ${selected.tactic} · ${selected.technique} (test)`,
    icon: "icon-192.png"
  });
  status.textContent = "Test notification sent.";
});

// Register this device for notifications sent from the lab.
document.getElementById("register").addEventListener("click", async () => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    status.textContent = "Push is not supported here. Try adding the app to your home screen.";
    return;
  }
  const key = prompt("Paste the PUBLIC key printed by keys.py");
  if (!key) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key.trim()
    });
    const box = document.getElementById("subscription");
    box.value = JSON.stringify(subscription);
    box.hidden = false;
    box.select();
    status.textContent = "Copy this text to subscription-phone.json on your PC. Do not publish it.";
  } catch (error) {
    status.textContent = "Registration failed: " + error.message;
  }
});