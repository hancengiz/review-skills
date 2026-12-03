// Stand-in for a Postgres client: sql`...` runs one query and returns rows.
export type Row = Record<string, unknown>;

export async function sql(_text: TemplateStringsArray, ..._values: unknown[]): Promise<Row[]> {
  return [];
}
