/**
 * Prints a chapter's win-rate table (stage x difficulty) of the bot playing the expected
 * "normal player" profile. Usage: pnpm sim [seeds=100] [difficulty...] [--chapter N]
 * (chapter 1 by default).
 *
 * A battle costs ~0.3 s of CPU, so each stage runs in its own child process.
 */
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { content } from "../src/content";
import { buildBattleConfig } from "../src/core/battle/config";
import type { Difficulty } from "../src/core/types";
import { campaignStages, stageAt } from "../src/core/campaign";
import { expectedProfileAt, simHeroFor } from "../src/sim/expectedProfile";
import { simulateStage, type SimResult } from "../src/sim/simulate";

const ALL: Difficulty[] = ["easy", "normal", "hard"];

interface Row {
  stage: number;
  counts: Record<Difficulty, Record<SimResult, number>>;
}

function runStage(stageIndex: number, seeds: number, ds: Difficulty[]): Row {
  const stage = stageAt(content, stageIndex);
  if (!stage) throw new Error(`no stage at ${stageIndex}`);
  const heroId = simHeroFor(content, stageIndex);
  const counts = {} as Row["counts"];
  for (const d of ds) {
    const c: Record<SimResult, number> = { won: 0, lost: 0, timeout: 0 };
    for (let seed = 1; seed <= seeds; seed++) {
      const p = expectedProfileAt(content, stageIndex, undefined, seed); // offers follow the seed
      c[simulateStage(buildBattleConfig(p, content, stage, d, heroId, seed))] += 1;
    }
    counts[d] = c;
  }
  return { stage: stageIndex, counts };
}

function child(stageIndex: number, seeds: number, ds: Difficulty[]): Promise<Row> {
  const script = fileURLToPath(import.meta.url);
  const args = ["--import", "tsx", script, "--stage", String(stageIndex), String(seeds), ...ds];
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, { maxBuffer: 1 << 20 }, (err, stdout) => {
      if (err) reject(err);
      else resolve(JSON.parse(stdout) as Row);
    });
  });
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv[0] === "--stage") {
    const ds = (argv.slice(3) as Difficulty[]).filter((d) => ALL.includes(d));
    process.stdout.write(JSON.stringify(runStage(Number(argv[1]), Number(argv[2]), ds)));
    return;
  }
  const at = argv.indexOf("--chapter");
  const chapter = at >= 0 ? Number(argv[at + 1]) : 1;
  const rest = at >= 0 ? [...argv.slice(0, at), ...argv.slice(at + 2)] : argv;
  const seeds = Number(rest[0] ?? 100);
  const picked = (rest.slice(1) as Difficulty[]).filter((d) => ALL.includes(d));
  const ds = picked.length > 0 ? picked : ALL;
  const started = Date.now();
  // stage numbers are campaign positions (src/core/campaign): 11..20 for chapter 2
  const orders = campaignStages(content)
    .map((s, i) => ({ s, order: i + 1 }))
    .filter(({ s }) => s.chapter === chapter)
    .map(({ order }) => order);
  const rows = await Promise.all(orders.map((order) => child(order, seeds, ds)));

  const pct = (n: number): string => `${Math.round((n / seeds) * 100)}%`;
  const name: Record<Difficulty, string> = { easy: "Easy", normal: "Normal", hard: "Hard" };
  console.log(`| Stage | Terrain | Level | ${ds.map((d) => name[d]).join(" | ")} | Timeouts |`);
  console.log(`| --- | --- | --- | ${ds.map(() => "---").join(" | ")} | --- |`);
  for (const row of rows) {
    const stage = stageAt(content, row.stage);
    const level = expectedProfileAt(content, row.stage).heroes[simHeroFor(content, row.stage)]?.level ?? 0;
    const cells = ds.map((d) => pct(row.counts[d].won));
    const timeouts = ds.reduce((n, d) => n + row.counts[d].timeout, 0);
    console.log(`| ${stage?.id} | ${stage?.terrain} | ${level} | ${cells.join(" | ")} | ${timeouts} |`);
  }
  console.log(`\n${seeds} seeds per cell, ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

void main();
