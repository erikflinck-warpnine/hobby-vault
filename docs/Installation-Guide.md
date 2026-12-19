# HobbyVault installation and operations guide

Use the example server name WORKSHOP and LAN addresses as placeholders. Replace them throughout with your own values. For a domain you own, read section 14 before setting up HTTPS.

## 01. Network map and service addresses

An NFC sticker stores a URL. When you tap the notification, your iPhone asks AdGuard Home for the address, then opens an HTTPS connection to Nginx Proxy Manager. The proxy forwards the request to HobbyVault, which reads the box contents from PostgreSQL.

### Example network settings

| Component | Value |
| --- | --- |
| Router and DHCP server | Home router • 192.168.10.1 |
| Ubuntu server | WORKSHOP • 192.168.10.50 • eth0 |
| Home subnet | 192.168.10.0/24 |
| Shared Docker network | proxy • 172.30.0.0/16 • gateway 172.30.0.1 |
| Nginx Proxy Manager | Example container address on proxy • 172.30.0.2 |
| Ubuntu resolver | systemd-resolved on 127.0.0.53 port 53 |

### Where to connect

| Service | Address or port | Purpose |
| --- | --- | --- |
| router | 192.168.10.1 | DHCP settings |
| DNS | 192.168.10.50:53 | TCP and UDP |
| Proxy manager | 192.168.10.50:81 | Initial administration |
| AdGuard wizard | 192.168.10.50:3000 | Temporary setup |
| AdGuard console | 192.168.10.50:3001 | Direct administration |
| Nginx Proxy Manager | 80 and 443 | HTTP and HTTPS |
| HobbyVault | 127.0.0.1:3100 | Ubuntu host only |
| PostgreSQL | db:5432 | Private Docker network |

### Operating assumptions

Keep DHCP on the router and leave WAN port forwarding off. Restrict services to trusted clients, including over IPv6. Check Docker port publishing and firewall rules, especially for DNS and administration ports.

Reserve the server address in your router. Docker assigns its own addresses. Leave standard loopback addresses and the public DNS resolver addresses unchanged.

## 02. Ubuntu and the shared Docker network

Use a root shell on WORKSHOP for Ubuntu commands. Windows examples are marked PowerShell. Keep a router session available at its numeric IP address during DNS changes.

### Prepare a fresh Ubuntu installation

Install Docker Engine and Compose v2 using the official Ubuntu instructions at docs.docker.com/engine/install/ubuntu/. Install any missing utilities and check which services own the required ports.

~~~
apt update
apt install -y git curl nano openssl dnsutils ca-certificates
apt install -y mkcert libnss3-tools
docker --version
docker compose version
systemctl enable --now docker
docker ps
ss -tulpn | grep -E ':(53|80|81|443|3000|3001|3100)\b'
~~~

If your Ubuntu repositories lack mkcert, follow the official installation instructions at https://github.com/FiloSottile/mkcert. Keep the existing systemd-resolved listener on 127.0.0.53.

### Create the working directories

~~~
mkdir -p /opt/docker/nginx-proxy-manager /opt/docker/adguardhome
mkdir -p /opt/docker/hobby-vault /opt/docker/certificates
mkdir -p /opt/backups/hobbyvault
chmod 700 /opt/docker/certificates /opt/backups/hobbyvault
~~~

### Check the Docker network

~~~
docker network inspect proxy
~~~

On a fresh system, run the following command only when Docker reports that the network does not exist.

~~~
docker network create proxy
~~~

List attached containers whenever you add a service. Docker can reassign IPs, so use service names in proxy settings.

~~~
docker network inspect proxy \
  --format '{{range .Containers}}{{println .Name .IPv4Address}}{{end}}'
~~~

In nano, press Ctrl+O and Enter to save, then Ctrl+X to exit. Preserve the spaces in YAML. Avoid tabs and smart quotes when copying commands.

## 03. Nginx Proxy Manager

Already running Nginx Proxy Manager? Verify its connection to the proxy network and continue to section 04.

### Create the Compose file on a fresh server

~~~
cd /opt/docker/nginx-proxy-manager
nano compose.yaml
~~~

~~~
services:
  npm:
    image: jc21/nginx-proxy-manager:latest
    container_name: nginx-proxy-manager
    restart: unless-stopped
    ports:
      - "80:80"
      - "192.168.10.50:81:81"
      - "443:443"
    environment:
      TZ: Etc/UTC
    volumes:
      - ./data:/data
      - ./letsencrypt:/etc/letsencrypt
    networks:
      - proxy

networks:
  proxy:
    external: true
    name: proxy
~~~

### Validate and start

~~~
docker compose config -q
docker compose pull
docker compose up -d
docker compose ps
docker compose logs --tail 50
~~~

On your trusted LAN, open http://192.168.10.50:81 and complete administrator setup. Use a unique password. If this is an existing installation, sign in with the account you already created.

### Check exposure

Ports 80 and 443 listen on the host’s available interfaces. Restrict unsolicited inbound access at the router and host firewall. Keep the administration port private. The DNS and proxy services can run without WAN port forwarding.

## 04. AdGuard Home installation

If compose.yaml already exists, compare it with this example before editing. Port 53 binds to the LAN address, leaving Ubuntu’s loopback resolver in place.

~~~
cd /opt/docker/adguardhome
nano compose.yaml
~~~

~~~
services:
  adguardhome:
    image: adguard/adguardhome:latest
    container_name: adguardhome
    restart: unless-stopped
    ports:
      - "192.168.10.50:53:53/tcp"
      - "192.168.10.50:53:53/udp"
      - "192.168.10.50:3000:3000/tcp"
      - "192.168.10.50:3001:80/tcp"
    volumes:
      - ./work:/opt/adguardhome/work
      - ./conf:/opt/adguardhome/conf
    environment:
      TZ: Etc/UTC
    networks:
      - proxy

networks:
  proxy:
    external: true
    name: proxy
~~~

~~~
docker compose config -q && docker compose pull
docker compose up -d
docker compose ps
docker compose logs --tail 50
~~~

### Complete the setup wizard

Open http://192.168.10.50:3000 and select Get Started. Choose all interfaces inside the container for both services. Use port 80 for the web interface and port 53 for DNS. Create an administrator account. Leave DHCP disabled.

Open http://192.168.10.50:3001 and sign in. Once it works, remove the line containing 3000:3000 from compose.yaml and run docker compose up -d again.

Keep the router DNS settings unchanged until both the private and public lookups in section 05 succeed.

## 05. DNS rewrites and independent tests

### Configure encrypted upstream DNS

In AdGuard Home, open Settings → DNS settings. Enter these example upstream DNS servers on separate lines. Choose providers you trust with external lookups.

~~~
https://cloudflare-dns.com/dns-query
https://dns.quad9.net/dns-query
~~~

Set bootstrap resolvers so that AdGuard can find the upstream services. Select Test upstreams, then save after the test succeeds.

~~~
1.1.1.1
1.0.0.1
9.9.9.9
149.112.112.112
~~~

Avoid a forwarding loop between the router and AdGuard. Start with the default blocklist under Filters → DNS blocklists. Filtering is optional.

### Create local records

In Filters → DNS rewrites, select Add DNS rewrite for each entry. For the owned-domain option, substitute your permanent hostnames here and throughout the guide.

| Domain | IPv4 destination |
| --- | --- |
| inventory.home.arpa | 192.168.10.50 |
| adguard.home.arpa | 192.168.10.50 |
| proxy.home.arpa | 192.168.10.50 |
| workshop.home.arpa | 192.168.10.50 |

### Test from Windows PowerShell

~~~
nslookup inventory.home.arpa 192.168.10.50
nslookup adguard.home.arpa 192.168.10.50
nslookup proxy.home.arpa 192.168.10.50
nslookup workshop.home.arpa 192.168.10.50
nslookup github.com 192.168.10.50
~~~

Expect 192.168.10.50 for all four local names and a public answer for github.com. Check the AdGuard Query Log. From Ubuntu, run dig @192.168.10.50 github.com as a second check.

If you rely on the short name workshop, test it against AdGuard too. Add a short-name rewrite if supported, or use workshop.home.arpa.

## 06. Router and client DNS

Record the original DHCP DNS settings before making changes. The router’s numeric address remains available if name resolution fails.

### Distribute AdGuard Home using DHCP

Open http://192.168.10.1 and navigate to Advanced Settings → LAN → DHCP Server. Locate DNS and WINS Server Setting. These menu names are examples from ASUSWRT. Other routers use different labels.

| Field | Value |
| --- | --- |
| DHCP server | Enabled on the router only |
| DNS Server 1 | 192.168.10.50 |
| DNS Server 2 | Leave empty |
| Advertise router IP as DNS | No, if this option appears |
| WINS Server | Leave empty unless already used |
| Reservations and pool | Keep existing values, including WORKSHOP |
| WAN DNS | Keep existing settings |

Select Apply. A public secondary DNS server can bypass private records. If you later add a second resolver, give it the same local records.

### Refresh Windows clients

~~~
ipconfig /renew
ipconfig /flushdns
Get-DnsClientServerAddress -AddressFamily IPv4
nslookup inventory.home.arpa
nslookup github.com
~~~

Confirm that the active adapter uses 192.168.10.50. Check both local and external names. Review IPv6 DNS advertisements, browser secure DNS and VPN settings if some clients bypass AdGuard.

### Refresh your iPhone

Go to Settings → Wi-Fi → the information button next to your network → Configure DNS. Choose Automatic. Reconnect to Wi-Fi and check the DNS server and AdGuard query log.

### Restore DNS if a lookup fails

Open http://192.168.10.1 by IP. Restore the original LAN DHCP DNS fields and apply. Renew the Windows lease and reconnect Wi-Fi. This also works during a server outage.

## 07. Private HTTPS certificates

Use this route for home.arpa. For a domain you own, section 14 explains how to obtain a public certificate instead. Choose one route before writing tags.

### Create the authority and issue a certificate

Run these commands in the same root shell. Keep using the same CA directory for renewal. The first command restricts newly created files in this shell.

~~~
umask 077
cd /opt/docker/certificates
mkcert -install
mkcert -CAROOT
mkcert -cert-file home-arpa.pem -key-file home-arpa-key.pem \
  inventory.home.arpa adguard.home.arpa \
  proxy.home.arpa workshop.home.arpa
chmod 600 home-arpa-key.pem
openssl x509 -in home-arpa.pem -noout -dates -ext subjectAltName
~~~

Confirm that all four names appear. Export the public root certificate in DER format for Windows and iOS. Record the SHA-256 fingerprint on the server for comparison.

~~~
openssl x509 -in "$(mkcert -CAROOT)/rootCA.pem" \
  -outform DER -out WORKSHOP-RootCA.cer
openssl x509 -in "$(mkcert -CAROOT)/rootCA.pem" \
  -noout -fingerprint -sha256
~~~

### Identify the files before moving them

| File | Handling |
| --- | --- |
| WORKSHOP-RootCA.cer | Public root. Verify before installing on clients. |
| home-arpa.pem | Server certificate for the proxy. |
| home-arpa-key.pem | Private server key. Transfer securely to the proxy. |
| rootCA.pem | Original public root in the mkcert CA directory. |
| rootCA-key.pem | Private signing key. Never send it to the proxy, phone or GitHub. |

A trusted root can sign certificates for other websites too. Protect the signing key with an encrypted offline backup. For stronger isolation, create and retain the CA on a separate secured administration computer.

## 08. Certificate trust on Windows and iPhone

### Import the server certificate into the proxy

Use SCP or SFTP over a verified SSH connection. Copy only home-arpa.pem, home-arpa-key.pem and WORKSHOP-RootCA.cer to a protected Windows folder. Use an existing authorized account. If necessary, stage those three files in an account-owned directory with mode 700 on Ubuntu.

To protect the key during upload, open a tunnel from PowerShell. Replace USER with your existing SSH account and keep this terminal open.

~~~
ssh -N -L 8181:192.168.10.50:81 USER@192.168.10.50
~~~

Visit http://127.0.0.1:8181. In Nginx Proxy Manager, select SSL Certificates → Add SSL Certificate → Custom. Save these settings.

| Field | Value |
| --- | --- |
| Name | Home Network Certificate |
| Certificate Key | home-arpa-key.pem |
| Certificate | home-arpa.pem |
| Intermediate certificate | Leave empty for this mkcert certificate |

Remove temporary private-key copies after import. Close the SSH tunnel with Ctrl+C. Keep the public .cer file available for the next steps.

### Windows trust

From PowerShell in the transfer folder, compare this hash to the server fingerprint. Ignore differences in punctuation and capitalization. Stop if the values differ.

~~~
certutil -hashfile .\WORKSHOP-RootCA.cer SHA256
~~~

Double-click the verified .cer file. Choose Install Certificate → Current User → Place all certificates in the following store → Trusted Root Certification Authorities. Finish and restart the browser.

### iPhone trust

Transfer only WORKSHOP-RootCA.cer through a trusted channel. Open it and allow the profile download. Under Settings → General → VPN & Device Management, inspect the profile and install it using your passcode.

Open Settings → General → About → Certificate Trust Settings. Enable full trust for the verified local root. Confirm and test with Safari after section 10.

## 09. HobbyVault from GitHub

Use the public repository for source code. Keep local secrets and deployment settings on WORKSHOP. These commands assume an empty installation directory. For an existing checkout, see section 13.

~~~
cd /opt/docker/hobby-vault
git clone https://github.com/erikflinck-warpnine/hobby-vault.git .
nano compose.override.yaml
~~~

### Attach the app to the shared network

~~~
services:
  app:
    networks:
      default:
      proxy:
        aliases:
          - hobbyvault

networks:
  proxy:
    external: true
    name: proxy
~~~

The app shares the proxy network and keeps its default network for PostgreSQL. Exclude the override locally. The repository already ignores .env.

~~~
printf '\n/compose.override.yaml\n' >> .git/info/exclude
git check-ignore -v compose.override.yaml
bash setup.sh
~~~

### Enter the permanent HTTPS origin

~~~
https://inventory.home.arpa
~~~

Save the generated workshop password in a password manager. The script creates .env with PUBLIC_URL, VAULT_PASSWORD and DB_SECRET, then builds the app and starts PostgreSQL. Existing .env files are reused. Keep the database secret unchanged after initialization.

~~~
chmod 600 .env
git check-ignore -v .env compose.override.yaml
docker compose ps
docker compose logs --tail 50 app
curl -I http://127.0.0.1:3100
~~~

Look for a healthy database, “HobbyVault ready” and HTTP 200. The setup script mentions port 3100 for a host-based proxy. Your containerized proxy uses hobbyvault on port 3000.

## 10. Proxy hosts and HTTPS checks

In Nginx Proxy Manager, choose Hosts → Proxy Hosts → Add Proxy Host. Create each entry separately. Use the HTTP scheme for each Docker destination.

| Domain | Forward hostname | Port |
| --- | --- | --- |
| inventory.home.arpa | hobbyvault | 3000 |
| adguard.home.arpa | adguardhome | 80 |
| proxy.home.arpa | nginx-proxy-manager | 81 |

### Apply these settings

Disable Cache Assets. Enable Block Common Exploits for HobbyVault. Enable Websockets Support for the two administration hosts. Select Home Network Certificate under SSL. Turn on Force SSL and HTTP/2. Leave HSTS off during setup.

In the HobbyVault host’s Advanced tab, enter the following directive and save. The app has its own request size limit.

~~~
client_max_body_size 10M;
~~~

### Restrict administrative access

Under Access Lists, add “Home Network Only”. In the IP rules, allow 192.168.10.0/24 first, then deny all. Apply to both administration hosts. Test from the LAN before closing your current session. Direct ports 81 and 3001 bypass proxy access lists, so restrict them at the network level too.

### Verify the HTTPS route from Ubuntu

~~~
curl -I --resolve inventory.home.arpa:443:192.168.10.50 \
  --cacert "$(mkcert -CAROOT)/rootCA.pem" \
  https://inventory.home.arpa
~~~

Expect a successful HTTP response with no certificate error. For a public certificate, omit the --cacert argument and use the actual hostname.

### Check normal DNS and browser trust

On Windows and on your iPhone over Wi-Fi, open each address. These checks use normal DNS, unlike the curl test above.

~~~
https://inventory.home.arpa
https://adguard.home.arpa
https://proxy.home.arpa
~~~

If a certificate warning appears, check the selected certificate, domain names, device clock and installed root before signing in.

## 11. First inventory and NFC label

### Test a real container before labeling the workshop

Sign in to https://inventory.home.arpa in Safari. Choose Containers → Add container. Name it Airbrush Supplies and enter Workshop / Cabinet A / Shelf 1 as the location. Open the box and add a few test items.

| Example entry | Quantity and unit |
| --- | --- |
| Airbrush cleaner | 250 ml |
| Vallejo thinner | 200 ml |
| 0.3 mm needles | 3 pcs |
| Cleaning brushes | 5 pcs |
| Mixing cups | 20 pcs |

Upload a photo, change one quantity, refresh the page and check the same box on Windows. In Safari, use Share → Add to Home Screen to add a HobbyVault shortcut.

### Write a single NTAG215 sticker

1.   Open NFC tags in HobbyVault. Select Airbrush Supplies and tap Copy link. Confirm that the address starts with https://inventory.home.arpa/t/ and ends with the unique container identifier.

2.   Open NFC Tools on the iPhone. Choose Write → Add a record → URL / URI. Paste the copied address. Make sure https:// appears exactly once.

3.   Save the record and tap Write. Hold the top of your iPhone near the sticker until the app confirms success. Leave the tag rewritable.

4.   Close NFC Tools. With the phone awake and connected to Wi-Fi, scan the sticker and tap the notification. Sign in if prompted and verify the correct container opens.

5.   Repeat the scan on the intended mounting surface before attaching the adhesive. Test a larger anti-metal tag if a 10 mm sticker is difficult to read.

### Print a QR backup

Open the same label screen. Set the label width in millimetres. Choose the matching printer stock, print at actual size, disable margins and headers where available, and scan one test print. Use a short name for narrow labels.

The sticker stores a URL. Editing contents or renaming the container preserves that URL. Deleting the container or changing the host can break existing labels.

## 12. Backups and recovery

PostgreSQL stores the inventory and photos. The JSON export contains photo IDs only. Save this script as /usr/local/sbin/backup-hobbyvault using nano.

~~~
#!/usr/bin/env bash
set -euo pipefail
umask 077
dir=/opt/backups/hobbyvault
mkdir -p "$dir"
cd /opt/docker/hobby-vault
tmp=$(mktemp "$dir/.backup-XXXXXXXX")
trap 'rm -f "$tmp"' EXIT
docker compose exec -T db pg_dump -U vault -Fc vault > "$tmp"
docker compose exec -T db pg_restore -l < "$tmp" > /dev/null
mv "$tmp" "$dir/hobbyvault-$(date +%F_%H-%M-%S).dump"
~~~

~~~
chmod 700 /usr/local/sbin/backup-hobbyvault
/usr/local/sbin/backup-hobbyvault
ls -lh /opt/backups/hobbyvault
crontab -e
~~~

Add this line to root’s crontab for a daily 02:30 backup. Monitor disk usage and set a retention policy. The script keeps all dumps.

~~~
30 2 * * * /usr/local/sbin/backup-hobbyvault >> /var/log/hv-backup.log 2>&1
~~~

### Archive service settings during a maintenance window

This briefly stops each service in turn, including DNS. Run from a local or IP-based session. Save .env, compose.override.yaml, the certificates and the CA directory separately in encrypted storage. Keep an off-server copy.

~~~
for svc in nginx-proxy-manager adguardhome; do
  (
    set -e
    umask 077
    cd "/opt/docker/$svc"
    docker compose stop
    trap 'docker compose start' EXIT
    tar -czf "/opt/backups/hobbyvault/$svc-$(date +%F-%H%M%S).tgz" .
  )
done
~~~

### Test recovery in an isolated, empty installation

Use a fresh volume on a test host, restore the configuration, and place the selected dump at /root/test.dump. Never run this over live inventory.

~~~
docker compose up -d --wait db
docker compose exec -T db pg_restore -U vault -d vault --exit-on-error < /root/test.dump
docker compose up -d --build
~~~

## 13. Maintenance and troubleshooting

### Update HobbyVault

~~~
cd /opt/docker/hobby-vault
/usr/local/sbin/backup-hobbyvault
git status
git pull --ff-only
docker compose up -d --build
docker compose ps
docker compose logs --tail 50 app
~~~

Check the backup and resolve any local changes before pulling. Keep the directory name and database volume. Never run docker compose down -v on production. It deletes the inventory volume.

### Update the proxy or DNS service

Review release notes, back up first, then run these commands from the relevant service directory. Update one service at a time and test it before continuing.

~~~
docker compose pull
docker compose up -d
docker compose ps
~~~

### Check certificate expiry monthly

~~~
cd /opt/docker/certificates
openssl x509 -in home-arpa.pem -noout -dates
openssl x509 -in home-arpa.pem -checkend 2592000 -noout
~~~

If expiry is within 30 days, issue a replacement with the same trusted CA and new filenames. Import it in NPM, assign it to all hosts and test before removing the old certificate.

### Find the cause of a failure

| Symptom | First checks |
| --- | --- |
| Local names fail | Repeat section 05. If direct queries work, review DHCP, VPN, IPv6 and browser DNS. |
| Port 53 in use | Check ss -tulpn. Bind only 192.168.10.50 for DNS. |
| 502 Bad Gateway | Check shared network membership and the upstream hobbyvault:3000. Inspect app logs. |
| Login repeats | Check HTTPS and grep ^PUBLIC_URL= .env. After edits run docker compose up -d --force-recreate app. |
| Photo upload fails | Check image format, app limit and proxy body size. |
| NFC opens a dead link | Test the copied URL over home Wi-Fi and verify the hostname and container still exist. |

## 14. Let’s Encrypt alternative and checklist

### If you own a domain

You can keep AdGuard Home and Nginx Proxy Manager while replacing the private CA with a publicly trusted certificate. Choose this route before writing permanent tags. It requires a DNS provider supported by your proxy’s DNS challenge integration.

1.   Choose hostnames under a domain you control, such as inventory.home.example.com. Substitute your actual domain. Use AdGuard rewrites to point the names to 192.168.10.50.

2.   In Nginx Proxy Manager, select SSL Certificates → Add SSL Certificate → Let’s Encrypt. Enter your hostnames and email, enable DNS Challenge and select your DNS provider.

3.   Supply a restricted DNS token for that zone, accept the terms and save. Keep credentials out of Git. Assign the issued certificate to each matching proxy host. Check that renewal succeeds.

4.   Use the same HTTPS inventory origin in HobbyVault. Skip the mkcert and client root installation steps. DNS validation requires no inbound router ports. Public certificate logs may disclose the chosen names.

### Installation record

Mark each step after confirming it on your network.

- [ ] Ubuntu, Docker Compose and WORKSHOP reservation confirmed.

- [ ] Shared proxy network and Nginx Proxy Manager running.

- [ ] AdGuard resolves private names and public sites independently.

- [ ] Router DHCP settings checked on Windows and iPhone.

- [ ] All HTTPS hosts trusted and administration access restricted.

- [ ] HobbyVault login, photo upload and stock changes survive reload.

- [ ] One NFC sticker and one printed QR label verified on the box.

- [ ] Daily backup, separate encrypted copy and recovery test completed.

- [ ] Certificate renewal reminder and DNS fallback plan recorded.

### Reference links

github.com/erikflinck-warpnine/hobby-vault    •    nginxproxymanager.com/setup/
github.com/AdguardTeam/AdGuardHome/wiki    •    github.com/FiloSottile/mkcert
