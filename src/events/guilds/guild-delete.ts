import { Events } from "discord.js";
import { eq } from "drizzle-orm";
import { logger } from "#config/logger";
import { defineEvent } from "#core/event";
import { database } from "#database/client";
import { guilds } from "#database/schema/guild";
import { invalidateGuildLocale } from "#i18n/resolve";
import { invalidateGuildConfig } from "#database/guild-cache";

export default defineEvent({
  name: Events.GuildDelete,
  async execute(guild) {
    if (!guild.available) return;
    try {
      await database.delete(guilds).where(eq(guilds.id, guild.id));
      await Promise.all([invalidateGuildConfig(guild.id), invalidateGuildLocale(guild.id)]);
    } catch (error) {
      logger.error({ error, guildId: guild.id }, "Error while deleting guild from database");
    }
  },
});
