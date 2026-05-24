import { index, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const action = pgEnum("action", ["none", "softban", "ban"]);

export const guilds = pgTable(
  "guilds",
  {
    id: text().primaryKey(),

    locale: text(),
    honeypotChannelId: text(),
    action: action().default("none").notNull(),
    logChannelId: text(),

    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [index().on(table.createdAt)],
);

export type Guild = typeof guilds.$inferSelect;

export type NewGuild = typeof guilds.$inferInsert;

export type Action = (typeof action.enumValues)[number];
