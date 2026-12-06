#!/usr/bin/env node
/**
 * Stage 10 reporting — deterministic, no AI.
 * Reads a Playwright JSON report and prints a Markdown summary by priority (@P0–@P3)
 * and by intent (scenario-id prefix, e.g. @HM-07 → HM), plus the failing tests.
 *
 *   node .adlc/scripts/summarize-results.mjs results.json [title]
 */
import { readFileSync } from "node:fs";

const [file, title = "Resultados"] = process.argv.slice(2);
const report = JSON.parse(readFileSync(file, "utf8"));

const tests = [];
(function walk(suite, parents) {
  for (const s of suite.suites ?? []) walk(s, [...parents, s.title]);
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      const tags = [...(spec.tags ?? []), ...(t.tags ?? [])].map((x) => (x.startsWith("@") ? x : `@${x}`));
      tests.push({ title: spec.title, file: spec.file, status: t.status, tags });
    }
  }
})(report, []);

const OUTCOME = { expected: "passou", unexpected: "falhou", flaky: "flaky", skipped: "pulado" };
const bucket = () => ({ passou: 0, falhou: 0, flaky: 0, pulado: 0 });
const byPrio = new Map();
const byIntent = new Map();
for (const t of tests) {
  const o = OUTCOME[t.status] ?? "falhou";
  const prio = t.tags.find((x) => /^@P[0-3]$/.test(x)) ?? "sem prioridade";
  const id = t.tags.find((x) => /^@[A-Z]{2,6}-\d{2,}$/.test(x));
  const intent = id ? id.slice(1).split("-")[0] : "sem intenção";
  for (const [map, key] of [[byPrio, prio], [byIntent, intent]]) {
    if (!map.has(key)) map.set(key, bucket());
    map.get(key)[o]++;
  }
}

const order = (a, b) => (a.startsWith("sem") ? 1 : b.startsWith("sem") ? -1 : a.localeCompare(b));
const table = (label, map) =>
  [
    `| ${label} | passou | falhou | flaky | pulado |`,
    "|---|---:|---:|---:|---:|",
    ...[...map.keys()].sort(order).map((k) => {
      const b = map.get(k);
      return `| ${k} | ${b.passou} | ${b.falhou} | ${b.flaky} | ${b.pulado} |`;
    }),
  ].join("\n");

const failed = tests.filter((t) => t.status === "unexpected");
const total = tests.length;
const ok = tests.filter((t) => t.status === "expected").length;

console.log(`## ${title}\n`);
console.log(`**${ok} de ${total}** testes passaram${failed.length ? `, **${failed.length} falharam**` : ""}.\n`);
console.log(table("Prioridade", byPrio) + "\n");
console.log(table("Intenção", byIntent) + "\n");
if (failed.length) {
  console.log("### Falhas\n");
  for (const t of failed) console.log(`- \`${t.file}\` — ${t.title}`);
}
