# Sends a test alert to every registered device.
import json
from pathlib import Path
from pywebpush import webpush, WebPushException

folder = Path.home() / "homelab-secrets"
message = {"title": "[HIGH] Suspicious PowerShell",
           "body": "HomeLab · Execution · T1059.001 (test from PC)"}

files = sorted(folder.glob("subscription*.json"))
if not files:
    print("No subscription*.json file in", folder)

for file in files:
    try:
        webpush(
            subscription_info=json.loads(file.read_text(encoding="utf-8-sig")),
            data=json.dumps(message),
            vapid_private_key=str(folder / "private_key.pem"),
            vapid_claims={"sub": "https://hudecdamian.github.io"},
            ttl=3600,
        )
        print("Sent:", file.name)
    except (WebPushException, ValueError) as error:
        print("Failed:", file.name, error)
