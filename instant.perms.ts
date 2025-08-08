import type { InstantRules } from "@instantdb/react";

const rules = {
  songs: {
    allow: {
      view: "true",
      create: "isOwner",
      update: "isOwner",
      delete: "isOwner",
    },
    bind: ["isOwner", "auth.id in data.ref('author.id')"],
  },
} satisfies InstantRules;

export default rules;

