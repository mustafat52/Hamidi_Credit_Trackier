// Copies the app into dist/ and generates dist/config.js from environment variables.
// No dependencies. Reads ./.env locally; on Vercel it uses Project Environment Variables.
const fs = require("fs"), path = require("path");

if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const e = process.env, demo = String(e.DEMO_MODE).toLowerCase() === "true";
// tidy common copy/paste mistakes in the Supabase URL
if (e.SUPABASE_URL) {
  let u = e.SUPABASE_URL.trim().replace(/^["']|["']$/g, "");
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  const m = u.match(/^(https?:\/\/[^\/]+)/i); u = m ? m[1] : u;
  e.SUPABASE_URL = u;
  if (!/\.supabase\.(co|in)$/i.test(u) && !/localhost|127\.0\.0\.1/.test(u)) console.warn("! SUPABASE_URL looks unusual: " + u + "  (expected https://xxxx.supabase.co)");
}
if (e.SUPABASE_ANON_KEY) e.SUPABASE_ANON_KEY = e.SUPABASE_ANON_KEY.trim().replace(/^["']|["']$/g, "");

if (!demo && (!e.SUPABASE_URL || !e.SUPABASE_ANON_KEY || e.SUPABASE_URL.includes("YOUR-PROJECT"))) {
  console.error("\n✗ SUPABASE_URL and SUPABASE_ANON_KEY are required when DEMO_MODE is not true.\n  Set them in .env (local) or Vercel > Settings > Environment Variables.\n");
  process.exit(1);
}

fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist");
for (const f of ["index.html", "app.js", "demo.js", "sw.js", "manifest.webmanifest", "icons"]) {
  fs.cpSync(f, path.join("dist", f), { recursive: true });
}
const cfg = {
  demo,
  url: e.SUPABASE_URL || "",
  key: e.SUPABASE_ANON_KEY || "",
  owner: e.OWNER_NAME || "Burhanuddin",
  shop: e.SHOP_NAME || "Hamidi Stores",
  countryCode: e.COUNTRY_CODE || "91"
};
fs.writeFileSync("dist/config.js", "window.CFG = " + JSON.stringify(cfg, null, 2) + ";\n");
console.log(`✓ Built dist/  (${demo ? "DEMO mode: no login, fake local data" : "LIVE mode: Supabase login"})`);