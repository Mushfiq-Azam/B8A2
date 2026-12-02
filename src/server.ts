import { createApp } from "./app.js";
import { env } from "./config/env.js";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`EventHive API listening on http://localhost:${env.PORT}`);
});

const shutdown = (signal: NodeJS.Signals): void => {
  console.log(`${signal} received. Shutting down gracefully...`);

  server.close((error) => {
    if (error) {
      console.error("Error while shutting down the server:", error);
      process.exitCode = 1;
      return;
    }

    process.exitCode = 0;
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
