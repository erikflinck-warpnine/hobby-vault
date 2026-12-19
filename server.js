const express = require("express"),
  qr = require("qrcode"),
  crypto = require("node:crypto");
const { Pool } = require("pg");
const app = express(),
  env = process.env,
  demo = env.DEMO === "1",
  password = env.VAULT_PASSWORD;
if (
  !demo &&
  (!password || password.length < 12 || !env.PUBLIC_URL?.startsWith("https://"))
)
  throw Error(
    "Configure VAULT_PASSWORD (12+ characters) and PUBLIC_URL (HTTPS)",
  );
const pool = env.DATABASE_URL
  ? new Pool({ connectionString: env.DATABASE_URL })
  : null;
const sqlite = pool
  ? null
  : new (require("node:sqlite").DatabaseSync)(env.FILE || "vault.db");
async function query(sql, args = []) {
  if (pool) return (await pool.query(sql, args)).rows;
  return sqlite.prepare(sql.replace(/\$\d+/g, "?")).all(...args);
}
async function start() {
  await query(
    "CREATE TABLE IF NOT EXISTS vault(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)",
  );
  await query(
    "CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY, data TEXT)",
  );
  const seed = demo
    ? require("./seed")
    : { items: [], boxes: [], shopping: [] };
  await query("INSERT INTO vault VALUES(1,0,$1) ON CONFLICT DO NOTHING", [
    JSON.stringify(seed),
  ]);
  app.listen(env.PORT || 3000, "0.0.0.0", (err) => {
    if (err) throw err;
    console.log("HobbyVault ready");
  });
}
const sessions = new Map(),
  failures = [];
app.use((req, res, next) => {
  res.set(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
  );
  res.set("Cache-Control", "no-store");
  if (req.method !== "GET" && !req.is("application/json"))
    return res.sendStatus(415);
  next();
});
app.use(express.static("public"));
for (const [url, file] of [
  ["/icons.js", "lucide/dist/umd/lucide.min.js"],
  ["/font", "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"],
])
  app.get(url, (_, res) => res.sendFile(__dirname + "/node_modules/" + file));
app.get("/t/:token", (_, res) =>
  res.sendFile(__dirname + "/public/index.html"),
);
app.use(express.json({ limit: "5mb" }));
app.post("/login", (req, res) => {
  while (failures[0] < Date.now() - 60000) failures.shift();
  if (failures.length >= 10) return res.sendStatus(429);
  if (!password || req.body.password !== password) {
    failures.push(Date.now());
    return res.sendStatus(401);
  }
  const sid = crypto.randomUUID();
  sessions.set(sid, Date.now() + 2592000000);
  res
    .cookie("sid", sid, {
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      maxAge: 2592000000,
    })
    .sendStatus(200);
});
app.use((req, res, next) => {
  const id = req.headers.cookie?.match(/(?:^|; *)sid=([\w-]+)/)?.[1];
  if (req.path === "/logout") {
    sessions.delete(id);
    return res.clearCookie("sid").end();
  }
  if (!demo && !(sessions.get(id) > Date.now())) return res.sendStatus(401);
  next();
});
app.get("/data", async (_, res) => {
  const [row] = await query("SELECT * FROM vault");
  res.json({
    ...JSON.parse(row.body),
    rev: row.rev,
    base: env.PUBLIC_URL?.replace(/\/$/, "") || "",
    demo,
  });
});
app.put("/data", async (req, res) => {
  const { items, boxes, shopping, rev } = req.body;
  const valid = (a) =>
    Array.isArray(a) &&
    a.every(
      (x) =>
        typeof x.name === "string" &&
        x.name.trim() &&
        /^[a-z0-9-]+$/i.test(x.id),
    ) &&
    new Set(a.map((x) => x.id)).size === a.length;
  if (
    ![boxes, items, shopping].every(valid) ||
    !items.every(
      (x) =>
        Number.isFinite(x.qty) &&
        x.qty >= 0 &&
        (!x.box || boxes.some((b) => b.id === x.box)),
    )
  )
    return res.sendStatus(400);
  const rows = await query(
    "UPDATE vault SET rev=rev+1,body=$1 WHERE rev=$2 RETURNING rev",
    [JSON.stringify({ items, boxes, shopping }), rev],
  );
  if (!rows.length) return res.sendStatus(409);
  res.json(rows[0]);
});
app.post("/photo", async (req, res) => {
  const { data } = req.body,
    id = crypto.randomUUID();
  if (!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(data))
    return res.sendStatus(400);
  await query("INSERT INTO photos VALUES($1,$2)", [id, data]);
  res.json({ id });
});
app.get("/photo/:id", async (req, res) => {
  const [photo] = await query("SELECT data FROM photos WHERE id=$1", [
    req.params.id,
  ]);
  if (!photo) return res.sendStatus(404);
  res.type("jpeg").send(Buffer.from(photo.data.split(",")[1], "base64"));
});
app.get("/qr", async (req, res) =>
  res
    .type("svg")
    .send(
      await qr.toString(String(req.query.url).slice(0, 500), { type: "svg" }),
    ),
);
start();
