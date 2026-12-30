export type SqliteMigration = {
  version: number;
  statements: readonly string[];
};

export function applySqliteMigrations(
  sql: SqlStorage,
  migrations: readonly SqliteMigration[],
): void {
  sql.exec("PRAGMA foreign_keys = ON");
  sql.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )`,
  );

  const current =
    sql
      .exec<{ version: number }>(
        "SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations",
      )
      .toArray()[0]?.version ?? 0;

  const ordered = migrations.toSorted((left, right) => left.version - right.version);
  for (const migration of ordered) {
    if (migration.version <= current) {
      continue;
    }

    for (const statement of migration.statements) {
      sql.exec(statement);
    }
    sql.exec(
      "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)",
      migration.version,
      Date.now(),
    );
  }
}
