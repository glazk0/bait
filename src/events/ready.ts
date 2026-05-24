import { Events } from "discord.js";
import { logger } from "#config/logger";
import { defineEvent } from "#core/event";

export default defineEvent({
  name: Events.ClientReady,
  once: true,
  execute(client) {
    logger.info(
      {
        tag: client.user.tag,
        shardId: client.shard?.ids[0] ?? 0,
        guildCount: client.guilds.cache.size,
      },
      "Client ready",
    );
  },
});
