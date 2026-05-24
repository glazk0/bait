import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  type Guild as DiscordGuild,
  Events,
  type GuildBasedChannel,
  PermissionFlagsBits,
  type TextChannel,
} from "discord.js";
import { eq } from "drizzle-orm";
import type { TFunction } from "i18next";
import { SUPPORT_SERVER_URL } from "#config/constants";
import { logger } from "#config/logger";
import { defineEvent } from "#core/event";
import { database } from "#database/client";
import { invalidateGuildConfig } from "#database/guild-cache";
import { guilds } from "#database/schema/guild";
import type { FALLBACK_NS } from "#i18n/index";
import { invalidateGuildLocale, pickLocale } from "#i18n/resolve";
import { translator } from "#i18n/translator";

const HONEYPOT_CHANNEL_NAME = "bait-honeypot";
const LOG_CHANNEL_NAME = "bait-logs";

type HoneypotTranslator = TFunction<["honeypot", typeof FALLBACK_NS]>;

export default defineEvent({
  name: Events.GuildCreate,
  async execute(guild) {
    if (!guild.available) return;
    try {
      await database
        .insert(guilds)
        .values({ id: guild.id, locale: guild.preferredLocale })
        .onConflictDoNothing({ target: guilds.id });
      await Promise.all([invalidateGuildConfig(guild.id), invalidateGuildLocale(guild.id)]);
    } catch (error) {
      logger.error({ error, guildId: guild.id }, "Error while inserting guild in database");
      return;
    }

    await autoSetup(guild);
  },
});

async function autoSetup(guild: DiscordGuild): Promise<void> {
  const [row] = await database
    .select({ honeypotChannelId: guilds.honeypotChannelId })
    .from(guilds)
    .where(eq(guilds.id, guild.id))
    .limit(1);
  if (row?.honeypotChannelId) return;

  const t = translator(pickLocale(guild.preferredLocale), "honeypot");
  const notice = findNoticeChannel(guild);
  const buttons = buildNoticeButtons(t);

  const me = guild.members.me;
  if (!me?.permissions.has([PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageRoles])) {
    await postNotice(notice, t("notice.failure_no_permission"), buttons);
    return;
  }

  try {
    const honeypot = await guild.channels.create({
      name: HONEYPOT_CHANNEL_NAME,
      type: ChannelType.GuildText,
      topic: t("topics.honeypot"),
    });

    await honeypot.send(t("warning")).catch((error: unknown) => {
      logger.warn(
        { error, channelId: honeypot.id, guildId: guild.id },
        "Failed to post honeypot warning",
      );
    });

    const logChannel =
      guild.safetyAlertsChannel ??
      (await guild.channels.create({
        name: LOG_CHANNEL_NAME,
        type: ChannelType.GuildText,
        topic: t("topics.log"),
        permissionOverwrites: [
          {
            id: guild.roles.everyone.id,
            deny: [PermissionFlagsBits.ViewChannel],
          },
        ],
        position: guild.channels.cache.size + 1,
      }));

    await database
      .update(guilds)
      .set({
        honeypotChannelId: honeypot.id,
        logChannelId: logChannel.id,
        action: "softban",
      })
      .where(eq(guilds.id, guild.id));

    await invalidateGuildConfig(guild.id);

    const botRole = me.roles.botRole;
    await postNotice(
      notice,
      t("notice.success", {
        honeypot: `<#${honeypot.id}>`,
        logChannel: `<#${logChannel.id}>`,
        role: botRole ? `<@&${botRole.id}>` : me.user.username,
      }),
      buttons,
    );
  } catch (error) {
    logger.error({ error, guildId: guild.id }, "Auto-setup failed");
    await postNotice(
      notice,
      t("notice.failure_unknown", {
        error: error instanceof Error ? error.message : String(error),
      }),
      buttons,
    );
  }
}

function findNoticeChannel(guild: DiscordGuild): TextChannel | null {
  const me = guild.members.me;
  if (!me) return null;

  const required = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];

  if (guild.systemChannel && guild.systemChannel.permissionsFor(me).has(required)) {
    return guild.systemChannel;
  }

  const fallback = guild.channels.cache.find((channel: GuildBasedChannel) => {
    if (channel.type !== ChannelType.GuildText) return false;
    const perms = channel.permissionsFor(me);
    return perms !== null && perms.has(required);
  });

  return (fallback as TextChannel | undefined) ?? null;
}

function buildNoticeButtons(t: HoneypotTranslator): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("setup")
      .setLabel(t("notice.buttons.configure"))
      .setStyle(ButtonStyle.Primary),
  );

  if (SUPPORT_SERVER_URL) {
    row.addComponents(
      new ButtonBuilder()
        .setURL(SUPPORT_SERVER_URL)
        .setLabel(t("notice.buttons.support"))
        .setStyle(ButtonStyle.Link),
    );
  }

  return row;
}

async function postNotice(
  channel: TextChannel | null,
  content: string,
  buttons: ActionRowBuilder<ButtonBuilder>,
): Promise<void> {
  if (!channel) return;
  try {
    await channel.send({ content, components: [buttons] });
  } catch (error) {
    logger.warn(
      { error, channelId: channel.id, guildId: channel.guildId },
      "Failed to post auto-setup notice",
    );
  }
}
