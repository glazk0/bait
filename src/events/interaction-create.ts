import { getCommand } from "#commands/index";
import { getButton, getModal, getSelectMenu } from "#components/index";
import { logger } from "#config/logger";
import { type ComponentContext, parseCustomId } from "#core/component";
import { defineEvent } from "#core/event";
import { resolveLocale } from "#i18n/resolve";
import { translator } from "#i18n/translator";
import {
  type AnySelectMenuInteraction,
  type AutocompleteInteraction,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  Events,
  MessageFlags,
  type ModalSubmitInteraction,
  type RepliableInteraction,
} from "discord.js";

type ComponentInteraction = ButtonInteraction | ModalSubmitInteraction | AnySelectMenuInteraction;

interface ComponentLookupResult<I extends ComponentInteraction> {
  execute(interaction: I, ctx: ComponentContext): Promise<void> | void;
}

type ComponentLookup<I extends ComponentInteraction> = (
  customId: string,
) => ComponentLookupResult<I> | undefined;

export default defineEvent({
  name: Events.InteractionCreate,
  async execute(interaction) {
    if (interaction.isChatInputCommand()) {
      await handleCommand(interaction);
      return;
    }

    if (interaction.isAutocomplete()) {
      await handleAutocomplete(interaction);
      return;
    }

    if (interaction.isButton()) {
      await handleComponent(interaction, getButton, "button");
      return;
    }

    if (interaction.isModalSubmit()) {
      await handleComponent(interaction, getModal, "modal");
      return;
    }

    if (interaction.isAnySelectMenu()) {
      await handleComponent(interaction, getSelectMenu, "select-menu");
      return;
    }
  },
});

async function handleCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  const command = getCommand(interaction.commandName);
  if (!command) return;

  const locale = await resolveLocale(interaction);
  const t = translator(locale);

  try {
    await command.execute(interaction, { t, locale });
  } catch (error) {
    logger.error({ error, commandName: interaction.commandName }, "Command execution failed");
    await replyError(interaction, t("errors.command_failed"));
  }
}

async function handleAutocomplete(interaction: AutocompleteInteraction): Promise<void> {
  const command = getCommand(interaction.commandName);
  if (!command?.autocomplete) return;

  const locale = await resolveLocale(interaction);
  const t = translator(locale);

  try {
    await command.autocomplete(interaction, { t, locale });
  } catch (error) {
    logger.error({ error, commandName: interaction.commandName }, "Autocomplete execution failed");
  }
}

async function handleComponent<I extends ComponentInteraction>(
  interaction: I,
  lookup: ComponentLookup<I>,
  kind: string,
): Promise<void> {
  const { prefix, args } = parseCustomId(interaction.customId);
  const handler = lookup(prefix);

  if (!handler) {
    logger.warn({ kind, customId: interaction.customId }, "Unhandled component interaction");
    return;
  }

  const locale = await resolveLocale(interaction);
  const t = translator(locale);

  try {
    await handler.execute(interaction, { t, locale, args });
  } catch (error) {
    logger.error({ error, kind, customId: interaction.customId }, "Component execution failed");
    await replyError(interaction, t("errors.command_failed"));
  }
}

async function replyError(interaction: RepliableInteraction, content: string): Promise<void> {
  const payload = { content, flags: MessageFlags.Ephemeral } as const;
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
  } catch (error) {
    logger.error({ error }, "Failed to send error reply");
  }
}
