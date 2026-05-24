import { Events } from "discord.js";
import { eq } from "drizzle-orm";
import { logger } from "#config/logger";
import { defineEvent } from "#core/event";
import { database } from "#database/client";
import { guilds } from "#database/schema/guild";
import { invalidateGuildConfig } from "#database/guild-cache";

export default defineEvent({
  name: Events.ChannelDelete,
  async execute(channel) {
    if (channel.isDMBased()) return;

    try {
      const [row] = await database
        .select({
          honeypotChannelId: guilds.honeypotChannelId,
          logChannelId: guilds.logChannelId,
        })
        .from(guilds)
        .where(eq(guilds.id, channel.guild.id))
        .limit(1);

      if (!row) return;

      const patch: {
        honeypotChannelId?: null;
        logChannelId?: null;
        updatedAt: Date;
      } = {
        updatedAt: new Date(),
      };

      if (row.honeypotChannelId === channel.id) patch.honeypotChannelId = null;
      if (row.logChannelId === channel.id) patch.logChannelId = null;

      if (Object.keys(patch).length === 1) return;

      await database.update(guilds).set(patch).where(eq(guilds.id, channel.guild.id));
      await invalidateGuildConfig(channel.guild.id);
    } catch (error) {
      logger.error(
        { error, guildId: channel.guild.id, channelId: channel.id },
        "Error while clearing deleted channel from guild config",
      );
    }
  },
});
