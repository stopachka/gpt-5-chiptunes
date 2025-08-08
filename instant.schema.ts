import { i } from "@instantdb/react";

const _schema = i.schema({
  entities: {
    $users: i.entity({
      email: i.string().unique().indexed().optional(),
    }),
    songs: i.entity({
      title: i.string(),
      bpm: i.number(),
      pattern: i.string(), // JSON string for compactness
      createdAt: i.number().indexed(),
    }),
  },
  links: {
    songAuthors: {
      forward: { on: "songs", has: "one", label: "author", required: true },
      reverse: { on: "$users", has: "many", label: "songs" },
    },
  },
});

type _AppSchema = typeof _schema;
interface AppSchema extends _AppSchema {}
const schema: AppSchema = _schema;

export type { AppSchema };
export default schema;

