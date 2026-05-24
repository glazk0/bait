import { eq } from "drizzle-orm";
import { database } from "#database/client";
import { type Guild, guilds } from "#database/schema/guild";
import { cache } from "#cache/index";

const GUILD_CONFIG_TTL = 60 * 60;
const guildConfigKey = (id: string): string => `bait:guild:${id}:config`;

export async function getGuildConfig(guildId: string): Promise<Guild | null> {
  const key = guildConfigKey(guildId);
  const cached = await cache.get<Guild | null>(key);
  if (cached !== undefined) return cached;

  const [row] = await database.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);

  const value: Guild | null = row ?? null;
  await cache.set(key, value, GUILD_CONFIG_TTL);
  return value;
}

export async function invalidateGuildConfig(guildId: string): Promise<void> {
  await cache.del(guildConfigKey(guildId));
}
