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

function parseBody(body = "") {
  const fields = {};
  body.split("|").forEach(part => {
    const idx = part.indexOf(":");
    if (idx !== -1) {
      const key = part.slice(0, idx).trim().toLowerCase();
      const value = part.slice(idx + 1).trim();
      fields[key] = value;
    }
  });
  return fields;
}

function guessRisk(title, parsed) {
  const t = title.toLowerCase();
  if (t.includes("[high]") || t.includes("powershell")) return "High";
  if (parsed.score && Number(parsed.score) >= 3) return "High";
  return "Medium";
}

function saveAlert(data) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const now = new Date();
    const time = now.toTimeString().slice(0, 5);
    const body = data.body || "";
    const parsed = parseBody(body);

    const record = {
      timestamp: now.getTime(),
      time,
      title: data.title || "HomeLab Alert",
      risk: guessRisk(data.title || "", parsed),
      host: parsed.host || "HomeLab",
      tactic: parsed.tactic || "-",
      technique: parsed.technique || parsed.techniques || "-",
      reason: parsed.reason || (parsed.count ? `${parsed.count} different techniques within 5 minutes` : parsed.source || body),
      command: body
    };

    const req = store.add(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  }));
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("push", event => {
  let payload = { title: "HomeLab Alert", body: "" };
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil((async () => {
    try {
      await saveAlert(payload);
    } catch (e) {
      // i kdyby se zápis nezdařil, notifikaci zobrazíme
    }

    await self.registration.showNotification(payload.title || "HomeLab Alert", {
      body: payload.body || "",
      icon: "icon-192.png"
    });

    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      client.postMessage({ type: "NEW_ALERT" });
    }
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(clients => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow("./");
    })
  );
});