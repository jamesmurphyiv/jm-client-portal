(() => {
const $ = (s) => document.querySelector(s);
const token = new URLSearchParams(location.search).get("t") || "";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let D, filter = "all", cur = -1;
const api = (p, body) => fetch("/api/g/" + token + p, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}).then((r) => r.json());
const toast = (t) => { const e = $("#toast"); e.textContent = t; e.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("show"), 1600); };
const S = (id) => D.sel.photos[id] || (D.sel.photos[id] = {});
const locked = () => !!D.sel.submittedAt;
const counts = () => { let c = 0, x = 0; D.photos.forEach((p) => { const d = S(p.id).decision; if (d === "check") c++; else if (d === "x") x++; }); return { c, x, u: D.photos.length - c - x }; };

async function init() {
  D = await api("");
  if (D.error) { $("#app").innerHTML = `<p class="eyebrow">Private gallery</p><h1>Link not found</h1><p class="lede">${esc(D.error)} Ask James for a fresh link.</p>`; return; }
  document.title = D.title + " · James Murphy";
  render();
}
function render() {
  const { c, x, u } = counts();
  const list = D.photos.filter((p) => { const d = S(p.id).decision; return filter === "all" || (filter === "check" && d === "check") || (filter === "x" && d === "x") || (filter === "u" && !d); });
  const ed = D.photos.filter((p) => S(p.id).decision === "check");
  const edN = ed.filter((p) => S(p.id).edit === "unedited").length;
  $("#app").innerHTML = `
  <p class="eyebrow rise">${esc(D.client ? "Prepared for " + D.client : "Client gallery")}</p>
  <h1 class="rise" style="--d:.1s">${esc(D.title)}</h1>
  ${D.note ? `<p class="lede rise" style="--d:.2s">${esc(D.note)}</p>` : ""}
  <div class="stats rise" style="--d:.3s"><div><b>${D.photos.length}</b><span>Photos</span></div><div><b>${c}</b><span>Checked</span></div><div><b>${x}</b><span>Tossed</span></div><div><b>${u}</b><span>Left to review</span></div></div>
  <p class="hint">Tap &#10003; on a photo to move it on to editing. Tap &#10005; to throw it out. Open any photo to leave a comment.</p>
  ${D.sel.submittedAt ? `<div class="done"><div><p class="eyebrow">Submitted</p><p class="lede" style="margin-top:6px">Thanks. James has your picks. Need to change something?</p></div><button class="btn" id="reopen">Reopen &amp; edit</button></div>` : ""}
  <div class="bar"><div class="tabs">${[["all", "All " + D.photos.length], ["check", "Checked " + c], ["x", "Tossed " + x], ["u", "Undecided " + u]].map(([k, l]) => `<button class="tab ${filter === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
   <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${c ? `<span class="eyebrow">All checked:</span><div class="seg" style="min-width:210px"><button data-all="edited" class="${edN === 0 ? "on" : ""}">Edited</button><button data-all="unedited" class="${edN === ed.length ? "on" : ""}">Unedited</button></div>` : ""}
   ${locked() ? "" : `<button class="btn solid small" id="sub" ${c ? "" : "disabled"}>Submit picks</button>`}</div></div>
  <div class="grid">${list.map((p) => { const s = S(p.id), i = D.photos.indexOf(p); return `<div class="card ${s.decision === "x" ? "x" : ""}" data-i="${i}">
    <img loading="lazy" src="/api/img/${D.id}/${p.id}/t" alt="" ${p.w && p.h ? `width="${p.w}" height="${p.h}"` : ""}>
    ${s.decision === "check" ? `<span class="pill">${s.edit === "unedited" ? "Unedited" : "Edited"}</span>` : s.decision === "x" ? `<span class="pill no">Tossed</span>` : ""}
    ${s.comment ? `<span class="cm">&#9998;</span>` : ""}
    <div class="acts"><button class="circ ck ${s.decision === "check" ? "sel" : ""}" data-d="check" data-i="${i}" aria-label="Check">&#10003;</button><button class="circ xx ${s.decision === "x" ? "sel" : ""}" data-d="x" data-i="${i}" aria-label="Toss">&#10005;</button></div></div>`; }).join("") || `<p class="lede">Nothing here.</p>`}</div>`;
}
async function setDec(i, d) {
  if (locked()) return toast("Submitted. Reopen to change.");
  const p = D.photos[i], s = S(p.id);
  s.decision = s.decision === d ? null : d;
  if (s.decision === "check" && !s.edit) s.edit = D.sel.defaultEdit || "edited";
  render(); if (cur >= 0) lbRender();
  api("/photo/" + p.id, { decision: s.decision, edit: s.edit }).then((r) => r.error && toast(r.error));
}
document.addEventListener("click", async (e) => {
  const t = e.target.closest("button,.card"); if (!t) return;
  if (t.dataset.d) { e.stopPropagation(); return setDec(+t.dataset.i, t.dataset.d); }
  if (t.dataset.f) { filter = t.dataset.f; return render(); }
  if (t.dataset.all) { if (locked()) return; const r = await api("/all-edit", { edit: t.dataset.all }); D.sel = r.sel; toast("All checked set to " + t.dataset.all); return render(); }
  if (t.id === "reopen") { await api("/reopen", {}); D.sel.submittedAt = null; return render(); }
  if (t.id === "sub") return submit();
  if (t.classList.contains("card")) return open(+t.dataset.i);
});
function submit() {
  const { c, x, u } = counts();
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `<p class="eyebrow">Submit picks</p><h2 style="margin:10px 0">Send to James?</h2><p class="lede">${c} checked, ${x} tossed${u ? `, ${u} not reviewed (treated as not picked)` : ""}.</p><div class="field"><label>Message (optional)</label><textarea id="sm" placeholder="Anything overall?"></textarea></div><div style="display:flex;gap:10px"><button class="btn solid" id="go">Submit</button><button class="btn ghost" id="no">Keep reviewing</button></div>`;
  document.body.appendChild(dlg); dlg.showModal();
  dlg.querySelector("#no").onclick = () => dlg.remove();
  dlg.querySelector("#go").onclick = async () => { await api("/submit", { message: dlg.querySelector("#sm").value }); D.sel.submittedAt = Date.now(); dlg.remove(); render(); scrollTo({ top: 0, behavior: "smooth" }); toast("Submitted"); };
}
/* lightbox */
function open(i) { cur = i; $("#lb").classList.add("open"); document.body.classList.add("modal-open"); lbRender(); }
function close() { saveCm(); cur = -1; $("#lb").classList.remove("open"); document.body.classList.remove("modal-open"); render(); }
function lbRender() {
  const p = D.photos[cur], s = S(p.id);
  $("#lbImg").src = `/api/img/${D.id}/${p.id}/f`;
  $("#lbCount").textContent = `${cur + 1} / ${D.photos.length}`; $("#lbName").textContent = p.name;
  $("#lbCk").classList.toggle("sel", s.decision === "check"); $("#lbNo").classList.toggle("sel", s.decision === "x");
  $("#lbEditWrap").style.display = s.decision === "check" ? "" : "none";
  $("#lbEd").classList.toggle("on", s.edit !== "unedited"); $("#lbUn").classList.toggle("on", s.edit === "unedited");
  $("#lbCm").value = s.comment || ""; $("#lbCm").disabled = locked();
  [1, -1].forEach((d) => { const q = D.photos[cur + d]; if (q) new Image().src = `/api/img/${D.id}/${q.id}/f`; });
}
function saveCm() {
  if (cur < 0 || locked()) return;
  const p = D.photos[cur], s = S(p.id), v = $("#lbCm").value;
  if ((s.comment || "") === v) return;
  s.comment = v; api("/photo/" + p.id, { comment: v }).then((r) => toast(r.error || "Comment saved"));
}
const go = (d) => { saveCm(); const n = cur + d; if (n >= 0 && n < D.photos.length) { cur = n; lbRender(); } };
$("#lbX").onclick = close; $("#lbP").onclick = () => go(-1); $("#lbN").onclick = () => go(1);
$("#lbCk").onclick = () => setDec(cur, "check"); $("#lbNo").onclick = () => setDec(cur, "x");
const setEdit = (v) => { if (locked()) return; const s = S(D.photos[cur].id); s.edit = v; lbRender(); api("/photo/" + D.photos[cur].id, { edit: v }); };
$("#lbEd").onclick = () => setEdit("edited"); $("#lbUn").onclick = () => setEdit("unedited");
$("#lbCm").addEventListener("blur", saveCm);
document.addEventListener("keydown", (e) => {
  if (cur < 0 || e.target.tagName === "TEXTAREA") return;
  if (e.key === "Escape") close(); else if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
  else if (e.key === "y" || e.key === "Y" || e.key === "Enter") setDec(cur, "check"); else if (e.key === "x" || e.key === "X") setDec(cur, "x");
});
init();
})();
