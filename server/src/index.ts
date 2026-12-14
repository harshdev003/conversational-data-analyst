import { AnthropicPlanner } from "./ai/anthropicPlanner.js";
import { MockPlanner } from "./ai/mockPlanner.js";
import type { Planner } from "./ai/planner.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { openDatabases } from "./db/connection.js";

const cfg = loadConfig();
const { readOnly } = openDatabases(cfg.DATABASE_FILE);
const planner: Planner =
  cfg.AI_PROVIDER === "anthropic" ? new AnthropicPlanner(cfg.ANTHROPIC_API_KEY!, cfg.ANTHROPIC_MODEL) : new MockPlanner();

createApp(readOnly, planner, cfg.CLIENT_ORIGIN).listen(cfg.API_PORT, () => {
  console.log(`API listening on http://localhost:${cfg.API_PORT} (planner: ${planner.name})`);
});
