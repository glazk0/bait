import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";
import type { TFunction } from "i18next";
import type { FALLBACK_NS, Locale } from "#i18n/index";

export type AnySlashCommandBuilder =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder;

export interface CommandContext {
  t: TFunction<["commands", typeof FALLBACK_NS]>;
  locale: Locale;
}

export interface Command {
  data: AnySlashCommandBuilder;
  execute(interaction: ChatInputCommandInteraction, ctx: CommandContext): Promise<void> | void;
  autocomplete?(interaction: AutocompleteInteraction, ctx: CommandContext): Promise<void> | void;
}

export function defineCommand(command: Command): Command {
  return command;
}
