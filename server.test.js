const test = require("node:test"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process"),
  { once } = require("node:events");
test("Private workshop, inventory persistence and stale edits", async (t) => {
  const password = require("node:crypto").randomUUID(),
    origin = "http://127.0.0.1:3167";
  const proc = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: "3167",
      FILE: ":memory:",
      VAULT_PASSWORD: password,
      DEMO: "0",
      DATABASE_URL: "",
      PUBLIC_URL: "https://test.invalid",
    },
  });
  t.after(() => proc.kill());
  await once(proc.stdout, "data");
  const headers = { "Content-Type": "application/json" };
  const call = (path, data, method = "POST") =>
    fetch(origin + path, { method, headers, body: JSON.stringify(data) });
  assert.equal((await fetch(origin + "/data")).status, 401);
  const login = await call("/login", { password });
  headers.cookie = login.headers.get("set-cookie").split(";")[0];
  const read = () => fetch(origin + "/data", { headers }).then((r) => r.json());
  const data = await read();
  assert.deepEqual(data.items, []);
  data.boxes.push({ id: "a", name: "Drawer A" });
  data.items.push({ id: "b", name: "Brush", box: "a", qty: 5 });
  assert.equal((await call("/data", data, "PUT")).status, 200);
  assert.equal((await call("/data", data, "PUT")).status, 409);
  assert.deepEqual((await read()).items, data.items);
  assert.equal(
    (await call("/data", { ...data, rev: 1, boxes: [] }, "PUT")).status,
    400,
  );
  await call("/logout", {});
  assert.equal((await fetch(origin + "/data", { headers })).status, 401);
});
