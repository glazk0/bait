import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { buildModal } from "#components/modals/setup";
import { defineButton } from "#core/component";

export default defineButton({
  customId: "setup",

  async execute(interaction, { t }) {
    if (!interaction.inCachedGuild()) return;

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      await interaction.reply({
        content: t("errors.missing_permission"),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.showModal(buildModal(t));
  },
});
