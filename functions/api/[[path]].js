// Client portal API. Storage: one Cloudflare KV namespace bound as PORTAL.
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
const rid = (n = 12) => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join(""); };
const enc = new TextEncoder();
async function hash(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" }, k, 256);
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const getJ = async (kv, k, d = null) => (await kv.get(k, "json")) ?? d;
const putJ = (kv, k, v) => kv.put(k, JSON.stringify(v));

export async function onRequest({ request, env, params }) {
  const kv = env.PORTAL;
  if (!kv) return J({ error: "Storage not connected (KV binding PORTAL missing)." }, 500);
  const path = (params.path || []).join("/");
  const parts = path.split("/");
  const m = request.method;
  const body = async () => { try { return await request.json(); } catch { return {}; } };
  const cookie = request.headers.get("cookie") || "";
  const sid = (cookie.match(/(?:^|; )sid=([^;]+)/) || [])[1];
  const authed = sid ? !!(await kv.get("sess:" + sid)) : false;

  // ---------- public: photos ----------
  if (parts[0] === "img" && m === "GET") {
    const [, pid, phid, size] = parts;
    if (size === "o") {
      let ob = await kv.get(`img:${pid}:${phid}:o`, "arrayBuffer");
      const q = new URL(request.url).searchParams.get("n") || "photo.jpg";
      const fn = q.replace(/[^A-Za-z0-9._ ()-]/g, "_").slice(0, 120);
      if (!ob) ob = await kv.get(`img:${pid}:${phid}:f`, "arrayBuffer");
      if (!ob) return new Response("Not found", { status: 404 });
      return new Response(ob, { headers: { "content-type": "image/jpeg", "content-disposition": `attachment; filename="${fn}"`, "cache-control": "public, max-age=3600" } });
    }
    const buf = await kv.get(`img:${pid}:${phid}:${size === "t" ? "t" : "f"}`, "arrayBuffer");
    if (!buf) return new Response("Not found", { status: 404 });
    return new Response(buf, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
  }

  // ---------- public: my pics ----------
  if (parts[0] === "pics" && m === "GET") return J({ pics: await getJ(kv, "pics", []) });

  // ---------- client ----------
  if (parts[0] === "g") {
    const token = parts[1];
    const pid = await kv.get("tok:" + token);
    if (!pid) return J({ error: "This gallery link isn't valid." }, 404);
    const proj = await getJ(kv, "project:" + pid);
    if (!proj) return J({ error: "Gallery not found." }, 404);
    let sel = await getJ(kv, "sel:" + pid, { photos: {}, submittedAt: null });
    if (m === "GET" && parts.length === 2) {
      return J({ id: pid, title: proj.title, client: proj.client, note: proj.note, photos: proj.photos.map((p) => ({ id: p.id, name: p.name, w: p.w, h: p.h })), sel });
    }
    if (m === "POST" && parts[2] === "photo") {
      if (sel.submittedAt) return J({ error: "Already submitted. Reopen to make changes." }, 409);
      const phid = parts[3];
      if (!proj.photos.find((p) => p.id === phid)) return J({ error: "No such photo" }, 404);
      const b = await body();
      const cur = sel.photos[phid] || {};
      if ("decision" in b) cur.decision = ["check", "x"].includes(b.decision) ? b.decision : null;
      if ("comment" in b) cur.comment = String(b.comment || "").slice(0, 2000);
      if ("fav" in b) cur.fav = !!b.fav;
      if ("edit" in b) cur.edit = b.edit === "unedited" ? "unedited" : "edited";
      cur.at = Date.now();
      sel.photos[phid] = cur;
      await putJ(kv, "sel:" + pid, sel);
      return J({ ok: true });
    }
    if (m === "POST" && parts[2] === "all-edit") {
      const b = await body();
      for (const [k, v] of Object.entries(sel.photos)) if (v.decision === "check") v.edit = b.edit === "unedited" ? "unedited" : "edited";
      sel.defaultEdit = b.edit === "unedited" ? "unedited" : "edited";
      await putJ(kv, "sel:" + pid, sel);
      return J({ ok: true, sel });
    }
    if (m === "POST" && parts[2] === "submit") {
      const b = await body();
      sel.submittedAt = Date.now();
      sel.message = String(b.message || "").slice(0, 3000);
      await putJ(kv, "sel:" + pid, sel);
      return J({ ok: true });
    }
    if (m === "POST" && parts[2] === "reopen") { sel.submittedAt = null; await putJ(kv, "sel:" + pid, sel); return J({ ok: true }); }
    return J({ error: "Bad request" }, 400);
  }

  // ---------- admin auth ----------
  if (parts[0] === "admin") {
    const cred = await getJ(kv, "admin:cred");
    if (parts[1] === "status") return J({ setup: !!cred, authed });
    if (parts[1] === "setup" && m === "POST") {
      if (cred) return J({ error: "Already set up." }, 403);
      const { password } = await body();
      if (!password || password.length < 8) return J({ error: "Use at least 8 characters." }, 400);
      const salt = rid(16);
      await putJ(kv, "admin:cred", { salt, h: await hash(password, salt) });
      return login(kv);
    }
    if (parts[1] === "login" && m === "POST") {
      if (!cred) return J({ error: "Not set up." }, 400);
      const { password } = await body();
      const fails = (await getJ(kv, "admin:fails", { n: 0 })).n;
      if (fails >= 10) return J({ error: "Too many tries. Wait a few minutes." }, 429);
      if ((await hash(password || "", cred.salt)) !== cred.h) {
        await kv.put("admin:fails", JSON.stringify({ n: fails + 1 }), { expirationTtl: 600 });
        return J({ error: "Wrong password." }, 401);
      }
      return login(kv);
    }
    if (parts[1] === "logout") { if (sid) await kv.delete("sess:" + sid); return J({ ok: true }, 200, { "set-cookie": "sid=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict" }); }
    if (!authed) return J({ error: "Not signed in." }, 401);

    if (parts[1] === "orig" && m === "PUT") {
      const body_ = await request.arrayBuffer();
      if (!body_.byteLength || body_.byteLength > 24 * 1024 * 1024) return J({ error: "bad size" }, 400);
      await kv.put(`img:${parts[2]}:${parts[3]}:o`, body_);
      return J({ ok: true, bytes: body_.byteLength });
    }
    if (parts[1] === "pics") {
      let pics = await getJ(kv, "pics", []);
      if (m === "POST" && parts.length === 2) {
        const fd = await request.formData();
        const id = rid(10);
        await kv.put(`img:pics:${id}:f`, await fd.get("full").arrayBuffer()); await kv.put(`img:pics:${id}:t`, await fd.get("thumb").arrayBuffer());
        pics = await getJ(kv, "pics", []);
        pics.push({ id, name: String(fd.get("name") || "").slice(0, 200), caption: "", w: +fd.get("w") || 0, h: +fd.get("h") || 0 });
        await putJ(kv, "pics", pics); return J({ ok: true });
      }
      if (m === "DELETE") { const id = parts[2]; pics = pics.filter((x) => x.id !== id); await kv.delete(`img:pics:${id}:f`); await kv.delete(`img:pics:${id}:t`); await putJ(kv, "pics", pics); return J({ ok: true }); }
      if (m === "PUT") { const id = parts[2], b = await body(); const i = pics.findIndex((x) => x.id === id); if (i < 0) return J({ error: "Not found" }, 404); if ("caption" in b) pics[i].caption = String(b.caption).slice(0, 200); if (b.front) pics.unshift(pics.splice(i, 1)[0]); await putJ(kv, "pics", pics); return J({ ok: true }); }
    }
    // ---------- admin: projects ----------
    if (parts[1] === "projects") {
      if (parts.length === 2 && m === "GET") {
        const list = await kv.list({ prefix: "project:" });
        const out = [];
        for (const k of list.keys) {
          const p = await getJ(kv, k.name); if (!p) continue;
          const s = await getJ(kv, "sel:" + p.id, { photos: {} });
          const vals = Object.values(s.photos);
          out.push({ id: p.id, token: p.token, title: p.title, client: p.client, created: p.created, count: p.photos.length, checked: vals.filter((v) => v.decision === "check").length, tossed: vals.filter((v) => v.decision === "x").length, submittedAt: s.submittedAt || null, cover: p.photos[0]?.id || null });
        }
        out.sort((a, b) => b.created - a.created);
        return J({ projects: out });
      }
      if (parts.length === 2 && m === "POST") {
        const b = await body();
        const id = rid(10), token = rid(14);
        const p = { id, token, title: String(b.title || "Untitled").slice(0, 120), client: String(b.client || "").slice(0, 120), note: String(b.note || "").slice(0, 2000), created: Date.now(), photos: [] };
        await putJ(kv, "project:" + id, p); await kv.put("tok:" + token, id);
        return J({ project: p });
      }
      const id = parts[2];
      const p = await getJ(kv, "project:" + id);
      if (!p) return J({ error: "Not found" }, 404);
      if (parts.length === 3 && m === "GET") return J({ project: p, sel: await getJ(kv, "sel:" + id, { photos: {} }) });
      if (parts.length === 3 && m === "PUT") {
        const b = await body();
        for (const k of ["title", "client", "note"]) if (k in b) p[k] = String(b[k]).slice(0, k === "note" ? 2000 : 120);
        await putJ(kv, "project:" + id, p); return J({ project: p });
      }
      if (parts.length === 3 && m === "DELETE") {
        for (const ph of p.photos) { await kv.delete(`img:${id}:${ph.id}:f`); await kv.delete(`img:${id}:${ph.id}:t`); }
        await kv.delete("project:" + id); await kv.delete("sel:" + id); await kv.delete("tok:" + p.token);
        return J({ ok: true });
      }
      if (parts[3] === "photos" && m === "POST") {
        // multipart: full, thumb, meta
        const fd = await request.formData();
        const full = await fd.get("full").arrayBuffer(), thumb = await fd.get("thumb").arrayBuffer();
        const phid = rid(10);
        await kv.put(`img:${id}:${phid}:f`, full); await kv.put(`img:${id}:${phid}:t`, thumb);
        const ph = { id: phid, name: String(fd.get("name") || "photo").slice(0, 200), w: +fd.get("w") || 0, h: +fd.get("h") || 0 };
        const fresh = await getJ(kv, "project:" + id); fresh.photos.push(ph); await putJ(kv, "project:" + id, fresh);
        return J({ photo: ph });
      }
      if (parts[3] === "photos" && m === "DELETE") {
        const phid = parts[4];
        p.photos = p.photos.filter((x) => x.id !== phid);
        await kv.delete(`img:${id}:${phid}:f`); await kv.delete(`img:${id}:${phid}:t`);
        await putJ(kv, "project:" + id, p); return J({ ok: true });
      }
    }
  }
  return J({ error: "Not found" }, 404);
}
async function login(kv) {
  const s = rid(32);
  await kv.put("sess:" + s, "1", { expirationTtl: 60 * 60 * 24 * 30 });
  return J({ ok: true }, 200, { "set-cookie": `sid=${s}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict` });
}
