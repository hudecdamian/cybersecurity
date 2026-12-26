const alerts = [
  {
    time: "18:38",
    title: "Suspicious PowerShell",
    risk: "High",
    tactic: "Execution",
    technique: "T1059.001",
    reason: "3 of 5 indicators: -nop, iex, DownloadString",
    command: "powershell.exe -nop -c \"Write-Output 'iex DownloadString test'\""
  },
  {
    time: "18:21",
    title: "Run key written",
    risk: "Medium",
    tactic: "Persistence",
    technique: "T1547.001",
    reason: "Value written under CurrentVersion\\Run",
    command: "reg add \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\" /v HomeLabTest2 /t REG_SZ /d \"hostname\" /f"
  },
  {
    time: "18:07",
    title: "Scheduled task created",
    risk: "Medium",
    tactic: "Persistence",
    technique: "T1053.005",
    reason: "schtasks.exe with /create",
    command: "schtasks /create /tn \"HomeLabTest\" /tr \"hostname\" /sc once /st 23:59"
  },
  {
    time: "17:52",
    title: "Discovery burst",
    risk: "Medium",
    tactic: "Discovery",
    technique: "T1016, T1033, T1087.001",
    reason: "3 different techniques within 5 minutes",
    command: "whoami; net user; ipconfig /all;"
  }
];

const list = document.getElementById("list");
const detail = document.getElementById("detail");
const status = document.getElementById("status");
const testButton = document.getElementById("test");

function el(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function show(alert, button) {
  list.querySelectorAll("button").forEach(b => {
    b.setAttribute("aria-pressed", "false");
  });
  button.setAttribute("aria-pressed", "true");

  const fields = document.createElement("dl");
  const rows = [
    ["Risk", alert.risk],
    ["Tactic", alert.tactic],
    ["Technique", alert.technique],
    ["Reason", alert.reason]
  ];

  rows.forEach(([name, value]) => {
    fields.append(el("dt", name), el("dd", value));
  });

  detail.replaceChildren(
    el("h2", alert.title),
    fields,
    el("pre", alert.command)
  );
  detail.hidden = false;
}

alerts.forEach((alert, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.append(
    el("span", alert.time),
    el("span", alert.title),
    el("span", alert.risk, alert.risk.toLowerCase())
  );
  button.addEventListener("click", () => show(alert, button));

  const item = document.createElement("li");
  item.append(button);
  list.append(item);

  if (i === 0) show(alert, button);
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}

testButton.addEventListener("click", async () => {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    status.textContent = "This browser does not support notifications here. Try adding the app to your home screen.";
    return;
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    status.textContent = "Notifications are blocked. Allow them in the browser settings.";
    return;
  }

  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification("[HIGH] Suspicious PowerShell", {
    body: "HomeLab · Execution · T1059.001 (test)",
    icon: "icon-192.png"
  });

  status.textContent = "Test notification sent.";
});