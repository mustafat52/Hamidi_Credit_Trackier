// Offline demo backend (used only when CFG.demo = true). Data lives in this browser's localStorage.
window.makeDemoClient = function () {
  const K = "udhaar-demo-db-v2";
  let db = JSON.parse(localStorage.getItem(K) || "null");
  const save = () => localStorage.setItem(K, JSON.stringify(db));
  const uid = () => crypto.randomUUID();
  const day = n => new Date(Date.now() - n * 864e5).toLocaleDateString("en-CA");
  if (!db) {
    const names = ["Shabbir uncle zakavi", "Quaser bhai ss collection", "Noor e hakimi 92", "Aliakber bhai surti", "Qaid uncle", "Qutbi sabera unty", "Shabbir uncle badshah", "Aliakber uncle shajapur", "Dahodwale", "Nisreen unty", "Tarmal bharmal", "Sakina unty lacewale", "Ummekulsum b motorwale", "Farahan bhai"];
    db = { parties: names.map((name, i) => ({ id: uid(), name, phone: "", created_at: day(0) })), entries: [] };
    save();
  }
  const from = t => {
    const s = { op: "select", f: [], o: [], row: null };
    const api = {
      select() { s.op = "select"; return api; },
      order(c, opt) { s.o.push([c, !(opt && opt.ascending === false)]); return api; },
      insert(r) { s.op = "insert"; s.row = r; return api; },
      delete() { s.op = "delete"; return api; },
      update(r) { s.op = "update"; s.row = r; return api; },
      eq(c, v) { s.f.push([c, v]); return api; },
      then(res, rej) {
        return new Promise(r => {
          const match = x => s.f.every(([c, v]) => x[c] === v);
          if (s.op === "insert") {
            const row = { id: uid(), created_at: new Date().toISOString(), ...s.row };
            if (row.amount != null) row.amount = Number(row.amount);
            db[t].push(row); save(); return r({ data: [row], error: null });
          }
          if (s.op === "update") { db[t].filter(match).forEach(x => Object.assign(x, s.row)); save(); return r({ data: null, error: null }); }
          if (s.op === "delete") {
            const gone = db[t].filter(match).map(x => x.id);
            db[t] = db[t].filter(x => !match(x));
            if (t === "parties") db.entries = db.entries.filter(e => !gone.includes(e.party_id));
            save(); return r({ data: null, error: null });
          }
          const out = db[t].filter(match).sort((x, y) => {
            for (const [c, asc] of s.o) { if (x[c] !== y[c]) return (x[c] > y[c] ? 1 : -1) * (asc ? 1 : -1); }
            return 0;
          });
          r({ data: out, error: null });
        }).then(res, rej);
      }
    };
    return api;
  };
  return {
    from,
    auth: {
      getSession: async () => ({ data: { session: { demo: true } } }),
      signInWithPassword: async () => ({ error: null }),
      signOut: async () => ({ error: null })
    }
  };
};