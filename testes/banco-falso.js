import { DatabaseSync } from 'node:sqlite';

/** Imita o banco D1 da Cloudflare, para testar no computador. */
export function bancoFalso() {
  const db = new DatabaseSync(':memory:');
  const pedido = (sql, valores = []) => ({
    bind: (...v) => pedido(sql, v),
    run: async () => db.prepare(sql).run(...valores),
    first: async () => db.prepare(sql).get(...valores) ?? null
  });
  return { prepare: sql => pedido(sql) };
}
