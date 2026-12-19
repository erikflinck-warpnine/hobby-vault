#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -e .env ]; then
  read -rp "Permanent HTTPS address (e.g. https://inventory.example.com) " origin
  [[ "$origin" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?/?$ ]] || { echo "Use an HTTPS hostname without a path"; exit 1; }
  umask 077
  password=$(openssl rand -hex 12)
  database=$(openssl rand -hex 24)
  set -C
  printf 'PUBLIC_URL=%s\nVAULT_PASSWORD=%s\nDB_SECRET=%s\n' "${origin%/}" "$password" "$database" > .env
  echo "Save this sign-in password in your password manager: $password"
fi
docker compose up -d --build
echo "Point your HTTPS reverse proxy to http://127.0.0.1:3100 on this host."
