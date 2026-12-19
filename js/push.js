/* push.js — phone notifications.
   The reminder bot in your private repo sends them. This file turns them on for a
   device: it makes a notification key (once), asks the browser for permission,
   and saves this device's address in data/push.json so the bot knows where to send. */
(function () {
  "use strict";
  const Store = window.Store, C = window.HouseCore;
  const path = () => Store.CFG.pushPath;
  // Remembers whether you want notifications on this device, so the app can quietly turn
  // them back on if iPhone or GitHub drops them.
  const PREF = "teahouse.push.v1";
  const pref = {
    get() { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch (e) { return {}; } },
    set(v) { try { localStorage.setItem(PREF, JSON.stringify(Object.assign({ at: new Date().toISOString() }, v))); } catch (e) { /* ignore */ } }
  };

  const b64url = {
    enc(bytes) {
      let s = ""; bytes = new Uint8Array(bytes);
      for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    },
    dec(str) {
      const b = String(str).replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(b + "===".slice((b.length + 3) % 4));
      return Uint8Array.from(bin, (c) => c.charCodeAt(0));
    }
  };

  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  function deviceName() {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return "iPhone";
    if (/iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
    if (/Android/.test(ua)) return "Android phone";
    if (/Mac/.test(ua)) return "Mac";
    if (/Windows/.test(ua)) return "Windows PC";
    return "This device";
  }
  async function swReady() {
    return Promise.race([navigator.serviceWorker.ready, new Promise((_, rej) => setTimeout(() => rej(new Error("The app's background helper didn't start. Close the app and open it again.")), 8000))]);
  }
  async function makeKeys() {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const raw = await crypto.subtle.exportKey("raw", kp.publicKey);
    const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
    return { publicKey: b64url.enc(raw), privateKey: jwk.d, createdAt: C.stamp() };
  }
  function subKey(sub) {
    try { return sub.options && sub.options.applicationServerKey ? b64url.enc(sub.options.applicationServerKey) : null; } catch (e) { return null; }
  }

  const Push = {
    supported, isIOS, isStandalone, deviceName,
    state: { loaded: false, permission: "default", endpoint: null, devices: [], lastRun: null, error: "" },

    /* What the Settings screen shows. Safe to call often. */
    async refresh() {
      const st = this.state;
      st.permission = "Notification" in window ? Notification.permission : "unsupported";
      if (supported()) {
        // getRegistration answers right away (ready can wait forever if the helper isn't running)
        try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null; st.endpoint = sub ? sub.endpoint : null; }
        catch (e) { st.endpoint = null; }
      }
      if (Store.sync) {
        try {
          const [p, r] = await Promise.all([Store.readJSON(path()), Store.readJSON(Store.CFG.statePath)]);
          st.devices = (p && p.json && p.json.subscriptions) || [];
          st.lastRun = r && r.json;
          st.error = "";
        } catch (e) { st.error = e.message; }
      }
      st.loaded = true;
      return st;
    },
    onThisDevice() { return !!(this.state.endpoint && this.state.permission === "granted" && this.state.devices.some((d) => d.endpoint === this.state.endpoint)); },

    async enable(opts) {
      opts = opts || {};
      if (!Store.sync) throw new Error("Connect to GitHub first (below). The reminders are sent from your private repo.");
      if (!supported()) throw new Error(isIOS() && !isStandalone() ? "On iPhone, add this app to your Home Screen first, then turn on notifications from there." : "This browser can't receive notifications.");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") throw new Error(isIOS() ? "Notifications are blocked. Turn them on in iPhone Settings → Notifications → " + Store.CFG.appName + "." : "Notifications are blocked for this site. Allow them in your browser's site settings.");
      const reg = await swReady();
      const appUrl = new URL(".", location.href).href;
      const device = deviceName();
      let keys = null;
      await Store.updateJSON(path(), async (data) => {
        data = data || {};
        data.subscriptions = Array.isArray(data.subscriptions) ? data.subscriptions : [];
        if (!data.vapid || !data.vapid.publicKey || !data.vapid.privateKey) data.vapid = await makeKeys();
        data.vapid.subject = data.vapid.subject || appUrl;
        keys = data.vapid;
        let sub = await reg.pushManager.getSubscription();
        const existing = sub && subKey(sub);
        if (sub && ((existing && existing !== keys.publicKey) || opts.fresh)) { await sub.unsubscribe(); sub = null; }
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64url.dec(keys.publicKey) });
        const j = sub.toJSON();
        this.state.endpoint = j.endpoint;
        data.subscriptions = data.subscriptions.filter((s) => s.endpoint !== j.endpoint);
        data.subscriptions.push({ device, endpoint: j.endpoint, keys: j.keys, addedAt: C.stamp() });
        return data;
      }, `Turn on notifications for ${device}`);
      pref.set({ on: true });
      await this.refresh();
    },

    wanted() { return pref.get().on === true; },
    /* Called on app open (by health.js). If you had notifications on here but they got lost
       (iPhone reset them, or GitHub's robot found the old address dead), turn them back on.
       Never asks for permission: only acts if it was already given. Returns a note, or "". */
    async heal() {
      const st = this.state;
      if (!Store.sync || !supported() || !st.loaded || st.error) return "";
      if (!("Notification" in window) || Notification.permission !== "granted") return "";
      const p = pref.get();
      if (p.off) return "";
      if (!p.on) { if (this.onThisDevice()) pref.set({ on: true }); else return ""; } // first run after this update
      if (this.onThisDevice()) return "";
      if (Date.now() - (p.healAt ? Date.parse(p.healAt) : 0) < 6 * 3600000) return ""; // don't loop
      pref.set({ on: true, healAt: new Date().toISOString() });
      // A local address that isn't in the list was dropped (usually because it stopped working): get a new one.
      await this.enable({ fresh: !!st.endpoint });
      return this.onThisDevice() ? `Notifications were switched back on for this ${deviceName()}.` : "";
    },

    async removeDevice(endpoint) {
      if (Store.sync) {
        await Store.updateJSON(path(), (data) => {
          if (!data || !Array.isArray(data.subscriptions)) return undefined;
          data.subscriptions = data.subscriptions.filter((s) => s.endpoint !== endpoint);
          return data;
        }, "Turn off notifications for a device");
      }
      if (endpoint === this.state.endpoint) pref.set({ off: true });
      if (supported() && endpoint === this.state.endpoint) {
        try { const reg = await swReady(); const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { /* ignore */ }
        this.state.endpoint = null;
      }
      await this.refresh();
    },

    async testHere() {
      const reg = await swReady();
      await reg.showNotification(Store.CFG.appName, { body: "Notifications work on this device. The real reminders come from GitHub on your schedule.", tag: "test-local" });
    },
    async testFromGitHub() {
      if (!Store.sync) throw new Error("Connect to GitHub first.");
      await Store.runWorkflow({ mode: "test" });
    },
    async sendNow() {
      if (!Store.sync) throw new Error("Connect to GitHub first.");
      await Store.runWorkflow({ mode: "now" });
    }
  };

  window.Push = Push;
})();
