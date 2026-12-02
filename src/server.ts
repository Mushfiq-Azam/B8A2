
import app from "./app.js";
import { pool, closePool } from "./config/db.js";
import { env } from "./config/env.js";

const startServer = async (): Promise<void> => {
  try {
    // Verify PostgreSQL connection
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected successfully.");

    const server = app.listen(env.PORT, () => {
      console.log(
        `EventHive API listening on http://localhost:${env.PORT}`,
      );
    });

    server.on("error", (error: NodeJS.ErrnoException) => {
      console.error("Failed to start HTTP server:", error.message);
      process.exit(1);
    });

    let isShuttingDown = false;

    const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
      if (isShuttingDown) return;

      isShuttingDown = true;
      console.log(`${signal} received. Shutting down gracefully...`);

      try {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => {
            if (error) reject(error);
            else resolve();
          });
        });

        await closePool();

        console.log("Graceful shutdown complete.");
        process.exitCode = 0;
      } catch (error) {
        console.error("Error during graceful shutdown:", error);
        process.exitCode = 1;
      }
    };

    process.on("SIGINT", () => void shutdown("SIGINT"));
    process.on("SIGTERM", () => void shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to connect to PostgreSQL:", error);
    await closePool();
    process.exit(1);
  }
};

void startServer();
