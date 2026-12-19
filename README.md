# HobbyVault 1.0

A private, English-language inventory for a single workshop. Phones and desktops use the same server. Docker starts with an empty inventory. The optional local demo uses sample records.

## Installation guide

[Read on GitHub](docs/Installation-Guide.md) · [PDF](docs/Installation-Guide.pdf) · [Editable Word document](docs/Installation-Guide.docx)

The guide covers Ubuntu, Docker Compose, Nginx Proxy Manager, AdGuard Home, HTTPS, NFC labels and backups. Replace the example hostname and LAN addresses with your own before running the commands.

## Install on Ubuntu

Install Docker Engine with Compose v2 and OpenSSL. Extract the archive, then run these commands from its parent directory.

```sh
cd hobbyvault
bash setup.sh
```

Enter a permanent origin such as https://inventory.example.com and save the generated password. Setup writes .env once and leaves existing credentials alone. Keep this file private. The first build needs internet access to Docker Hub and npm. To inspect startup, run `docker compose logs --tail 60`.

Point your existing HTTPS reverse proxy at http://127.0.0.1:3100 on the Ubuntu host. Forward all paths including /t/ and allow request bodies up to 6 MB. If the proxy itself runs in Docker, connect it to the app's network and use http://app:3000 there. Use a dedicated hostname with a trusted certificate. Keep access on your LAN or private VPN. Configure DNS so your iPhone can reach the same address. The Secure login cookie needs HTTPS. A server restart signs users out. Sign in again to continue to the scanned drawer.

## Use

1. Under Containers add a box with a unique descriptive name and location such as Workshop / Cabinet B / Drawer 3. Locations are free text. Open the box and choose Add item.
2. Enter a category or type a new one. Use the specifications field for paint numbers, cutter sizes or stock dimensions. Add an optional photo. Use the unit field for pieces, bottles, grams, metres or percent. Low stock includes the threshold itself.
3. Tap an item for quantity controls. Edit the container field to move it. For supplies split between boxes use one entry per box. Search matches names, notes, categories, specifications and locations. Use Shopping list for automatic low-stock records and manual purchases.
4. NFC tags opens the label editor. Copy the full permanent URL for a container. In NFC Tools on iPhone choose Write → Add a record → URL, check that HTTPS occurs only once, then write a single NDEF URL record. Test with the phone awake, top edge near the tag. Tap the notification and check the container. Test again on the final mounting surface before gluing or locking anything. Renaming a container keeps the link. Deleting it retires the link.
5. For a QR backup select the label width, print at actual size, disable headers and margins and choose matching label stock in the printer dialog. Test one first. For narrow labels use short names. Support depends on browser and printer driver. No proprietary printer SDK is required.

## Backups and updates

The PostgreSQL volume stores inventory and photos. The JSON export contains metadata and photo IDs only. Removed photos can remain in the database. Schedule regular backups, keep a separate encrypted copy with your .env, and test restoration on an empty installation.

```sh
docker compose exec -T db pg_dump -U vault -Fc vault > workshop.dump
# Restore only into a new empty volume before starting the app
docker compose up -d --wait db
docker compose exec -T db pg_restore -U vault -d vault --exit-on-error < workshop.dump
docker compose up -d --build
```

For updates keep the project directory name, .env and database volume. Back up first and run `docker compose up -d --build`. Never use down -v on your inventory. Change VAULT_PASSWORD in .env to rotate access and recreate the app. Keep DB_SECRET unchanged.

## Development

Use Node 24, npm ci, npm test and npm run demo. The demo listens on port 3000, uses vault.db (SQLite), and skips authentication. Use only in an isolated development environment. Never write its URLs onto permanent tags. The home installation uses PostgreSQL 17 and a single workshop password. Concurrent changes prompt a retry. Reload to see edits from other devices. The app requires a connection. Dedicated project, paint recipe and CNC preset modules are future work.
