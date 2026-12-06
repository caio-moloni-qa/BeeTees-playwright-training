import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * Reads a named test-data fixture captured by an ADLC recipe replay
 * (`npm run adlc -- replay <slug>` → playwright/.fixtures/<slug>.json).
 *
 * Tests never build or discover data themselves — they read fixtures by name. If the
 * fixture is missing or stale, replay the recipe; if the replay fails, the SDET re-records it.
 */
export function adlcFixture<T = unknown>(slug: string, name: string): T {
  const file = path.resolve(process.cwd(), "playwright", ".fixtures", `${slug}.json`);
  if (!existsSync(file)) {
    throw new Error(`Missing fixture store for '${slug}'. Run: npm run adlc -- replay ${slug}`);
  }
  const store = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  if (!(name in store)) {
    throw new Error(`Fixture '${name}' not captured by any '${slug}' recipe (.adlc/${slug}/recipes/).`);
  }
  return store[name] as T;
}
