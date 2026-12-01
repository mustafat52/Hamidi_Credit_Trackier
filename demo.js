// Offline demo backend (used only when CFG.demo = true). Data lives in this browser's localStorage.
window.makeDemoClient = function () {
  const K = "udhaar-demo-db";
  let db = JSON.parse(localStorage.getItem(K) || "null");
  const save = () => localStorage.setItem(K, JSON.stringify(db));
  const uid = () => crypto.randomUUID();
  const day = n => new Date(Date.now() - n * 864e5).toLocaleDateString("en-CA");
  if (!db) {
    const a = uid(), b = uid(), c = uid();
    db = {
      parties: [
        { id: a, name: "Fatema Bhen", phone: "9876543210", created_at: day(40) },
        { id: b, name: "Zainab Saifee", phone: "9123456780", created_at: day(30) },
        { id: c, name: "Munira Hamid", phone: "", created_at: day(10) }
      ],
      entries: [
        { id: uid(), party_id: a, kind: "purchase", item: "Rida (2)", amount: 3200, entry_date: day(25), created_at: day(25) },
        { id: uid(), party_id: a, kind: "purchase", item: "Night dress", amount: 850, entry_date: day(9), created_at: day(9) },
        { id: uid(), party_id: a, kind: "payment", item: null, amount: 1000, entry_date: day(5), created_at: day(5) },
        { id: uid(), party_id: b, kind: "purchase", item: "Safras set", amount: 1450, entry_date: day(12), created_at: day(12) },
        { id: uid(), party_id: c, kind: "purchase", item: "Izar, Petikot", amount: 900, entry_date: day(3), created_at: day(3) },
        { id: uid(), party_id: c, kind: "payment", item: null, amount: 900, entry_date: day(1), created_at: day(1) }
      ]
    };
    save();
  }
  const from = t => {
    const s = { op: "select", f: [], o: [], row: null };
    const api = {
      select() { s.op = "select"; return api; },
      order(c, opt) { s.o.push([c, !(opt && opt.ascending === false)]); return api; },
      insert(r) { s.op = "insert"; s.row = r; return api; },
      delete() { s.op = "delete"; return api; },
      eq(c, v) { s.f.push([c, v]); return api; },
      then(res, rej) {
        return new Promise(r => {
          const match = x => s.f.every(([c, v]) => x[c] === v);
          if (s.op === "insert") {
            const row = { id: uid(), created_at: new Date().toISOString(), ...s.row };
            if (row.amount != null) row.amount = Number(row.amount);
            db[t].push(row); save(); return r({ data: [row], error: null });
          }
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