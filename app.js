const $ = s => document.querySelector(s);
const sb = CFG.demo ? makeDemoClient() : supabase.createClient(CFG.url, CFG.key);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = n => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const fdate = d => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const fday = d => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const fmonth = d => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const today = () => new Date().toLocaleDateString("en-CA");
const days = d => Math.max(0, Math.round((new Date(today() + "T00:00:00") - new Date(d + "T00:00:00")) / 864e5));
const ago = d => { const n = days(d); return n === 0 ? "today" : n === 1 ? "yesterday" : n + "d ago"; };
const ICON = {
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M15 18l-6-6 6-6"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  up: '<path d="M7 17L17 7M8 7h9v9"/>', down: '<path d="M17 7L7 17M16 17H7V8"/>', trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  wa: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${ICON[n]}</svg>`;
let offline = false; const OFFMSG = "You’re offline. Reconnect to save changes."; const CK = "udhaar-cache";
let parties = [], entries = [], view = null, q = "", flt = "all", lastTotal = 0, loaded = false;

function toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 2200); }
const balOf = id => entries.filter(e => e.party_id === id).reduce((s, e) => s + (e.kind === "purchase" ? +e.amount : -e.amount), 0);
const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
// oldest purchase that is still (partly) unpaid; payments are applied to the oldest purchases first
function oldestDue(es) {
  let paid = es.filter(e => e.kind === "payment").reduce((s, e) => s + +e.amount, 0);
  for (const e of es.filter(e => e.kind === "purchase").sort((a, b) => a.entry_date.localeCompare(b.entry_date))) {
    if (paid >= +e.amount) paid -= +e.amount; else return e.entry_date;
  }
  return null;
}
function countUp(el, to, from = 0) {
  const t0 = performance.now(), dur = 800;
  const step = t => { const k = Math.min(1, (t - t0) / dur), v = from + (to - from) * (1 - Math.pow(1 - k, 3)); el.textContent = inr(Math.round(v)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

function setOffline(v) { offline = v; $("#off").classList.toggle("hide", !v); }
async function load() {
  if (!loaded) $("#main").innerHTML = '<div class="sk" style="height:200px;border-radius:28px"></div><div class="sk" style="margin-top:20px"></div><div class="sk"></div><div class="sk"></div>';
  let p, e;
  try {
    [p, e] = await Promise.all([
      sb.from("parties").select("*").order("name"),
      sb.from("entries").select("*").order("entry_date", { ascending: false }).order("created_at", { ascending: false })
    ]);
  } catch { p = e = { error: true }; }
  if (p.error || e.error) {
    let c = null; try { c = JSON.parse(localStorage.getItem(CK)); } catch {}
    if (!c) return toast("Could not load data. Check your connection.");
    parties = c.parties; entries = c.entries; loaded = true; setOffline(true); return render();
  }
  setOffline(false);
  parties = p.data; entries = e.data; loaded = true;
  try { localStorage.setItem(CK, JSON.stringify({ parties, entries })); } catch {}
  render();
}

function render() {
  $("#addp").classList.toggle("hide", !!view);
  view ? renderParty() : renderList();
}

function renderList() {
  const owing = parties.filter(p => balOf(p.id) > 0);
  const total = owing.reduce((s, p) => s + balOf(p.id), 0);
  const nonum = parties.filter(p => !(p.phone || "").trim()).length;
  if (flt === "nonum" && !nonum) flt = "all";
  const month = today().slice(0, 7);
  const recv = entries.filter(e => e.kind === "payment" && e.entry_date.startsWith(month)).reduce((s, e) => s + +e.amount, 0);
  $("#main").innerHTML = `
  <section class="hero"><div class="lbl">Total outstanding</div><div class="big" id="big">${inr(lastTotal)}</div>
    <div class="stats"><div><b>${owing.length} <span style="font-weight:300">of ${parties.length}</span></b><span>Parties owe you</span></div><div><b>${inr(recv)}</b><span>Received this month</span></div></div></section>
  ${nonum ? `<button class="nudge" id="nudge">${ic("phone")}<span><b>${nonum} ${nonum === 1 ? "party has" : "parties have"} no WhatsApp number</b><br>Tap to add numbers so you can send reminders</span></button>` : ""}
  <div class="tools"><div class="srch">${ic("search")}<input id="sq" placeholder="Search parties" value="${esc(q)}"></div></div>
  <div class="chips">${[["all", "All"], ["owing", "Owing"], ["settled", "Settled"], ...(nonum ? [["nonum", "No number · " + nonum]] : [])].map(([k, l]) => `<button class="chip ${flt === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
  <div id="plist"></div>`;
  countUp($("#big"), total, lastTotal); lastTotal = total;
  const nd = $("#nudge"); if (nd) nd.onclick = () => { flt = "nonum"; renderList(); scrollTo(0, 0); };
  $("#sq").oninput = e => { q = e.target.value; fillList(); };
  document.querySelectorAll(".chip").forEach(c => c.onclick = () => { flt = c.dataset.f; document.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === c)); fillList(); });
  fillList();
}

function fillList() {
  let list = parties.map(p => ({ ...p, bal: balOf(p.id), es: entries.filter(e => e.party_id === p.id) }))
    .filter(p => p.name.toLowerCase().includes(q.toLowerCase()));
  if (flt === "owing") list = list.filter(p => p.bal > 0);
  if (flt === "settled") list = list.filter(p => p.bal <= 0);
  if (flt === "nonum") list = list.filter(p => !(p.phone || "").trim());
  list.sort((a, b) => b.bal - a.bal);
  $("#plist").innerHTML = list.length ? list.map((p, i) => {
    const od = p.bal > 0 ? oldestDue(p.es) : null, last = p.es[0];
    const sub = last ? `Last activity ${ago(last.entry_date)}` : "No entries yet";
    return `<div class="pcard" role="button" tabindex="0" style="--i:${i}" data-id="${p.id}"><div class="av">${esc(initials(p.name))}</div>
      <div class="mid"><div class="nmrow"><div class="nm">${esc(p.name)}</div>${(p.phone || "").trim() ? "" : `<button class="nonum" data-edit="${p.id}">${ic("phone")}Add number</button>`}</div><div class="sb">${sub}</div></div>
      <div class="rt"><div class="amt ${p.bal > 0 ? "due" : "ok"}">${p.bal > 0 ? inr(p.bal) : p.bal < 0 ? "+" + inr(-p.bal) : "Settled"}</div>
      ${p.bal > 0 && od ? `<span class="pill">Due ${days(od)}d</span>` : p.bal <= 0 ? '<span class="pill g">Clear</span>' : ""}</div></div>`;
  }).join("") : `<div class="empty">${parties.length ? "No parties match." : "No parties yet.<br>Tap “Add party” to begin."}</div>`;
  const go = r => { view = r.dataset.id; render(); scrollTo(0, 0); };
  document.querySelectorAll(".pcard").forEach(r => { r.onclick = () => go(r); r.onkeydown = ev => { if (ev.target === r && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); go(r); } }; });
  document.querySelectorAll("[data-edit]").forEach(b => b.onclick = ev => { ev.stopPropagation(); openParty(parties.find(x => x.id === b.dataset.edit)); });
}

function renderParty() {
  const p = parties.find(x => x.id === view); if (!p) { view = null; return render(); }
  const es = entries.filter(e => e.party_id === p.id), bal = balOf(p.id), od = bal > 0 ? oldestDue(es) : null;
  const lastPay = es.find(e => e.kind === "payment");
  const groups = []; es.forEach(e => { const m = fmonth(e.entry_date); let g = groups[groups.length - 1]; if (!g || g.m !== m) groups.push(g = { m, items: [] }); g.items.push(e); });
  let n = 0;
  $("#main").innerHTML = `<button class="back" id="bk">${ic("back")} All parties</button>
  <div class="phead"><div class="av lg">${esc(initials(p.name))}</div><div style="flex:1;min-width:0"><h2>${esc(p.name)}</h2><p>${ic("phone")}${esc(p.phone || "No number saved")}</p></div><button class="ibtn" id="ep" aria-label="Edit party">${ic("edit")}</button></div>
  ${p.phone ? "" : `<button class="nudge" id="addnum" style="margin-top:0;margin-bottom:16px">${ic("phone")}<span><b>No WhatsApp number yet</b><br>Tap to add one so you can send reminders</span></button>`}
  <section class="hero"><div class="lbl">${bal < 0 ? "Advance paid" : "Outstanding"}</div><div class="big" id="big">${inr(0)}</div>
    <div class="stats"><div><b>${od ? days(od) + " days" : "—"}</b><span>Oldest due</span></div><div><b>${lastPay ? ago(lastPay.entry_date) : "—"}</b><span>Last payment</span></div></div></section>
  <div class="acts"><button class="btn" id="np">${ic("plus")}Purchase</button><button class="btn blush" id="rp">${ic("down")}Payment</button>
    <button class="btn wa full" id="wa">${ic("wa")}Send WhatsApp reminder</button></div>
  <div class="hh"><h3>History</h3><span>${es.length} ${es.length === 1 ? "entry" : "entries"}</span></div>
  ${es.length ? groups.map(g => `<div class="mo">${g.m}</div>` + g.items.map(e => `<div class="ent" style="--i:${n++}"><div class="ic ${e.kind === "purchase" ? "p" : "r"}">${ic(e.kind === "purchase" ? "up" : "down")}</div>
    <div class="mid"><div class="t">${esc(e.item || (e.kind === "payment" ? "Payment received" : "Purchase"))}</div><div class="d">${fday(e.entry_date)}</div></div>
    <div class="amt ${e.kind === "purchase" ? "due" : "ok"}">${e.kind === "purchase" ? "+" : "−"}${inr(e.amount)}</div>
    <button class="del" data-del="${e.id}" aria-label="Delete entry">${ic("trash")}</button></div>`).join("")).join("") : '<div class="empty">No entries yet.</div>'}
  <button class="dp" id="dparty">Delete this party</button>`;
  countUp($("#big"), Math.abs(bal));
  $("#bk").onclick = () => { view = null; render(); };
  $("#ep").onclick = () => openParty(p);
  const an = $("#addnum"); if (an) an.onclick = () => openParty(p);
  $("#np").onclick = () => openEntry("purchase");
  $("#rp").onclick = () => openEntry("payment");
  $("#wa").onclick = () => remind(p, bal, es);
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    if (offline) return toast(OFFMSG);
    if (!confirm("Delete this entry?")) return;
    const { error } = await sb.from("entries").delete().eq("id", b.dataset.del);
    error ? toast("Could not delete") : load();
  });
  $("#dparty").onclick = async () => {
    if (offline) return toast(OFFMSG);
    if (!confirm(`Delete ${p.name} and all their history? This cannot be undone.`)) return;
    const { error } = await sb.from("parties").delete().eq("id", p.id);
    if (error) return toast("Could not delete");
    view = null; load();
  };
}

function remind(p, bal, es) {
  if (!p.phone) { toast("Add a WhatsApp number first"); return openParty(p); }
  if (bal <= 0) return toast("Nothing is outstanding for this party");
  let ph = p.phone.replace(/\D/g, ""); if (ph.length === 10) ph = CFG.countryCode + ph;
  const recent = es.filter(e => e.kind === "purchase").slice(0, 5).map(e => `• ${fdate(e.entry_date)}: ${e.item || "Purchase"} – ${inr(e.amount)}`).join("\n");
  const msg = `Assalamu Alaikum ${p.name},\n\nThis is a gentle reminder from ${CFG.shop}. Your outstanding balance is *${inr(bal)}* as of ${fdate(today())}.\n\nRecent purchases:\n${recent}\n\nKindly arrange the payment at your earliest convenience. If you have already paid, please ignore this message.\n\nJazakallah Khair,\n${CFG.shop}`;
  window.open(`https://wa.me/${ph}?text=${encodeURIComponent(msg)}`, "_blank");
}

let kind = null;
function openEntry(k) {
  kind = k; $("#fe").reset();
  $("#det").textContent = k === "purchase" ? "Add purchase" : "Record payment";
  $("#itf").classList.toggle("hide", k === "payment");
  $("#fe").date.value = today(); $("#de").showModal();
}
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());
document.querySelectorAll("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));
let editId = null;
function openParty(p) {
  editId = p ? p.id : null; const f = $("#fp"); f.reset(); $("#pe").textContent = "";
  $("#dpt").textContent = p ? "Edit party" : "New party";
  if (p) { f.elements.name.value = p.name; f.elements.phone.value = p.phone || ""; }
  $("#dp").showModal();
  if (p && !(p.phone || "").trim()) setTimeout(() => f.elements.phone.focus(), 60);
}
$("#addp").onclick = () => openParty(null);
$("#fp").onsubmit = async e => {
  e.preventDefault();
  if (offline) return $("#pe").textContent = OFFMSG;
  const f = e.target, name = f.elements.name.value.trim(), raw = f.elements.phone.value.trim();
  const digits = raw.replace(/\D/g, "").replace(/^0+/, "");
  if (!name) return $("#pe").textContent = "Please enter a name.";
  if (raw && (digits.length < 8 || digits.length > 15)) return $("#pe").textContent = "Enter a valid number, e.g. 9876543210";
  const row = { name, phone: digits || null };
  const { error } = editId ? await sb.from("parties").update(row).eq("id", editId) : await sb.from("parties").insert(row);
  if (error) return $("#pe").textContent = "Could not save. Please try again.";
  $("#dp").close(); toast(editId ? "Party updated" : "Party added"); load();
};
$("#fe").onsubmit = async e => {
  if (offline) return toast(OFFMSG);
  const f = e.target;
  const { error } = await sb.from("entries").insert({ party_id: view, kind, item: kind === "purchase" ? f.item.value.trim() || null : null, amount: f.amount.value, entry_date: f.date.value });
  error ? toast("Could not save entry") : (toast(kind === "purchase" ? "Purchase added" : "Payment recorded"), load());
};

// auth + welcome animation
function showWelcome() {
  const w = $("#welcome"), n = $("#wn"); n.innerHTML = "";
  [...CFG.owner].forEach((c, i) => { const s = document.createElement("span"); s.textContent = c; s.style.animationDelay = (0.6 + i * 0.08) + "s"; n.append(s); });
  w.classList.remove("hide", "out");
  setTimeout(() => { w.classList.add("out"); setTimeout(() => w.classList.add("hide"), 800); }, 3600);
}
function enterApp(animate) {
  $("#login").classList.add("hide"); $("#app").classList.remove("hide");
  if (animate) showWelcome();
  load(); iosHint();
}
function loginMsg(err) {
  const m = String(err && err.message || err || "");
  if (/invalid login credentials/i.test(m)) return "Wrong email or password. If you are sure they are right, check that this user exists in your Supabase project (Authentication → Users).";
  if (/not confirmed/i.test(m)) return "This user's email is not confirmed. In Supabase open Authentication → Users, click the user's ⋯ menu and choose Confirm email.";
  if (/invalid value|non iso|not a valid/i.test(m)) return "The Supabase key has invalid characters in it. Copy the full anon/publishable key again (use the Copy button), paste it into SUPABASE_ANON_KEY with no spaces, then redeploy.";
  if (/api key|apikey|jwt/i.test(m)) return "The Supabase key is wrong. Check SUPABASE_ANON_KEY in your settings, then redeploy.";
  if (/fetch|network|failed|load/i.test(m)) return "Cannot reach Supabase at " + (CFG.url || "(no URL set)") + ". Check SUPABASE_URL and your internet connection.";
  return m || "Could not sign in.";
}
$("#lf").onsubmit = async e => {
  e.preventDefault(); $("#le").textContent = ""; $("#lb").textContent = "Signing in…";
  let error = null;
  if (!CFG.demo && !/^[\x21-\x7E]+$/.test(CFG.key || "")) { $("#lb").textContent = "Sign in"; return $("#le").textContent = loginMsg("invalid value"); }
  try { ({ error } = await sb.auth.signInWithPassword({ email: $("#em").value.trim(), password: $("#pw").value })); }
  catch (x) { error = x; }
  $("#lb").textContent = "Sign in";
  error ? $("#le").textContent = loginMsg(error) : enterApp(true);
};
$("#out").onclick = async () => { await sb.auth.signOut(); try { localStorage.removeItem(CK); } catch {} setOffline(false); view = null; loaded = false; lastTotal = 0; $("#app").classList.add("hide"); $("#login").classList.remove("hide"); $("#pw").value = ""; };
(async () => {
  const { data } = await sb.auth.getSession();
  if (CFG.demo) return enterApp(true); // demo: skip login, still play the welcome animation
  data.session ? enterApp(false) : $("#login").classList.remove("hide");
})();
// ---- PWA: install button, iOS hint, connectivity ----
let deferred = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#inst").classList.remove("hide"); });
$("#inst").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#inst").classList.add("hide"); };
addEventListener("appinstalled", () => $("#inst").classList.add("hide"));
function iosHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  let seen = false; try { seen = localStorage.getItem("udhaar-ios-hint"); } catch {}
  if (ios && !standalone && !seen) $("#ioshint").classList.remove("hide");
}
$("#hx").onclick = () => { $("#ioshint").classList.add("hide"); try { localStorage.setItem("udhaar-ios-hint", "1"); } catch {} };
addEventListener("online", () => loaded && load());
addEventListener("offline", () => loaded && setOffline(true));
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));