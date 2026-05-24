import {
  type Channel,
  EmbedBuilder,
  Events,
  type Message,
  PermissionFlagsBits,
  type SendableChannels,
} from "discord.js";
import { logger } from "#config/logger";
import { defineEvent } from "#core/event";
import { database } from "#database/client";
import { getGuildConfig } from "#database/guild-cache";
import { events } from "#database/schema/event";
import { type Action } from "#database/schema/guild";
import { pickLocale } from "#i18n/resolve";
import { translator } from "#i18n/translator";

const HONEYPOT_REASON = "Posted in honeypot channel";
const DELETE_MESSAGE_SECONDS = 604_800;

export default defineEvent({
  name: Events.MessageCreate,
  async execute(message) {
    if (message.author.bot) return;
    if (!message.inGuild()) return;

    const config = await getGuildConfig(message.guildId);
    if (!config?.honeypotChannelId) return;
    if (message.channelId !== config.honeypotChannelId) return;

    const logChannel = config.logChannelId
      ? await fetchSendableChannel(message, config.logChannelId)
      : null;

    if (logChannel) await forwardToLog(message, logChannel);

    const requested: Action = config.action;
    let actionTaken: Action = requested;

    if (requested === "softban" || requested === "ban") {
      const ok = await runBan(message, requested);
      if (!ok) actionTaken = "none";
    }

    await database.insert(events).values({
      guildId: message.guildId,
      userId: message.author.id,
      channelId: message.channelId,
      actionTaken,
    });

    if (logChannel) {
      await postLogEmbed(message, actionTaken, config.locale, logChannel);
    }
  },
});

async function runBan(message: Message<true>, action: "softban" | "ban"): Promise<boolean> {
  const me = message.guild.members.me;

  if (!me?.permissions.has(PermissionFlagsBits.BanMembers)) {
    logger.warn(
      { guildId: message.guildId },
      "Cannot enforce honeypot: missing BanMembers permission",
    );
    return false;
  }

  try {
    await message.guild.members.ban(message.author.id, {
      deleteMessageSeconds: DELETE_MESSAGE_SECONDS,
      reason: HONEYPOT_REASON,
    });

    if (action === "softban") {
      await message.guild.bans.remove(
        message.author.id,
        `${HONEYPOT_REASON} (softban: auto-unban)`,
      );
    }
    return true;
  } catch (error) {
    logger.error(
      { error, guildId: message.guildId, userId: message.author.id, action },
      "Honeypot ban failed",
    );
    return false;
  }
}

async function fetchSendableChannel(
  message: Message<true>,
  logChannelId: string,
): Promise<SendableChannels | null> {
  const channel: Channel | null = await message.client.channels
    .fetch(logChannelId)
    .catch(() => null);
  if (!channel?.isSendable()) return null;
  return channel;
}

async function forwardToLog(message: Message<true>, logChannel: SendableChannels): Promise<void> {
  try {
    await message.forward(logChannel);
  } catch (error) {
    logger.error(
      { error, logChannelId: logChannel.id, guildId: message.guildId },
      "Failed to forward honeypot message to log channel",
    );
  }
}

async function postLogEmbed(
  message: Message<true>,
  actionTaken: Action,
  guildLocaleRaw: string | null,
  logChannel: SendableChannels,
): Promise<void> {
  const t = translator(pickLocale(guildLocaleRaw), "honeypot");

  const color =
    actionTaken === "ban" ? 0xff_3b_3b : actionTaken === "softban" ? 0xff_a8_3b : 0x88_88_88;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(t("embed.title"))
    .addFields(
      {
        name: t("embed.fields.user"),
        value: `<@${message.author.id}> \`${message.author.id}\``,
        inline: true,
      },
      {
        name: t("embed.fields.action"),
        value: t(`actions.${actionTaken}`),
        inline: true,
      },
      {
        name: t("embed.fields.channel"),
        value: `<#${message.channelId}>`,
        inline: true,
      },
    )
    .setTimestamp(message.createdAt);

  await logChannel.send({ embeds: [embed] }).catch((error: unknown) => {
    logger.error(
      { error, logChannelId: logChannel.id, guildId: message.guildId },
      "Failed to post honeypot log embed",
    );
  });
}
