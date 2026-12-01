(() => {
const $ = (s) => document.querySelector(s), app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const j = (p, o = {}) => fetch("/api/admin/" + p, { ...o, headers: { "content-type": "application/json", ...(o.headers || {}) } }).then((r) => r.json());
const toast = (t) => { const e = $("#toast"); e.textContent = t; e.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("show"), 1800); };
const fmt = (t) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
$("#out").onclick = async () => { await j("logout"); location.reload(); };

async function boot() {
  const s = await j("status");
  if (s.error && !("setup" in s)) { app.innerHTML = `<h1>Setup needed</h1><p class="lede">${esc(s.error)}</p>`; return; }
  if (!s.authed) return authView(s.setup);
  $("#out").style.display = ""; route();
}
function authView(setup) {
  app.innerHTML = `<p class="eyebrow rise">Studio</p><h1 class="rise" style="--d:.1s">${setup ? "Welcome back." : "Set your<br>password."}</h1>
  <form class="panel rise" style="--d:.2s" id="f"><div class="field"><label>${setup ? "Password" : "Choose a password (8+ characters)"}</label><input type="password" id="pw" autocomplete="${setup ? "current-password" : "new-password"}" autofocus></div><button class="btn solid">${setup ? "Sign in" : "Create & sign in"}</button><p class="err" id="e"></p></form>`;
  $("#f").onsubmit = async (e) => { e.preventDefault(); const r = await j(setup ? "login" : "setup", { method: "POST", body: JSON.stringify({ password: $("#pw").value }) }); if (r.ok) location.reload(); else $("#e").textContent = r.error; };
}
const route = () => { const m = location.hash.match(/^#\/p\/(\w+)/); m ? projectView(m[1]) : location.hash === "#/pics" ? picsView() : listView(); };
addEventListener("hashchange", () => { if ($("#out").style.display !== "none") route(); });

async function listView() {
  const r = await j("projects");
  app.innerHTML = `<p class="eyebrow rise">Studio</p><h1 class="rise" style="--d:.1s">Projects</h1>
  <button class="btn solid rise" style="--d:.2s" id="new">+ New project</button> <a class="btn rise" style="--d:.25s" href="#/pics">My Pics</a>
  <div class="rows">${r.projects.map((p) => `<a class="row" href="#/p/${p.id}"><div class="thumb">${p.cover ? `<img src="/api/img/${p.id}/${p.cover}/t" alt="">` : ""}</div><div><div class="t">${esc(p.title)}</div><div class="s">${esc(p.client || "No client name")} · ${p.count} photos · ${p.checked} checked · ${p.tossed} tossed</div></div><span class="badge ${p.submittedAt ? "go" : ""}">${p.submittedAt ? "Submitted" : p.count ? "Waiting on client" : "Empty"}</span></a>`).join("") || `<p class="lede" style="margin-top:24px">No projects yet.</p>`}</div>`;
  $("#new").onclick = () => {
    const d = document.createElement("dialog");
    d.innerHTML = `<h2>New project</h2><div class="field"><label>Project title</label><input id="t" placeholder="Smith Family Session"></div><div class="field"><label>Client name</label><input id="c"></div><div class="field"><label>Note to client (optional)</label><textarea id="n"></textarea></div><div style="display:flex;gap:10px"><button class="btn solid" id="ok">Create</button><button class="btn ghost" id="no">Cancel</button></div>`;
    document.body.appendChild(d); d.showModal(); d.querySelector("#no").onclick = () => d.remove();
    d.querySelector("#ok").onclick = async () => { const r = await j("projects", { method: "POST", body: JSON.stringify({ title: d.querySelector("#t").value, client: d.querySelector("#c").value, note: d.querySelector("#n").value }) }); location.hash = "#/p/" + r.project.id; };
  };
}

async function picsView() {
  const r = await fetch("/api/pics").then((x) => x.json());
  app.innerHTML = `<a class="eyebrow" href="#">&larr; All projects</a><h1 style="margin-top:20px">My Pics</h1><p class="lede">Your favorite photos. They show on <a href="/pics" target="_blank" style="text-decoration:underline">/pics</a>. Tap a photo's caption to edit it. Use the arrow to move a photo to the front.</p>
  <div class="drop" id="drop"><p style="font-weight:700;color:var(--ink)">Drop photos here or tap to choose</p><input type="file" id="fi" accept="image/*" multiple hidden><div class="prog"><i id="pg"></i></div><p class="hint" id="pt" style="margin-top:8px"></p></div>
  <div class="agrid" style="grid-template-columns:repeat(auto-fill,minmax(190px,1fr))">${r.pics.map((x) => `<div><div class="acard"><img loading="lazy" src="/api/img/pics/${x.id}/t" alt=""><button class="del" data-del="${x.id}">&times;</button></div><div style="display:flex;justify-content:space-between;gap:6px;margin-top:6px;font-size:12px;color:var(--ink-dim)"><span data-cap="${x.id}" data-v="${esc(x.caption)}" style="cursor:pointer">${esc(x.caption) || "+ caption"}</span><button data-front="${x.id}" title="Move to front">&#8679;</button></div></div>`).join("")}</div>`;
  document.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => { if (confirm("Remove this photo?")) { await j("pics/" + b.dataset.del, { method: "DELETE" }); picsView(); } });
  document.querySelectorAll("[data-front]").forEach((b) => b.onclick = async () => { await j("pics/" + b.dataset.front, { method: "PUT", body: JSON.stringify({ front: true }) }); picsView(); });
  document.querySelectorAll("[data-cap]").forEach((b) => b.onclick = async () => { const v = prompt("Caption", b.dataset.v); if (v === null) return; await j("pics/" + b.dataset.cap, { method: "PUT", body: JSON.stringify({ caption: v }) }); picsView(); });
  const drop = $("#drop"), fi = $("#fi");
  drop.onclick = () => fi.click(); drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); }; drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); upload(null, [...e.dataTransfer.files]); };
  fi.onchange = () => upload(null, [...fi.files]);
}
function resize(img, max, q) {
  return new Promise((res) => {
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    c.toBlob((b) => res({ blob: b, w: c.width, h: c.height }), "image/jpeg", q);
  });
}
const load = (file) => new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("unreadable")); i.src = u; });

async function projectView(id) {
  const r = await j("projects/" + id);
  if (r.error) { location.hash = ""; return; }
  const p = r.project, sel = r.sel, link = location.origin + "/gallery?t=" + p.token;
  const checked = p.photos.filter((x) => sel.photos[x.id]?.decision === "check");
  const favs = p.photos.filter((x) => sel.photos[x.id]?.fav);
  const report = (favs.length ? "FAVORITES\n" + favs.map((x) => x.name).join("\n") + "\n\n" : "") + checked.map((x) => `${x.name}\t${sel.photos[x.id].edit === "unedited" ? "UNEDITED" : "EDITED"}${sel.photos[x.id].comment ? "\t" + sel.photos[x.id].comment.replace(/\s+/g, " ") : ""}`).join("\n");
  app.innerHTML = `<a class="eyebrow" href="#">&larr; All projects</a><h1 style="margin-top:20px">${esc(p.title)}</h1>
  <p class="lede">${esc(p.client || "")}${sel.submittedAt ? ` · <b style="color:var(--ink)">Submitted ${fmt(sel.submittedAt)}</b>` : ""}</p>
  <div class="linkbox"><code id="lk">${esc(link)}</code><button class="btn small" id="cp">Copy client link</button><a class="btn small ghost" target="_blank" href="${esc(link)}">Preview</a></div>
  <div class="drop" id="drop"><p style="font-weight:700;color:var(--ink)">Drop photos here or tap to choose</p><p class="hint" style="margin-top:6px">JPG, PNG or WebP. Each is resized for the web (2400px) before upload.</p><input type="file" id="fi" accept="image/*" multiple hidden><div class="prog"><i id="pg"></i></div><p class="hint" id="pt" style="margin-top:8px"></p></div>
  <div class="agrid">${p.photos.map((x) => { const d = sel.photos[x.id]?.decision; return `<div class="acard"><img loading="lazy" src="/api/img/${p.id}/${x.id}/t" alt="">${sel.photos[x.id]?.fav ? `<span class="mk" style="left:6px;right:auto;background:#e11d2e;color:#fff">&#9829;</span>` : ""}${d ? `<span class="mk ${d === "x" ? "x" : ""}">${d === "check" ? "&#10003; " + (sel.photos[x.id].edit === "unedited" ? "UNEDITED" : "EDITED") : "&#10005;"}</span>` : ""}<button class="del" data-del="${x.id}">&times;</button></div>`; }).join("")}</div>
  <h2 style="margin-top:60px">Client picks</h2>
  ${p.photos.length ? `<p class="lede" style="margin:8px 0 0">${favs.length} ♥ favorites · ${checked.length} to edit · ${p.photos.filter((x) => sel.photos[x.id]?.decision === "x").length} tossed · ${p.photos.filter((x) => !sel.photos[x.id]?.decision).length} undecided</p>` : ""}
  ${sel.message ? `<p class="lede" style="margin-top:12px">Client message: “${esc(sel.message)}”</p>` : ""}
  ${checked.length ? `<table><tr><th>File</th><th>Delivery</th><th>Comment</th></tr>${checked.map((x) => `<tr><td>${esc(x.name)}</td><td>${sel.photos[x.id].edit === "unedited" ? "Unedited" : "Edited"}</td><td>${esc(sel.photos[x.id].comment || "")}</td></tr>`).join("")}</table><div style="margin:18px 0;display:flex;gap:10px"><button class="btn small" id="cr">Copy list</button><button class="btn small ghost" id="csv">Download CSV</button></div><pre>${esc(report)}</pre>` : `<p class="hint" style="margin-top:12px">No checked photos yet.</p>`}
  ${p.photos.filter((x) => sel.photos[x.id]?.comment && sel.photos[x.id].decision !== "check").length ? `<h2 style="margin-top:40px;font-size:18px">Comments on other photos</h2><table>${p.photos.filter((x) => sel.photos[x.id]?.comment && sel.photos[x.id].decision !== "check").map((x) => `<tr><td>${esc(x.name)}</td><td>${sel.photos[x.id].decision === "x" ? "Tossed" : "Undecided"}</td><td>${esc(sel.photos[x.id].comment)}</td></tr>`).join("")}</table>` : ""}
  <div style="margin-top:70px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn small ghost" id="rn">Edit details</button><button class="btn small ghost" id="dp">Delete project</button></div>`;
  $("#cp").onclick = () => navigator.clipboard.writeText(link).then(() => toast("Link copied"));
  const cr = $("#cr"); if (cr) { cr.onclick = () => navigator.clipboard.writeText(report).then(() => toast("List copied")); $("#csv").onclick = () => { const rows = [["file", "delivery", "comment"], ...checked.map((x) => [x.name, sel.photos[x.id].edit || "edited", sel.photos[x.id].comment || ""])]; const b = new Blob([rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n")], { type: "text/csv" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = p.title.replace(/\W+/g, "-") + "-picks.csv"; a.click(); }; }
  document.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => { if (confirm("Delete this photo?")) { await j(`projects/${id}/photos/${b.dataset.del}`, { method: "DELETE" }); projectView(id); } });
  $("#dp").onclick = async () => { if (confirm("Delete this whole project and all photos?")) { await j("projects/" + id, { method: "DELETE" }); location.hash = ""; } };
  $("#rn").onclick = async () => { const t = prompt("Title", p.title); if (t === null) return; const c = prompt("Client", p.client); if (c === null) return; const n = prompt("Note to client", p.note); await j("projects/" + id, { method: "PUT", body: JSON.stringify({ title: t, client: c, note: n ?? p.note }) }); projectView(id); };
  const drop = $("#drop"), fi = $("#fi");
  drop.onclick = () => fi.click();
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); }; drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); upload(id, [...e.dataTransfer.files]); };
  fi.onchange = () => upload(id, [...fi.files]);
}
async function upload(id, files) {
  files = files.filter((f) => f.type.startsWith("image/")).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!files.length) return toast("No images found");
  let done = 0, fail = [];
  for (const f of files) {
    $("#pt").textContent = `Uploading ${done + 1} of ${files.length}: ${f.name}`;
    try {
      const img = await load(f), full = await resize(img, 2400, 0.88), th = await resize(img, 700, 0.8);
      const fd = new FormData(); fd.append("full", full.blob); fd.append("thumb", th.blob); fd.append("name", f.name); fd.append("w", full.w); fd.append("h", full.h);
      const r = await fetch(id ? `/api/admin/projects/${id}/photos` : "/api/admin/pics", { method: "POST", body: fd });
      if (!r.ok) throw new Error((await r.json()).error || r.status);
    } catch (e) { fail.push(f.name); }
    done++; $("#pg").style.width = (done / files.length * 100) + "%";
  }
  toast(fail.length ? `${fail.length} failed: ${fail.slice(0, 3).join(", ")}` : `${files.length} uploaded`);
  id ? projectView(id) : picsView();
}
boot();
})();
