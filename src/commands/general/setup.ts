import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from "discord.js";
import { buildModal } from "#components/modals/setup";
import { defineCommand } from "#core/command";
import { i18next } from "#i18n/index";
import { localizations } from "#i18n/translator";

export default defineCommand({
  data: new SlashCommandBuilder()
    .setName("setup")
    .setDescription(i18next.t("setup.description"))
    .setDescriptionLocalizations(localizations("setup.description"))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .setContexts(InteractionContextType.Guild),

  async execute(interaction, { t }) {
    if (!interaction.inCachedGuild()) return;
    await interaction.showModal(buildModal(t));
  },
});
