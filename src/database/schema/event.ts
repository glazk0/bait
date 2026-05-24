import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { guilds, action } from "./guild.ts";

export const events = pgTable(
  "events",
  {
    id: uuid().defaultRandom().primaryKey(),

    guildId: text()
      .notNull()
      .references(() => guilds.id, { onDelete: "cascade" }),
    userId: text().notNull(),

    channelId: text().notNull(),
    actionTaken: action().notNull(),

    createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index().on(table.guildId, table.createdAt), index().on(table.userId)],
);

export type Event = typeof events.$inferSelect;

export type NewEvent = typeof events.$inferInsert;
