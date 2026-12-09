import 'server-only';
import { query } from './server';

/** Records who did what in the admin area. Shown on the System page. */
export const logAdmin = (actor: string, action: string, detail: unknown = {}) =>
  query('insert into pricing_audit (actor, table_name, change) values ($1,$2,$3)', [actor, action, JSON.stringify(detail)]);
