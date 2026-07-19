import { loadConfig } from "./config.js";
import { createApp } from "./server.js";
import { FileStore } from "./store.js";

async function main() {
  const config = loadConfig();
  const store = new FileStore(config.dataFilePath);
  await store.init();

  const app = createApp(config, store);
  const server = app.listen(config.port, () => {
    console.log(`PulseGuard listening on :${config.port}`);
    console.log(`Persisting to ${config.dataFilePath}`);
    if (config.webhookUrl) console.log("Alert webhook configured.");
  });

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close();
    await store.flushNow();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
