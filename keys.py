# Creates the key pair for sending notifications. Run once.
import base64
from pathlib import Path
from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid

folder = Path.home() / "homelab-secrets"      # outside the repository
folder.mkdir(exist_ok=True)
key_file = folder / "private_key.pem"

if key_file.exists():
    vapid = Vapid.from_file(str(key_file))    # keep the existing key
else:
    vapid = Vapid()
    vapid.generate_keys()
    vapid.save_key(str(key_file))

raw = vapid.public_key.public_bytes(
    serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
print("PUBLIC KEY (paste into the app):")
print(base64.urlsafe_b64encode(raw).decode().rstrip("="))
