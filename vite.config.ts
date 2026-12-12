import { defineConfig } from "vitest/config";

/**
 * `pnpm test` runs everything, with the balance files as a quick 40-seed smoke.
 * `pnpm test:balance` (`--mode balance`) runs only src/sim/balance with the full 100-seed band
 * gate (docs/03-design/invariants.md #10).
 */
export default defineConfig(({ mode }) => {
  const gate = mode === "balance";
  return {
    test: {
      include: gate ? ["src/sim/balance/**/*.test.ts"] : ["src/**/*.test.ts"],
      env: { BALANCE_GATE: gate ? "1" : "" },
    },
  };
});
