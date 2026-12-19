const $ = (s) => document.querySelector(s),
  dialog = $("dialog"),
  e = (s) =>
    String(s ?? "").replace(/[<>"'&]/g, (c) => "&#" + c.charCodeAt(0) + ";"),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  icons = () => lucide.createIcons(),
  id = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
let db,
  page = "Inventory",
  box = "",
  cat = "",
  stock = "",
  search = "",
  view = localStorage.view || "grid",
  sort = "Default order",
  timer;
const categories = {
  Paints: "palette",
  "Model making": "boxes",
  Airbrush: "spray-can",
  CNC: "drill",
  Woodworking: "trees",
  Metalworking: "anvil",
  Hardware: "nut",
  Electronics: "cpu",
  "Art supplies": "brush",
  Tools: "wrench",
};
const cats = () => [
  ...new Set([...Object.keys(categories), ...db.items.map((x) => x.cat)]),
];
const low = (x) => x.qty <= x.min,
  locate = (x) => db.boxes.find((b) => b.id === x.box),
  lookup = (x) => db.items.find((a) => a.id === x);
const list = () => [...db.items.filter(low), ...db.shopping];
const btn = (a, t, i = "", v = "", cls = "") =>
  `<button type="button" class="${cls}" data-a="${a}" data-v="${e(v)}">${i ? icon(i) : ""}${e(t)}</button>`;
const ib = (a, i, title, v = "", cls = "") =>
  `<button type="button" class="square ${cls}" title="${e(title)}" aria-label="${e(title)}" data-a="${a}" data-v="${e(v)}">${icon(i)}</button>`;
const logo =
  '<div class="logo"><span>' + icon("box") + "</span>HobbyVault</div>";
function notify(t) {
  (dialog.open ? dialog : document.body).append($("#toast"));
  $("#toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3500);
}
function modal(title, html, submit, save = "Save changes") {
  if ($("#toast")) document.body.append($("#toast"));
  dialog.innerHTML = `<header><h2>${e(title)}</h2>${ib("close", "x", "Close")}</header><form>${html}${submit ? '<button class="primary wide">' + save + "</button>" : ""}</form>`;
  dialog.querySelector("form").onsubmit = async (ev) => {
    ev.preventDefault();
    if (!submit) return;
    const f = ev.currentTarget,
      b = f.querySelector(".primary");
    b.disabled = true;
    try {
      await submit(Object.fromEntries(new FormData(f)));
    } catch (err) {
      notify(err.message);
    } finally {
      b.disabled = false;
    }
  };
  dialog.onclose = () => {
    const t = $("#toast");
    if (t) document.body.append(t);
  };
  if (!dialog.open) dialog.showModal();
  icons();
}
async function request(path, data, method = "POST") {
  const r = await fetch(
    "/" + path,
    data
      ? {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (r.status === 409) {
    await init();
    throw Error("Inventory changed on another device. Please retry.");
  }
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Sign in again or check your password"
        : r.status === 429
          ? "Try again in one minute"
          : "Could not save. Check the connection and fields.",
    );
  return r.headers.get("content-type")?.includes("json") ? r.json() : null;
}
async function save(patch, msg = "Saved") {
  const next = { ...db, ...patch };
  const { rev } = await request("data", next, "PUT");
  db = { ...next, rev };
  dialog.close();
  render();
  notify(msg);
}
async function init() {
  const r = await fetch("/data");
  if (r.status === 401) {
    $("aside").innerHTML = $("main").innerHTML = "";
    modal(
      "HobbyVault",
      '<label>Workshop password<input name="password" type="password" required></label>',
      async (d) => {
        await request("login", d);
        dialog.close();
        await init();
      },
      "Sign in",
    );
    dialog.querySelector("header button").remove();
    dialog.oncancel = (ev) => ev.preventDefault();
    return;
  }
  dialog.oncancel = null;
  db = await r.json();
  dialog.close();
  route();
}
function route() {
  box = location.pathname.split("/t/")[1] || "";
  page = box
    ? "Container"
    : {
        "#containers": "Containers",
        "#shopping": "Shopping list",
        "#tags": "NFC tags",
      }[location.hash] || "Inventory";
  search = cat = stock = "";
  render();
}
window.onpopstate = route;
function go(path) {
  history.pushState({}, "", path);
  route();
  scrollTo(0, 0);
}
function render() {
  const b = db.boxes.find((x) => x.id === box),
    inv = page === "Inventory",
    inside = page === "Container",
    shop = page === "Shopping list",
    tags = page === "NFC tags";
  $("aside").classList.remove("open");
  const nav = (name, i, path, count, active) =>
    `<button data-a="go" data-v="${path}" class="${active ? "active" : ""}">${icon(i)}${name}${count != null ? "<small>" + count + "</small>" : ""}</button>`;
  $("aside").innerHTML =
    logo +
    "<nav>" +
    nav("Inventory", "layout-grid", "/", null, inv && !cat) +
    nav(
      "Containers",
      "archive",
      "/#containers",
      null,
      inside || page === "Containers",
    ) +
    nav("NFC tags", "nfc", "/#tags", null, tags) +
    nav("Shopping list", "shopping-cart", "/#shopping", list().length, shop) +
    '</nav><h4>Categories</h4><nav class="cats">' +
    cats()
      .map(
        (c, i) =>
          `<button data-a="category" data-v="${e(c)}" class="${cat === c ? "active" : ""}"><b style="background:${["#5086eb", "#9b78ce", "#e49456", "#40aca2", "#b18a65", "#8696af", "#eb7178", "#e5b636", "#d975b6", "#68ab63"][i % 10]}"></b>${e(c)}<small>${db.items.filter((x) => x.cat === c).length}</small></button>`,
      )
      .join("") +
    "</nav><footer>" +
    btn("settings", "Settings", "settings") +
    '<div class="profile"><span>' +
    icon("warehouse") +
    "</span><div>My workshop<small>" +
    (db.demo ? "Demo data" : "Private inventory") +
    "</small></div></div></footer>";
  $("main").innerHTML =
    `<div class="mobile">${ib("menu", "menu", "Menu")}${logo}</div>
 ${inside ? btn("go", "Containers", "arrow-left", "/#containers") : ""}
 <header><h1>${e(b?.name || page)}</h1>${b ? ib("editbox", "pencil", "Edit container", box) + ib("label", "nfc", "NFC & QR label", box) : ""}${btn(shop ? "shop" : inv || inside ? "new" : "editbox", shop || inv || inside ? "Add item" : "Add container", "plus", "", "primary")}</header>
 ${b ? "<p>" + e(b.place) + "</p>" : ""}
 ${
   inv
     ? `<section class="stats">${[
         ["package", "Total items", db.items.length, "all"],
         ["archive", "Containers", db.boxes.length, "boxes"],
         ["shapes", "Categories", cats().length, "cats"],
         ["triangle-alert", "Low stock", db.items.filter(low).length, "low"],
       ]
         .map(
           ([i, l, n, a]) =>
             `<button data-a="${a}"><span>${icon(i)}</span><div>${l}<strong>${n}</strong></div></button>`,
         )
         .join("")}</section>`
     : ""
 }
 ${tags ? "<p>Choose a container to program a sticker or print a QR label.</p>" : ""}
 ${shop ? "<p>Low stock appears here automatically. Update quantities after restocking.</p>" : ""}
 <section class="toolbar"><label class="search">${icon("search")}<input type="search" placeholder="Search ${inside || inv ? "inventory" : shop ? "shopping list" : "containers"}…" aria-label="Search"></label>
 ${inv || inside ? btn("filter", "Filters", "sliders-horizontal") + ib("sort", "arrow-up-down", "Sort items") + '<div class="views">' + ib("view", "layout-grid", "Grid view", "grid", view === "grid" ? "sel" : "") + ib("view", "list", "List view", "list", view === "list" ? "sel" : "") + "</div>" : ""}</section><div id="results"></div>`;
  $(".search input").value = search;
  $(".search input").oninput = (ev) => {
    search = ev.target.value;
    results();
  };
  if (inside && !b) {
    $("#results").textContent = "Unknown or retired tag.";
    $(".toolbar").remove();
    $("main header .primary").remove();
    icons();
    return;
  }
  results();
}
function results() {
  const match = (x) =>
    search
      .toLowerCase()
      .split(/\s+/)
      .every((w) => x.toLowerCase().includes(w));
  const shop = page === "Shopping list";
  if (["Containers", "NFC tags"].includes(page)) {
    $("#results").innerHTML =
      '<div class="grid">' +
      db.boxes
        .filter((b) => match(b.name + " " + b.place))
        .map(
          (b) =>
            `<article><button class="box" data-a="${page === "Containers" ? "open" : "label"}" data-v="${b.id}">${icon(page === "Containers" ? "archive" : "nfc")}<strong>${e(b.name)}</strong>${e(b.place)}</button><div class="bottom">${db.items.filter((x) => x.box === b.id).length} items ${ib("label", "qr-code", "Label", b.id)}${ib("editbox", "pencil", "Edit", b.id)}</div></article>`,
        )
        .join("") +
      "</div>";
  } else {
    let items = (shop ? list() : db.items).filter(
      (x) =>
        (!box || x.box === box) &&
        (!cat || x.cat === cat) &&
        (!stock || (stock === "Low stock" ? low(x) : !low(x))) &&
        match(
          [
            x.name,
            x.cat,
            x.detail,
            x.notes,
            locate(x)?.name,
            locate(x)?.place,
          ].join(" "),
        ),
    );
    if (sort === "Name") items.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "Quantity") items.sort((a, b) => a.qty - b.qty);
    $("#results").innerHTML =
      (cat || stock
        ? btn(
            "clear",
            [cat, stock].filter(Boolean).join(" · "),
            "x",
            "",
            "chip",
          )
        : "") +
      `<div class="${shop ? "list" : view}">${items.map((x) => (x.qty == null ? "<article>" + btn("done", x.name, "square", x.id) + "</article>" : card(x))).join("")}</div>`;
  }
  if (!$("#results article"))
    $("#results").insertAdjacentHTML(
      "beforeend",
      '<p class="empty">No results. Try a different search or add a new entry.</p>',
    );
  icons();
}
const picture = (x) =>
  x.photo
    ? '<img loading="lazy" src="/photo/' + e(x.photo) + '" alt="">'
    : x.art
      ? illustration(x.art)
      : icon(Object.hasOwn(categories, x.cat) ? categories[x.cat] : "package");
function card(x) {
  return `<article><button class="card" data-a="item" data-v="${x.id}">
<div class="pic">${picture(x)}${low(x) ? "<small>" + (x.qty ? "Low stock" : "Out of stock") + "</small>" : ""}</div>
<div class="info"><strong>${e(x.name)}</strong><small>${e(x.detail || x.cat)}</small></div>
<div class="bottom"><span>${icon("archive")}${e(locate(x)?.name || "Unassigned")}</span><b>${x.qty} ${e(x.unit)}</b></div></button>${ib("edit", "ellipsis", "Edit " + x.name, x.id, "dots")}</article>`;
}
const field = (label, k, v = "", extra = "") =>
  `<label>${label}<input name="${k}" value="${e(v)}" ${extra}></label>`;
const select = (label, k, v, a) =>
  `<label>${label}<select name="${k}">${a
    .map((t) => {
      const [key, name] = typeof t === "string" ? [t, t] : t;
      return (
        '<option value="' +
        e(key) +
        '" ' +
        (key === v ? "selected" : "") +
        ">" +
        e(name) +
        "</option>"
      );
    })
    .join("")}</select></label>`;
const replace = (a, x) =>
  a.some((t) => t.id === x.id)
    ? a.map((t) => (t.id === x.id ? x : t))
    : [x, ...a];
async function photo(file) {
  const img = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    s = Math.min(1, 1280 / Math.max(img.width, img.height));
  canvas.width = img.width * s;
  canvas.height = img.height * s;
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return (
    await request("photo", { data: canvas.toDataURL("image/jpeg", 0.84) })
  ).id;
}
function edit(x = {}) {
  const num = 'type="number" step="any" min="0" required';
  modal(
    x.id ? "Edit item" : "Add item",
    field("Item name", "name", x.name, "required") +
      field("Brand, model or specifications", "detail", x.detail) +
      field("Category", "cat", x.cat || cat, 'list="categories" required') +
      '<datalist id="categories">' +
      cats()
        .map((c) => "<option>" + e(c) + "</option>")
        .join("") +
      "</datalist>" +
      select("Container", "box", x.box ?? box, [
        ["", "Unassigned"],
        ...db.boxes.map((b) => [b.id, b.name + " · " + b.place]),
      ]) +
      '<div class="fields">' +
      field("Quantity", "qty", x.qty ?? 1, num) +
      field("Unit", "unit", x.unit || "pcs", "required") +
      field("Low at", "min", x.min ?? 0, num) +
      "</div>" +
      field("Notes", "notes", x.notes) +
      '<label>Photo<input type="file" accept="image/*" name="file"></label>' +
      (x.id ? btn("delete", "Delete item", "trash-2", x.id, "danger") : ""),
    async (d) => {
      const { file, ...values } = d;
      const item = { id: id(), ...x, ...values, qty: +d.qty, min: +d.min };
      if (file.size) item.photo = await photo(file);
      await save({ items: replace(db.items, item) });
    },
    x.id ? "Save changes" : "Add item",
  );
}
function detail(x) {
  modal(
    x.name,
    '<div class="pic">' +
      picture(x) +
      "</div><p>" +
      e([x.cat, x.detail, x.notes].filter(Boolean).join(" · ")) +
      "</p>" +
      (x.box
        ? btn(
            "open",
            locate(x).name + " · " + locate(x).place,
            "archive",
            x.box,
          )
        : "Unassigned") +
      '<div class="quantity">' +
      ib("minus", "minus", "Decrease", x.id) +
      "<strong>" +
      x.qty +
      " " +
      e(x.unit) +
      "</strong>" +
      ib("plus", "plus", "Increase", x.id) +
      "</div>" +
      btn("edit", "Edit or move item", "pencil", x.id, "primary wide"),
  );
}
function label(b) {
  const url = (db.base || location.origin) + "/t/" + b.id;
  modal(
    "NFC & QR label",
    `<div id="print"><img src="/qr?url=${encodeURIComponent(url)}"><div><strong>${e(b.name)}</strong><br>${e(b.place)}</div></div>
 <p>In NFC Tools choose Write → Add a record → URL. Paste this link, tap Write and hold the top of your iPhone near the sticker.</p>
 ${field("Tag URL", "url", url, "readonly")}${btn("copy", "Copy link", "copy")}
 ${field("Label width (mm)", "width", localStorage.width || 62, "type=number min=30 max=210 required")}`,
    (d) => {
      localStorage.width = d.width;
      $("#print").style.width = d.width + "mm";
      window.print();
    },
    "Print label",
  );
}
document.onclick = async (ev) => {
  const button = ev.target.closest("button[data-a]");
  if (!button) return;
  const { a, v } = button.dataset,
    x = lookup(v),
    b = db.boxes.find((t) => t.id === v);
  button.disabled = true;
  try {
    switch (a) {
      case "menu":
        $("aside").classList.add("open");
        break;
      case "close":
        dialog.close();
        break;
      case "go":
        go(v);
        break;
      case "category":
        go("/");
        cat = v;
        render();
        break;
      case "all":
        go("/");
        break;
      case "low":
        stock = "Low stock";
        cat = "";
        render();
        break;
      case "boxes":
        go("/#containers");
        break;
      case "cats":
        modal(
          "Categories",
          cats()
            .map((c) => btn("category", c, "tag", c, "wide"))
            .join(""),
        );
        break;
      case "view":
        view = localStorage.view = v;
        render();
        break;
      case "clear":
        cat = stock = "";
        render();
        break;
      case "filter":
        modal(
          "Filters",
          select("Category", "cat", cat, [["", "All categories"], ...cats()]) +
            select("Availability", "stock", stock, [
              ["", "All stock"],
              "In stock",
              "Low stock",
            ]),
          (d) => {
            cat = d.cat;
            stock = d.stock;
            dialog.close();
            render();
          },
          "Apply filters",
        );
        break;
      case "sort":
        modal(
          "Sort by",
          select("Order", "sort", sort, ["Default order", "Name", "Quantity"]),
          (d) => {
            sort = d.sort;
            dialog.close();
            render();
          },
          "Apply",
        );
        break;
      case "open":
        dialog.close();
        go("/t/" + v);
        break;
      case "item":
        detail(x);
        break;
      case "new":
        edit();
        break;
      case "edit":
        edit(x);
        break;
      case "plus":
      case "minus":
        await save({
          items: replace(db.items, {
            ...x,
            qty: Math.max(0, +(x.qty + (a === "plus" ? 1 : -1)).toFixed(8)),
          }),
        });
        detail(lookup(v));
        break;
      case "delete":
        if (confirm("Delete " + x.name + "?"))
          await save({ items: db.items.filter((t) => t.id !== v) });
        break;
      case "shop":
        modal(
          "Add to shopping list",
          field("Item and amount", "name", "", "required"),
          (d) => save({ shopping: [...db.shopping, { ...d, id: id() }] }),
          "Add to list",
        );
        break;
      case "done":
        await save({ shopping: db.shopping.filter((t) => t.id !== v) });
        break;
      case "editbox":
        modal(
          b ? "Edit container" : "Add container",
          field("Container name", "name", b?.name, "required") +
            field("Location, shelf or drawer", "place", b?.place) +
            (b && !db.items.some((x) => x.box === v)
              ? btn("remove", "Delete empty container", "trash", v, "danger")
              : ""),
          (d) => save({ boxes: replace(db.boxes, { id: v || id(), ...d }) }),
          b ? "Save changes" : "Add container",
        );
        break;
      case "remove":
        if (confirm("Delete container and retire its link?")) {
          await save({ boxes: db.boxes.filter((t) => t.id !== v) });
          go("/#containers");
        }
        break;
      case "label":
        label(b);
        break;
      case "copy":
        await navigator.clipboard.writeText($("[name=url]").value);
        notify("Link copied");
        break;
      case "settings":
        modal(
          "Settings",
          "<p>" +
            (db.demo
              ? "Demo workspace with sample supplies. Use your home server URL before writing permanent tags."
              : "Private workshop · " + e(db.base)) +
            "</p>" +
            btn("export", "Export inventory JSON", "download") +
            (!db.demo ? btn("logout", "Sign out", "log-out") : ""),
        );
        break;
      case "export": {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(db, null, 2)]),
        );
        link.download = "inventory.json";
        link.click();
        break;
      }
      case "logout":
        await request("logout", {});
        location.reload();
    }
  } catch (err) {
    notify(err.message);
  } finally {
    button.disabled = false;
  }
};
document.addEventListener("pointerdown", (ev) => {
  if (!ev.target.closest("aside")) $("aside").classList.remove("open");
});
init().catch((err) => notify(err.message));
