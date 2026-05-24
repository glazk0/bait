import { defineModal } from "#core/component";
import { database } from "#database/client";
import { type Action, guilds } from "#database/schema/guild";
import { invalidateGuildLocale } from "#i18n/resolve";
import { invalidateGuildConfig } from "#database/guild-cache";
import {
  ChannelType,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  RadioGroupOptionBuilder,
} from "discord.js";
import type { TFunction } from "i18next";

const TEXT_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement] as const;

function isAction(value: string): value is Action {
  return value === "none" || value === "softban" || value === "ban";
}

export function buildModal(t: TFunction): ModalBuilder {
  return new ModalBuilder()
    .setCustomId("setup")
    .setTitle(t("setup.modal_title"))
    .addLabelComponents(
      new LabelBuilder()
        .setLabel(t("setup.fields.channel.label"))
        .setDescription(t("setup.fields.channel.description"))
        .setChannelSelectMenuComponent((select) =>
          select
            .setCustomId("channel")
            .setRequired(true)
            .setMinValues(1)
            .setMaxValues(1)
            .addChannelTypes(...TEXT_CHANNEL_TYPES),
        ),
      new LabelBuilder()
        .setLabel(t("setup.fields.log_channel.label"))
        .setDescription(t("setup.fields.log_channel.description"))
        .setChannelSelectMenuComponent((select) =>
          select
            .setCustomId("log_channel")
            .setRequired(false)
            .setMinValues(0)
            .setMaxValues(1)
            .addChannelTypes(...TEXT_CHANNEL_TYPES),
        ),
      new LabelBuilder()
        .setLabel(t("setup.fields.action.label"))
        .setDescription(t("setup.fields.action.description"))
        .setRadioGroupComponent((radio) =>
          radio
            .setCustomId("action")
            .setRequired(true)
            .addOptions(
              new RadioGroupOptionBuilder().setValue("none").setLabel(t("setup.actions.none")),
              new RadioGroupOptionBuilder()
                .setValue("softban")
                .setLabel(t("setup.actions.softban")),
              new RadioGroupOptionBuilder().setValue("ban").setLabel(t("setup.actions.ban")),
            ),
        ),
    );
}

export default defineModal({
  customId: "setup",

  async execute(interaction, { t }) {
    if (!interaction.inCachedGuild()) return;

    const channel = interaction.fields
      .getSelectedChannels("channel", true, TEXT_CHANNEL_TYPES)
      .first();

    if (!channel) {
      await interaction.reply({
        content: t("setup.errors.channel_required"),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const logChannel = interaction.fields
      .getSelectedChannels("log_channel", false, TEXT_CHANNEL_TYPES)
      ?.first();

    const actionInput = interaction.fields.getRadioGroup("action", true);

    if (!isAction(actionInput)) {
      await interaction.reply({
        content: t("setup.errors.invalid_action"),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const logChannelId = logChannel?.id ?? null;

    await database
      .insert(guilds)
      .values({
        id: interaction.guildId,
        honeypotChannelId: channel.id,
        action: actionInput,
        logChannelId,
      })
      .onConflictDoUpdate({
        target: guilds.id,
        set: {
          honeypotChannelId: channel.id,
          action: actionInput,
          logChannelId,
        },
      });

    await Promise.all([
      invalidateGuildConfig(interaction.guildId),
      invalidateGuildLocale(interaction.guildId),
    ]);

    await interaction.reply({
      content: t("setup.success", {
        channel: `<#${channel.id}>`,
        action: actionInput,
        logChannel: logChannel ? `<#${logChannel.id}>` : t("setup.log_channel_disabled"),
      }),
      flags: MessageFlags.Ephemeral,
    });
  },
});
