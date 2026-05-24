import { logger } from "#config/logger";
import type { Command } from "#core/command";
import type { Client } from "discord.js";
import { Collection } from "discord.js";
import { glob } from "glob";
import { parse } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const COMMANDS_DIR = fileURLToPath(new URL("./**/*.{js,ts}", import.meta.url));

const registry = new Collection<string, Command>();

export async function registerCommands(): Promise<void> {
  const entries = await glob(COMMANDS_DIR, {
    ignore: ["**/index.{js,ts}"],
  });

  const commands = await Promise.all(
    entries.map(async (entry) => {
      const imported = (await import(pathToFileURL(entry).href)) as {
        default?: Command;
      };
      if (!imported.default) {
        throw new Error(`Command file "${parse(entry).base}" has no default export`);
      }
      return imported.default;
    }),
  );

  for (const command of commands) {
    const name = command.data.name;
    if (registry.has(name)) continue;
    registry.set(name, command);
  }

  logger.debug({ commands: registry.size }, "Commands registered");
}

export async function deployCommands(client: Client): Promise<void> {
  const data = registry.map((command) => command.data.toJSON());
  await client.application?.commands.set(data);
  logger.debug({ commands: registry.size }, "Commands deployed");
}

export function getCommand(name: string): Command | undefined {
  return registry.get(name);
}

export function listCommands(): IterableIterator<Command> {
  return registry.values();
}
