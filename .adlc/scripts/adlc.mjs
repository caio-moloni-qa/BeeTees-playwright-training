#!/usr/bin/env node
/**
 * ADLC harness — deterministic, no AI.
 *
 * The harness (not the model) decides which step runs next, holds the human
 * gates, replays test-data recipes, and checks acceptance-suite ↔ test
 * traceability. Agents may call every subcommand EXCEPT `approve` / `revoke`,
 * which refuse to run inside a Claude Code shell.
 *
 *   node .adlc/scripts/adlc.mjs init <slug> "<title>"
 *   node .adlc/scripts/adlc.mjs status [slug]
 *   node .adlc/scripts/adlc.mjs require <slug> <gate>      exit 1 unless approved & fresh
 *   node .adlc/scripts/adlc.mjs approve <slug> <gate>      HUMAN ONLY
 *   node .adlc/scripts/adlc.mjs revoke <slug> <gate>       HUMAN ONLY
 *   node .adlc/scripts/adlc.mjs check [slug|--all]         suite lint + traceability
 *   node .adlc/scripts/adlc.mjs replay [slug|--all]        replay recipes → fixture store
 *   node .adlc/scripts/adlc.mjs release <env> <ver> <sha>  stage 9: point an environment at a published build
 */
import { createHash } from "node:crypto";
import { execFileSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ADLC = path.join(ROOT, ".adlc");
const SPEC_DIR = path.join(ROOT, "playwright", "tests");
const FIXTURE_STORE = path.join(ROOT, "playwright", ".fixtures");

/** Gate → who signs it off, and the artifact whose content the approval is pinned to. */
const GATES = {
  intent: { owner: "Product / PO", artifact: (s) => `${s}/intent.md` },
  plan: { owner: "Developer", artifact: (s) => `${s}/implementation-plan.md` },
  suite: { owner: "SDET (qa:approved)", artifact: (s) => `${s}/${s}.feature` },
  tests: { owner: "SDET", artifact: null },
  code: { owner: "Developer", artifact: null },
};

/** The line. Each step: what must exist / be approved before it counts as done. */
const STEPS = [
  { n: 1, name: "Intent", cmd: "/intent-create", done: (s, st) => has(s, "intent.md") && ok(s, st, "intent"), gate: "intent", artifact: "intent.md" },
  { n: 2, name: "Plan", cmd: "/adlc-plan", done: (s, st) => has(s, "implementation-plan.md") && ok(s, st, "plan"), gate: "plan", artifact: "implementation-plan.md" },
  { n: 3, name: "Acceptance suite", cmd: "/qe-step", done: (s, st) => has(s, `${s}.feature`) && ok(s, st, "suite"), gate: "suite", artifact: (s) => `${s}.feature` },
  { n: 4, name: "Test data", cmd: "/qe-step (data)", done: (s) => recipes(s).length > 0 || noDataNeeded(s), gate: null, artifact: "recipes/" },
  { n: 5, name: "Acceptance tests", cmd: "/qe-tests", done: (s, st) => traceability(s).errors.length === 0 && ok(s, st, "tests"), gate: "tests", artifact: "playwright/tests" },
  { n: 6, name: "Code", cmd: "/adlc-implement", done: (s, st) => ok(s, st, "code"), gate: "code", artifact: null },
  { n: 7, name: "Pull request", cmd: "open PR → CI (pr-validation.yml) + human review", done: () => false, gate: null, artifact: null },
];

// ───────────────────────── helpers ─────────────────────────
const p = (...xs) => path.join(ADLC, ...xs);
const has = (slug, f) => existsSync(p(slug, f));
// Hash normalised content, so CRLF (Windows checkout) vs LF (CI) doesn't make an approval stale.
const sha = (file) =>
  createHash("sha256").update(readFileSync(file, "utf8").replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);
const die = (msg, code = 1) => {
  console.error(msg);
  process.exit(code);
};
const gitUser = () => {
  try {
    return execSync("git config user.name", { cwd: ROOT }).toString().trim() || "unknown";
  } catch {
    return "unknown";
  }
};
const gitHead = () => {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim();
  } catch {
    return null;
  }
};

function slugs() {
  return readdirSync(ADLC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(p(d.name, "status.json")))
    .map((d) => d.name);
}

function load(slug) {
  if (!existsSync(p(slug, "status.json"))) die(`No intent '${slug}'. Run: adlc init ${slug} "<title>"`);
  return JSON.parse(readFileSync(p(slug, "status.json"), "utf8"));
}

function save(slug, st) {
  writeFileSync(p(slug, "status.json"), JSON.stringify(st, null, 2) + "\n");
}

/** approved | stale (artifact changed since approval) | pending */
function gateState(slug, st, gate) {
  const g = st.gates?.[gate];
  if (!g) return "pending";
  const art = GATES[gate].artifact;
  if (art && g.hash) {
    const f = p(art(slug));
    if (!existsSync(f) || sha(f) !== g.hash) return "stale";
  }
  return "approved";
}
const ok = (slug, st, gate) => gateState(slug, st, gate) === "approved";

function recipes(slug) {
  const dir = p(slug, "recipes");
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".recipe.json")) : [];
}
function noDataNeeded(slug) {
  return has(slug, `${slug}.feature`) && /#\s*test-data:\s*none/i.test(readFileSync(p(slug, `${slug}.feature`), "utf8"));
}

// ───────────────────────── Gherkin suite parsing ─────────────────────────
const DISPOSITIONS = ["@ready", "@blocked", "@needs-human"];
const PRIORITIES = ["@P0", "@P1", "@P2", "@P3"];
const LAYERS = ["@ui", "@api", "@unit", "@integration"];
const ID_RE = /^@[A-Z]{2,6}-\d{2,}$/;

function parseFeature(slug) {
  const file = p(slug, `${slug}.feature`);
  if (!existsSync(file)) return null;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const scenarios = [];
  let tags = [];
  let comments = [];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith("#")) comments.push(line);
    else if (line.startsWith("@")) tags.push(...line.split(/\s+/).filter((t) => t.startsWith("@")));
    else if (/^Scenario( Outline)?:/.test(line)) {
      scenarios.push({ title: line.replace(/^Scenario( Outline)?:\s*/, ""), tags, comments, line: i + 1 });
      tags = [];
      comments = [];
    } else if (line) {
      // any other content line: only comments directly above a scenario's tags bind to it
      comments = [];
    }
  });
  return { file, scenarios };
}

function lintSuite(slug) {
  const parsed = parseFeature(slug);
  const errors = [];
  if (!parsed) return { scenarios: [], errors: [`${slug}: no ${slug}.feature`] };
  const ids = new Set();
  for (const sc of parsed.scenarios) {
    const where = `${slug}.feature:${sc.line} "${sc.title}"`;
    const id = sc.tags.filter((t) => ID_RE.test(t));
    const disp = sc.tags.filter((t) => DISPOSITIONS.includes(t));
    const prio = sc.tags.filter((t) => PRIORITIES.includes(t));
    const layer = sc.tags.filter((t) => LAYERS.includes(t));
    if (id.length !== 1) errors.push(`${where}: needs exactly one scenario id tag like @HM-01`);
    if (disp.length !== 1) errors.push(`${where}: needs exactly one of ${DISPOSITIONS.join(" ")}`);
    if (prio.length !== 1) errors.push(`${where}: needs exactly one of ${PRIORITIES.join(" ")}`);
    if (layer.length !== 1) errors.push(`${where}: needs exactly one layer ${LAYERS.join(" ")}`);
    if (!sc.comments.some((c) => /^#\s*priority:/i.test(c))) errors.push(`${where}: needs a '# priority: <reason>' comment`);
    if (disp[0] === "@blocked" && !sc.comments.some((c) => /^#\s*blocked:\s*\d{4}-\d{2}-\d{2}\b.+/i.test(c)))
      errors.push(`${where}: @blocked needs a '# blocked: YYYY-MM-DD <reason>' comment`);
    if (id[0]) {
      if (ids.has(id[0])) errors.push(`${where}: duplicate id ${id[0]}`);
      ids.add(id[0]);
    }
    sc.id = id[0];
    sc.disposition = disp[0];
    sc.priority = prio[0];
  }
  return { scenarios: parsed.scenarios, errors };
}

/** Every Playwright test title in playwright/tests, with its modifier (fixme/skip/…). */
function collectTests() {
  const out = [];
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith(".spec.ts")) {
        const src = readFileSync(f, "utf8");
        const re = /\btest(?:\.(fixme|skip|only|fail))?\(\s*(["'`])((?:\\.|(?!\2)[\s\S])*?)\2/g;
        let m;
        while ((m = re.exec(src))) out.push({ file: path.relative(ROOT, f), modifier: m[1] || null, title: m[3] });
      }
    }
  };
  walk(SPEC_DIR);
  return out;
}

function traceability(slug) {
  const { scenarios, errors } = lintSuite(slug);
  const tests = collectTests();
  const rows = [];
  for (const sc of scenarios) {
    if (!sc.id) continue;
    const matches = tests.filter((t) => t.title.split(/\s+/).includes(sc.id));
    const row = { id: sc.id, priority: sc.priority, disposition: sc.disposition, tests: matches, problem: null };
    if (sc.disposition === "@ready" && !matches.some((t) => !t.modifier)) row.problem = "@ready but no active test";
    else if (sc.disposition === "@blocked" && !matches.some((t) => t.modifier === "fixme"))
      row.problem = "@blocked but no test.fixme written";
    else if (matches.some((t) => sc.priority && !t.title.split(/\s+/).includes(sc.priority)))
      row.problem = `test title missing priority ${sc.priority}`;
    if (row.problem) errors.push(`${sc.id}: ${row.problem}`);
    rows.push(row);
  }
  return { rows, errors };
}

// ───────────────────────── recipe replay ─────────────────────────
function getPath(obj, pathStr) {
  // supports a.b.c, a.length, a[*].b (fan-out → array), a[id=x].b (first item whose field equals x)
  let cur = [obj];
  let fanned = false;
  for (const part of pathStr.split(".")) {
    const pick = part.match(/^(.+)\[(\w+)=([^\]]+)\]$/);
    if (pick) {
      const [, key, field, value] = pick;
      cur = cur.map((v) => (Array.isArray(v?.[key]) ? v[key].find((x) => String(x?.[field]) === value) : undefined));
      continue;
    }
    const star = part.endsWith("[*]");
    const key = star ? part.slice(0, -3) : part;
    cur = cur.map((v) => (key === "length" && Array.isArray(v) ? v.length : v?.[key]));
    if (star) {
      cur = cur.flatMap((v) => (Array.isArray(v) ? v : []));
      fanned = true;
    }
  }
  return fanned ? cur : cur[0];
}

function checkOne(value, chk) {
  if ("equals" in chk) return value === chk.equals;
  if ("gte" in chk) return typeof value === "number" && value >= chk.gte;
  if ("lte" in chk) return typeof value === "number" && value <= chk.lte;
  if ("type" in chk) return typeof value === chk.type;
  if ("exists" in chk) return (value !== undefined && value !== null) === chk.exists;
  throw new Error(`Unknown check ${JSON.stringify(chk)}`);
}

const mask = (v) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 4 ? `…${s.slice(-4)}` : s;
};

async function replay(slug) {
  const files = recipes(slug);
  if (!files.length) {
    console.log(`${slug}: no recipes`);
    return true;
  }
  const fixtures = {};
  let allOk = true;
  for (const f of files) {
    const recipe = JSON.parse(readFileSync(p(slug, "recipes", f), "utf8"));
    const base = process.env.ADLC_API_URL || recipe.baseUrl || "http://localhost:3001";
    const cookies = new Map();
    console.log(`▶ ${slug}/${f} against ${base}`);
    for (const step of recipe.steps) {
      const [method, route] = step.call.split(/\s+/);
      const write = method !== "GET";
      const headers = { "Content-Type": "application/json" };
      if (cookies.size) headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
      let res;
      try {
        res = await fetch(base + route, { method, headers, body: step.body ? JSON.stringify(step.body) : undefined });
      } catch (e) {
        console.error(`  ✗ ${step.id}: ${method} ${route} — ${e.message} (is the API running?)`);
        allOk = false;
        break;
      }
      for (const c of res.headers.getSetCookie?.() ?? []) {
        const [kv] = c.split(";");
        const [k, ...v] = kv.split("=");
        cookies.set(k, v.join("="));
      }
      const body = await res.json().catch(() => null);
      const failures = [];
      if (step.expect?.status && res.status !== step.expect.status) failures.push(`status ${res.status} ≠ ${step.expect.status}`);
      for (const chk of step.expect?.checks ?? []) {
        const v = getPath(body, chk.path);
        const pass = Array.isArray(v) && chk.path.includes("[*]") ? v.length > 0 && v.every((x) => checkOne(x, chk)) : checkOne(v, chk);
        if (!pass) failures.push(`${chk.path} failed ${JSON.stringify(chk)}`);
      }
      if (failures.length) {
        console.error(`  ✗ ${step.id}${write ? " [write]" : ""}: ${failures.join("; ")}`);
        allOk = false;
        break;
      }
      for (const [name, from] of Object.entries(step.capture ?? {})) {
        fixtures[name] = getPath(body, from);
        console.log(`    captured ${name} = ${mask(fixtures[name])}`);
      }
      console.log(`  ✓ ${step.id}${write ? " [write]" : ""}`);
    }
  }
  if (allOk) {
    mkdirSync(FIXTURE_STORE, { recursive: true });
    writeFileSync(path.join(FIXTURE_STORE, `${slug}.json`), JSON.stringify(fixtures, null, 2) + "\n");
    console.log(`  → fixtures written to playwright/.fixtures/${slug}.json`);
  } else {
    console.error(`  recipe failed — the data is stale or the state no longer exists. SDET: re-run /qe-step data for '${slug}'.`);
  }
  return allOk;
}

// ───────────────────────── commands ─────────────────────────
function status(slug) {
  const st = load(slug);
  console.log(`\n${st.title}  (.adlc/${slug})`);
  let next = null;
  for (const step of STEPS) {
    const done = step.done(slug, st);
    const gate = step.gate ? `${step.gate}: ${gateState(slug, st, step.gate)}` : "";
    const by = step.gate && st.gates?.[step.gate] ? ` by ${st.gates[step.gate].by} ${st.gates[step.gate].at.slice(0, 10)}` : "";
    console.log(`  ${done ? "✔" : "·"} ${step.n}. ${step.name.padEnd(17)} ${gate}${by}`);
    if (!done && !next) next = step;
  }
  if (next) {
    const art = typeof next.artifact === "function" ? next.artifact(slug) : next.artifact;
    const artifactExists = art && (art.startsWith("playwright") || has(slug, art.replace(/\/$/, "")));
    const gs = next.gate ? gateState(slug, st, next.gate) : null;
    if (next.gate && artifactExists && gs !== "approved") {
      console.log(`\n  NEXT: human gate — ${GATES[next.gate].owner} reviews and runs:`);
      console.log(`        npm run adlc -- approve ${slug} ${next.gate}${gs === "stale" ? "   (artifact changed since last approval)" : ""}`);
    } else {
      console.log(`\n  NEXT: ${next.cmd} ${slug}`);
    }
  }
}

function approve(slug, gate, revoke = false) {
  if (process.env.CLAUDECODE || process.env.CLAUDE_CODE_ENTRYPOINT)
    die("✋ Gates are human decisions. Agents never approve — run this in your own terminal.", 2);
  if (!GATES[gate]) die(`Unknown gate '${gate}'. One of: ${Object.keys(GATES).join(", ")}`);
  const st = load(slug);
  st.gates ??= {};
  if (revoke) {
    delete st.gates[gate];
  } else {
    const art = GATES[gate].artifact;
    if (art && !existsSync(p(art(slug)))) die(`Nothing to approve: .adlc/${art(slug)} does not exist.`);
    if (gate === "tests") {
      const { errors } = traceability(slug);
      if (errors.length) die(`Traceability errors — fix before approving:\n  ${errors.join("\n  ")}`);
    }
    st.gates[gate] = { by: gitUser(), at: new Date().toISOString(), ...(art ? { hash: sha(p(art(slug))) } : { commit: gitHead() }) };
  }
  save(slug, st);
  console.log(`${revoke ? "Revoked" : "Approved"} ${gate} for ${slug}.`);
  status(slug);
}

const [cmd, a1, a2] = process.argv.slice(2);
switch (cmd) {
  case "init": {
    if (!a1 || !/^[a-z0-9-]+$/.test(a1)) die("Usage: init <kebab-slug> \"<title>\"");
    if (existsSync(p(a1, "status.json"))) die(`${a1} already exists`);
    mkdirSync(p(a1, "recipes"), { recursive: true });
    save(a1, { slug: a1, title: a2 || a1, createdAt: new Date().toISOString(), gates: {} });
    console.log(`Created .adlc/${a1}/`);
    break;
  }
  case "status":
    (a1 ? [a1] : slugs()).forEach(status);
    break;
  case "require": {
    const st = load(a1);
    const s = gateState(a1, st, a2);
    if (s !== "approved") die(`⛔ Gate '${a2}' for ${a1} is ${s}. ${GATES[a2].owner} must approve: npm run adlc -- approve ${a1} ${a2}`);
    console.log(`✔ ${a2} approved for ${a1}`);
    break;
  }
  case "approve":
    approve(a1, a2);
    break;
  case "revoke":
    approve(a1, a2, true);
    break;
  case "check": {
    const list = !a1 || a1 === "--all" ? slugs() : [a1];
    let failed = false;
    for (const s of list) {
      const st = load(s);
      const enforce = ok(s, st, "suite");
      // An intent before stage 3 has no suite yet; that's normal, not a lint error. A suite that
      // was approved and then went missing still fails below (its gate is stale, the lint errors).
      if (!has(s, `${s}.feature`) && gateState(s, st, "suite") === "pending") {
        console.log(`\n${s}  (no acceptance suite yet → stage 3: /qe-step ${s})`);
        continue;
      }
      const lint = lintSuite(s);
      const trace = has(s, `${s}.feature`) ? traceability(s) : { rows: [], errors: [] };
      console.log(`\n${s}  (suite ${gateState(s, st, "suite")}${enforce ? " → traceability enforced" : " → traceability advisory"})`);
      for (const r of trace.rows)
        console.log(`  ${r.problem ? "✗" : "✓"} ${r.id.padEnd(8)} ${r.priority ?? "  "} ${(r.disposition ?? "").padEnd(12)} ${r.tests.length} test(s)${r.problem ? " — " + r.problem : ""}`);
      for (const e of lint.errors) console.log(`  ✗ ${e}`);
      if (lint.errors.length || (enforce && trace.errors.length)) failed = true;
    }
    process.exitCode = failed ? 1 : 0;
    break;
  }
  case "replay": {
    const list = !a1 || a1 === "--all" ? slugs() : [a1];
    let allOk = true;
    for (const s of list) allOk = (await replay(s)) && allOk;
    process.exitCode = allOk ? 0 : 1; // exitCode, not exit(): lets open fetch sockets close (Windows libuv assert)
    break;
  }
  case "release": {
    // Stage 9: drafts the release change. A human approves it as a PR review, like any change.
    const [env, version, commit] = process.argv.slice(3);
    if (!env || !/^\d+\.\d+\.\d+$/.test(version ?? "") || !commit)
      die("Usage: release <env> <version> <commit>   e.g. release stg 0.0.42 1a2b3c4");
    // execFileSync, no shell: cmd.exe would eat the ^ in rev^{commit} on Windows.
    const git = (args) =>
      execFileSync("git", args.split(" "), { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
    let sha;
    try {
      sha = git(`rev-parse --verify ${commit}^{commit}`);
    } catch {
      die(`Commit ${commit} not found locally. Run: git fetch origin master`);
    }
    try {
      git(`merge-base --is-ancestor ${sha} origin/master`);
    } catch {
      die(`${sha.slice(0, 7)} is not on origin/master. Only merged, published builds can be released.`);
    }
    const file = path.join(ROOT, "environments", env, "release.json");
    const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ env, version, commit: sha }, null, 2) + "\n");
    const range = prev.commit ? `${prev.commit}..${sha}` : sha;
    const changes = git(`log --first-parent --format=%h%x20%s ${range}`).split("\n").filter(Boolean);
    console.log(`environments/${env}/release.json: ${prev.version ?? "(none)"} → ${version}`);
    console.log(`\nPR body — what this release brings:\n${changes.map((c) => `- ${c}`).join("\n")}`);
    break;
  }
  default:
    console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0]);
}
