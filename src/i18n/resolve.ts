import type { Interaction } from "discord.js";
import { eq } from "drizzle-orm";
import { database } from "#database/client";
import { guilds } from "#database/schema/guild";
import { cache } from "#cache/index";
import { DEFAULT_LOCALE, type Locale, SUPPORTED_LOCALES } from "./index.ts";

const GUILD_LOCALE_TTL = 60 * 60;
const guildLocaleKey = (id: string): string => `bait:guild:${id}:locale`;

function isSupported(value: string | null | undefined): value is Locale {
  return typeof value === "string" && SUPPORTED_LOCALES.includes(value);
}

async function getGuildLocale(guildId: string): Promise<string | null> {
  const key = guildLocaleKey(guildId);
  const cached = await cache.get<string | null>(key);
  if (cached !== undefined) return cached;

  const [row] = await database
    .select({ locale: guilds.locale })
    .from(guilds)
    .where(eq(guilds.id, guildId))
    .limit(1);

  const value = row?.locale ?? null;
  await cache.set(key, value, GUILD_LOCALE_TTL);
  return value;
}

export async function invalidateGuildLocale(guildId: string): Promise<void> {
  await cache.del(guildLocaleKey(guildId));
}

export async function resolveLocale(interaction: Interaction): Promise<Locale> {
  if (interaction.guildId) {
    const preferredLocale = await getGuildLocale(interaction.guildId);
    if (isSupported(preferredLocale)) return preferredLocale;
  }

  if (isSupported(interaction.locale)) return interaction.locale;
  return DEFAULT_LOCALE;
}

export function pickLocale(value: string | null | undefined): Locale {
  return isSupported(value) ? value : DEFAULT_LOCALE;
}
