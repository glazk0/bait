import { deployCommands, registerCommands } from "#commands/index";
import { registerComponents } from "#components/index";
import { env } from "#config/env";
import { logger } from "#config/logger";
import { createClient } from "#core/client";
import { closeDatabase } from "#database/client";
import { registerEvents } from "#events/index";
import { initI18n } from "#i18n/index";
import { closeRedis, redis } from "#cache/client";

async function main(): Promise<void> {
  await redis.connect();

  await initI18n();

  await Promise.all([registerCommands(), registerComponents()]);

  const client = createClient();

  await registerEvents(client);

  await client.login(env.DISCORD_TOKEN);

  const shardId = client.shard?.ids[0] ?? 0;

  if (shardId === 0) {
    await deployCommands(client);
  }

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal, shardId }, "Shutting down shard");
    try {
      client.destroy();
      await closeRedis();
      await closeDatabase();
    } catch (error) {
      logger.error({ error }, "Error during shutdown");
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

await main();
