/* store.js — keeps your data on this device, and (once connected) in a file in your
   private GitHub repo so every device sees the same thing and the reminder bot can
   read it. Changes save on the device instantly and sync a moment later. */
(function () {
  "use strict";
  const C = window.HouseCore;
  const CFG = Object.assign({
    appName: "Tea House", dataRepo: "", branch: "main",
    dataPath: "data/house.json", pushPath: "data/push.json", statePath: "data/reminder-state.json",
    picturePath: "data/house-picture.jpg", workflowFile: "reminders.yml", appRepo: ""
  }, window.HOUSE_CONFIG || {});
  const K = { doc: "teahouse.doc.v2", sync: "teahouse.sync.v1", picture: "teahouse.picture.v1" };
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  /* ---------- small helpers ---------- */
  function bytesToB64(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function b64ToBytes(b64) {
    const bin = atob(String(b64 || "").replace(/\s/g, ""));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const encPath = (p) => p.split("/").map(encodeURIComponent).join("/");
  const cleanRepo = (r) => String(r || "").trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\.git$/i, "").replace(/\/+$/, "");

  async function apiError(res, what) {
    let msg = "";
    try { msg = (await res.json()).message || ""; } catch (e) { /* not json */ }
    const e = new Error(msg || `GitHub error ${res.status}`);
    e.status = res.status;
    if (res.status === 401) e.message = "GitHub didn't accept the key. It may be mistyped or expired. Make a new one and paste it here.";
    else if (res.status === 403 && /rate limit/i.test(msg)) e.message = "GitHub is limiting requests right now. Try again in a few minutes.";
    else if (res.status === 403) e.message = what === "actions"
      ? "Your GitHub key can't start the reminder bot. Give it Actions: Read and write."
      : "Your GitHub key doesn't have permission for this. It needs Contents: Read and write on this repo.";
    else if (res.status === 404 && what === "repo") e.message = "Can't find that repo. Check the name, and that the key was given access to it.";
    else if (res.status === 404 && what === "actions") e.message = "Can't find the reminder bot in your repo (.github/workflows/" + CFG.workflowFile + ").";
    else if (res.status === 409 || (res.status === 422 && /sha/i.test(msg))) e.conflict = true;
    return e;
  }
  function offlineError(err) {
    const e = new Error("Can't reach GitHub. Changes are saved on this device and will sync when you're back online.");
    e.offline = true; e.cause = err;
    return e;
  }
  /* The data file on GitHub, read safely: a damaged file stops syncing with a clear message
     and is never overwritten (so nothing in it is lost). */
  function parseRemote(text) {
    try { return C.normalize(JSON.parse(text)); }
    catch (err) {
      const e = new Error("Your data file on GitHub is damaged (it isn't valid JSON), so syncing is paused and nothing was overwritten. Fix: Settings → Backup → Earlier versions, pick the latest good one and restore it.");
      e.damaged = true;
      throw e;
    }
  }
  function stripUntouchedStarter(doc) {
    const d = C.clone(doc);
    delete d.starter;
    d.tasks = d.tasks.filter((t) => !(t.starter && !t.updatedAt));
    d.categories = d.categories.filter((c) => !(c.starter && !c.updatedAt) || d.tasks.some((t) => t.category === c.id));
    return d;
  }
  function clearStarterFlags(doc) {
    const d = C.clone(doc);
    delete d.starter;
    d.tasks.forEach((t) => { delete t.starter; });
    d.categories.forEach((c) => { delete c.starter; });
    return d;
  }

  const Store = {
    CFG,
    doc: null,
    sync: null, // { repo, token, branch, sha, lastSync, dirty }
    status: { state: "local", text: "" }, // local | ok | busy | offline | error
    rev: 0,
    listeners: [],
    onChange(fn) { this.listeners.push(fn); },
    emit(kind) { for (const fn of this.listeners) { try { fn(kind); } catch (e) { console.error(e); } } },
    setStatus(state, text) { this.status = { state, text: text || "" }; this.emit("status"); },

    /* ---------- this device ---------- */
    load() {
      const saved = ls.get(K.doc);
      this.doc = saved ? C.normalize(saved) : C.starterDoc();
      const sync = ls.get(K.sync);
      this.sync = sync && sync.token && sync.repo ? sync : null;
      this.status = { state: this.sync ? "ok" : "local", text: "" };
      return this.doc;
    },
    saveLocal() {
      if (!ls.set(K.doc, this.doc)) this.setStatus("error", "This device is out of storage space, so the last change may not stick.");
    },
    saveSyncCfg() { if (this.sync) ls.set(K.sync, this.sync); else ls.del(K.sync); },

    /* Call after every change to this.doc. */
    commit() {
      this.rev++;
      this.doc.updatedAt = C.stamp();
      this.saveLocal();
      if (this.sync) { this.sync.dirty = true; this.saveSyncCfg(); this.schedule(); }
      this.emit("local");
    },

    /* ---------- GitHub ---------- */
    async api(method, path, body) {
      let res;
      try {
        res = await fetch("https://api.github.com" + path, {
          method, cache: "no-store",
          headers: Object.assign({ Accept: "application/vnd.github+json", Authorization: "Bearer " + this.sync.token },
            body ? { "Content-Type": "application/json" } : {}),
          body: body ? JSON.stringify(body) : undefined
        });
      } catch (err) { throw offlineError(err); }
      // GitHub says when the key expires (if it does). Keep it so the app can warn ahead of time.
      const exp = res.headers.get("github-authentication-token-expiration");
      if (exp && this.sync && this.sync.tokenExpires !== exp) { this.sync.tokenExpires = exp; this.saveSyncCfg(); }
      if (res.status === 401 && this.sync) { this.sync.keyRejected = true; this.saveSyncCfg(); }
      else if (res.ok && this.sync && this.sync.keyRejected) { delete this.sync.keyRejected; this.saveSyncCfg(); }
      return res;
    },
    async getFile(path) {
      const s = this.sync;
      const res = await this.api("GET", `/repos/${s.repo}/contents/${encPath(path)}?ref=${encodeURIComponent(s.branch)}`);
      if (res.status === 404) return null;
      if (!res.ok) throw await apiError(res, "file");
      const j = await res.json();
      let b64 = j.content || "";
      if (!b64 && j.size > 0) { // files over 1 MB come back without content
        const r2 = await this.api("GET", `/repos/${s.repo}/git/blobs/${j.sha}`);
        if (!r2.ok) throw await apiError(r2, "file");
        b64 = (await r2.json()).content;
      }
      const bytes = b64ToBytes(b64);
      return { sha: j.sha, bytes, text() { return new TextDecoder().decode(bytes); } };
    },
    async putFile(path, data, sha, message) {
      const s = this.sync;
      const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
      const body = { message, content: bytesToB64(bytes), branch: s.branch };
      if (sha) body.sha = sha;
      const res = await this.api("PUT", `/repos/${s.repo}/contents/${encPath(path)}`, body);
      if (!res.ok) throw await apiError(res, "file");
      return (await res.json()).content.sha;
    },
    async readJSON(path) {
      const f = await this.getFile(path);
      if (!f) return null;
      try { return { sha: f.sha, json: JSON.parse(f.text()) }; } catch (e) { return { sha: f.sha, json: null }; }
    },
    /* Read, change and write a JSON file, retrying if another device wrote it at the same moment. */
    async updateJSON(path, mutate, message) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const f = await this.readJSON(path);
        const next = await mutate(f ? C.clone(f.json) : null);
        if (next === undefined) return f && f.json;
        try { await this.putFile(path, JSON.stringify(next, null, 2) + "\n", f && f.sha, message); return next; }
        catch (e) { if (!e.conflict || attempt === 3) throw e; }
      }
    },
    /* Past versions of your data file (GitHub keeps every one). */
    async history(page) {
      const s = this.sync;
      const res = await this.api("GET", `/repos/${s.repo}/commits?path=${encodeURIComponent(CFG.dataPath)}&sha=${encodeURIComponent(s.branch)}&per_page=40&page=${page || 1}`);
      if (!res.ok) throw await apiError(res, "repo");
      return (await res.json()).map((c) => ({ sha: c.sha, date: (c.commit.committer && c.commit.committer.date) || (c.commit.author && c.commit.author.date), message: c.commit.message, url: c.html_url }));
    },
    async versionAt(sha) {
      const s = this.sync;
      const res = await this.api("GET", `/repos/${s.repo}/contents/${encPath(CFG.dataPath)}?ref=${encodeURIComponent(sha)}`);
      if (!res.ok) throw await apiError(res, "file");
      const j = await res.json();
      let b64 = j.content || "";
      if (!b64 && j.size > 0) { const r2 = await this.api("GET", `/repos/${s.repo}/git/blobs/${j.sha}`); if (!r2.ok) throw await apiError(r2, "file"); b64 = (await r2.json()).content; }
      try { return C.normalize(JSON.parse(new TextDecoder().decode(b64ToBytes(b64)))); }
      catch (e) { throw new Error("That version of the file is damaged too. Pick an older one."); }
    },
    /* The reminder robot on GitHub: is it switched on, and how did its last run go? */
    async robot() {
      const s = this.sync, wf = encodeURIComponent(CFG.workflowFile);
      const [a, b] = await Promise.all([
        this.api("GET", `/repos/${s.repo}/actions/workflows/${wf}`),
        this.api("GET", `/repos/${s.repo}/actions/workflows/${wf}/runs?per_page=10&status=completed`)
      ]);
      if (!a.ok) throw await apiError(a, "actions");
      const info = await a.json();
      const runs = b.ok ? ((await b.json()).workflow_runs || []) : [];
      const last = runs[0];
      return {
        state: info.state, url: info.html_url,
        lastRun: last ? { at: last.updated_at || last.created_at, conclusion: last.conclusion, url: last.html_url, event: last.event } : null
      };
    },
    async enableRobot() {
      const s = this.sync;
      const res = await this.api("PUT", `/repos/${s.repo}/actions/workflows/${encodeURIComponent(CFG.workflowFile)}/enable`);
      if (!res.ok) throw await apiError(res, "actions");
    },
    async runWorkflow(inputs) {
      const s = this.sync;
      const res = await this.api("POST", `/repos/${s.repo}/actions/workflows/${encodeURIComponent(CFG.workflowFile)}/dispatches`, { ref: s.branch, inputs: inputs || {} });
      if (!res.ok) throw await apiError(res, "actions");
    },

    /* ---------- connect / disconnect ---------- */
    async connect(repo, token) {
      const prev = this.sync;
      this.sync = { repo: cleanRepo(repo), token: String(token || "").trim(), branch: CFG.branch, sha: "", lastSync: 0, dirty: false };
      try {
        if (!/^[\w.-]+\/[\w.-]+$/.test(this.sync.repo)) throw new Error("Type the repo as owner/name, for example ProperW/my-house.");
        if (!this.sync.token) throw new Error("Paste your GitHub key first.");
        const r = await this.api("GET", `/repos/${this.sync.repo}`);
        if (!r.ok) throw await apiError(r, "repo");
        const info = await r.json();
        this.sync.branch = info.default_branch || this.sync.branch;
        if (info.permissions && info.permissions.push === false) throw new Error("This GitHub key can only read the repo. Give it Contents: Read and write.");
        const remote = await this.getFile(CFG.dataPath);
        let created = false;
        if (remote) {
          const remoteDoc = parseRemote(remote.text());
          this.doc = C.merge(stripUntouchedStarter(this.doc), remoteDoc);
          this.sync.sha = remote.sha;
          this.sync.dirty = !C.sameData(this.doc, remoteDoc);
        } else {
          this.doc = clearStarterFlags(this.doc);
          this.sync.dirty = true; created = true;
        }
        this.rev++;
        this.saveLocal(); this.saveSyncCfg();
        this.emit("remote");
        if (this.sync.dirty) await this.syncNow(true); else { this.sync.lastSync = Date.now(); this.saveSyncCfg(); this.setStatus("ok"); }
        this.loadPicture();
        return { created };
      } catch (e) {
        this.sync = prev; this.saveSyncCfg();
        throw e;
      }
    },
    disconnect() {
      this.sync = null; this.saveSyncCfg();
      this.setStatus("local");
    },
    /* Swap in a new GitHub key without disconnecting (keeps any changes waiting to sync). */
    async setToken(token) {
      token = String(token || "").trim();
      if (!token) throw new Error("Paste your new GitHub key first.");
      if (!this.sync) throw new Error("Connect first.");
      const old = { token: this.sync.token, tokenExpires: this.sync.tokenExpires };
      this.sync.token = token; delete this.sync.tokenExpires;
      try {
        const r = await this.api("GET", `/repos/${this.sync.repo}`);
        if (!r.ok) throw await apiError(r, "repo");
        const info = await r.json();
        if (info.permissions && info.permissions.push === false) throw new Error("This GitHub key can only read the repo. Give it Contents: Read and write.");
      } catch (e) { Object.assign(this.sync, old); this.saveSyncCfg(); throw e; }
      delete this.sync.keyRejected;
      this.saveSyncCfg();
      await this.syncNow(true);
    },

    /* ---------- syncing ---------- */
    timer: null, busy: false, again: false,
    schedule(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.syncNow(), ms == null ? 1500 : ms); },
    async syncNow(throwErrors) {
      if (!this.sync) return;
      if (this.busy) { this.again = true; return; }
      this.busy = true; clearTimeout(this.timer);
      if (this.sync.dirty) this.setStatus("busy");
      const startRev = this.rev;
      try {
        for (let attempt = 0; attempt < 4; attempt++) {
          const remote = await this.getFile(CFG.dataPath);
          let remoteDoc = null;
          if (remote) {
            try { remoteDoc = parseRemote(remote.text()); }
            catch (e) { if (!(e.damaged && this.overwriteDamaged)) throw e; } // you chose to replace the damaged file
          }
          // Never let the starter list leak into your real data (e.g. if this device lost its storage).
          const mine = stripUntouchedStarter(this.doc);
          const merged = remoteDoc ? C.merge(mine, remoteDoc) : C.normalize(mine);
          // Keep any edits made while we were waiting on GitHub.
          const next = this.rev === startRev ? merged : C.merge(this.doc, merged);
          const changedHere = !C.sameData(next, this.doc);
          this.doc = next; this.saveLocal();
          if (changedHere) this.emit("remote");
          if (remoteDoc && C.sameData(merged, remoteDoc)) { this.sync.sha = remote.sha; break; }
          try {
            this.sync.sha = await this.putFile(CFG.dataPath, JSON.stringify(merged, null, 2) + "\n", remote && remote.sha, `Update from the ${CFG.appName} app`);
            break;
          } catch (e) { if (!e.conflict || attempt === 3) throw e; }
        }
        this.overwriteDamaged = false;
        this.sync.dirty = this.rev !== startRev;
        this.sync.lastSync = Date.now();
        this.saveSyncCfg();
        this.setStatus("ok");
        if (this.sync.dirty) this.again = true;
      } catch (e) {
        if (this.sync) { this.sync.dirty = true; this.saveSyncCfg(); }
        this.setStatus(e.offline ? "offline" : "error", e.message);
        if (throwErrors) throw e;
      } finally {
        this.busy = false;
        if (this.again) { this.again = false; this.schedule(400); }
      }
    },
    start() {
      if (this.sync) this.syncNow();
      this.loadPicture();
      const wake = () => {
        if (document.visibilityState !== "visible" || !this.sync) return;
        if (this.sync.dirty || Date.now() - (this.sync.lastSync || 0) > 20000) this.syncNow();
      };
      document.addEventListener("visibilitychange", wake);
      window.addEventListener("online", () => this.sync && this.syncNow());
      window.addEventListener("focus", wake);
      setInterval(() => { if (document.visibilityState === "visible" && this.sync) this.syncNow(); }, 90000);
    },

    /* ---------- your own house photo (optional) ---------- */
    picture: null, // { sha, dataUrl }
    async setPicture(dataUrl, aspect) {
      const bytes = b64ToBytes(dataUrl.split(",")[1]);
      let sha = "local-" + Date.now().toString(36);
      if (this.sync) {
        const old = await this.getFile(CFG.picturePath).catch(() => null);
        sha = await this.putFile(CFG.picturePath, bytes, old && old.sha, "New house picture");
      }
      this.picture = { sha, dataUrl };
      if (!ls.set(K.picture, this.picture)) this.picture = { sha, dataUrl }; // too big to keep offline; still shown now
      return { sha, aspect };
    },
    async loadPicture() {
      const p = this.doc && this.doc.settings.picture;
      if (!p || p.kind !== "photo" || !p.sha) return;
      if (this.picture && this.picture.sha === p.sha) return;
      const cached = ls.get(K.picture);
      if (cached && cached.sha === p.sha) { this.picture = cached; this.emit("picture"); return; }
      if (!this.sync || p.sha.startsWith("local-")) return;
      try {
        const f = await this.getFile(CFG.picturePath);
        if (!f) return;
        this.picture = { sha: p.sha, dataUrl: "data:image/jpeg;base64," + bytesToB64(f.bytes) };
        ls.set(K.picture, this.picture);
        this.emit("picture");
      } catch (e) { /* try again next time */ }
    }
  };

  window.Store = Store;
})();
