import m0000 from "./0000_mushy_doctor_octopus.sql?raw";
import journal from "./meta/_journal.json";

export type BundledMigration = {
  tag: string;
  when: number;
  statements: string[];
};

const SQL_BY_TAG: Record<string, string> = {
  "0000_mushy_doctor_octopus": m0000,
};

function splitStatements(rawSql: string): string[] {
  return rawSql
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export const BUNDLED_MIGRATIONS: BundledMigration[] = journal.entries.map((entry) => {
  const sql = SQL_BY_TAG[entry.tag];
  if (!sql) {
    throw new Error(`Missing bundled SQL migration for tag: ${entry.tag}`);
  }
  return {
    tag: entry.tag,
    when: entry.when,
    statements: splitStatements(sql),
  };
});
