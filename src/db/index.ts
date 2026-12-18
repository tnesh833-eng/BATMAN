import {
  getTableColumns,
  getTableName,
  is,
  SQL,
  type AnyColumn,
  type Table,
} from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _mockDbTables: Map<string, Record<string, unknown>[]> | undefined;
  var _mockDbCounters: Map<string, number> | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    let connectionString = process.env['DATABASE_URL'];
    let sslConfig: { rejectUnauthorized: boolean } | undefined;
    if (connectionString && (connectionString.includes('supabase.co') || connectionString.includes('neon.tech') || connectionString.includes('sslmode=require'))) {
      sslConfig = { rejectUnauthorized: false };
      // pg treats sslmode=require in the connection string as verify-full (strict cert validation),
      // overriding the explicit ssl config below. Remove it so our ssl settings are respected.
      try {
        const parsedUrl = new URL(connectionString);
        if (parsedUrl.searchParams.has('sslmode')) {
          parsedUrl.searchParams.delete('sslmode');
          connectionString = parsedUrl.toString();
        }
      } catch {
        // keep original connection string if it cannot be parsed as a URL
      }
    }

    global._postgresPool = new Pool(
      connectionString
        ? {
            connectionString,
            ssl: sslConfig,
            max: 5,
            connectionTimeoutMillis: 15000,
          }
        : {
            host: process.env['SQL_HOST'],
            user: process.env['SQL_USER'],
            password: process.env['SQL_PASSWORD'],
            database: process.env['SQL_DB_NAME'],
            max: 5,
            connectionTimeoutMillis: 15000,
          },
    );

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

// ==========================================
// IN-MEMORY DRIZZLE MOCK (when SQL_HOST is unset)
// ==========================================
type AnyRow = Record<string, unknown>;

function getMockStore(): {
  tables: Map<string, AnyRow[]>;
  counters: Map<string, number>;
} {
  if (!global._mockDbTables) global._mockDbTables = new Map();
  if (!global._mockDbCounters) global._mockDbCounters = new Map();
  return { tables: global._mockDbTables, counters: global._mockDbCounters };
}

function getTableRows(table: Table): AnyRow[] {
  const name = getTableName(table);
  const { tables } = getMockStore();
  let rows = tables.get(name);
  if (!rows) {
    rows = [];
    tables.set(name, rows);
  }
  return rows;
}

function nextId(table: Table): number {
  const name = getTableName(table);
  const { counters } = getMockStore();
  const next = (counters.get(name) ?? 0) + 1;
  counters.set(name, next);
  return next;
}

function getColumnKeyMap(table: Table): Map<string, string> {
  const cols = getTableColumns(table);
  const map = new Map<string, string>();
  for (const [propKey, col] of Object.entries(cols)) {
    map.set(col.name, propKey);
  }
  return map;
}

function applyDefaults(table: Table, input: AnyRow): AnyRow {
  const cols = getTableColumns(table);
  const row: AnyRow = { ...input };
  const now = new Date();
  for (const [propKey, col] of Object.entries(cols)) {
    if (row[propKey] !== undefined) continue;
    if (col.columnType === 'PgSerial') {
      row[propKey] = nextId(table);
    } else if (col.columnType === 'PgTimestamp') {
      if (col.hasDefault) row[propKey] = now;
      else row[propKey] = null;
    } else if (col.hasDefault && col.default !== undefined && !is(col.default, SQL)) {
      row[propKey] = Array.isArray(col.default)
        ? [...col.default]
        : typeof col.default === 'object' && col.default !== null
          ? { ...(col.default as object) }
          : col.default;
    } else if (propKey === 'createdAt' || propKey === 'updatedAt') {
      row[propKey] = now;
    } else {
      row[propKey] = null;
    }
  }
  return row;
}

type FlatToken =
  | { type: 'str'; text: string }
  | { type: 'col'; tableName: string; propKey: string; dbName: string }
  | { type: 'val'; value: unknown };

function flattenSql(sqlObj: SQL, tokens: FlatToken[] = []): FlatToken[] {
  for (const chunk of sqlObj.queryChunks) {
    if (is(chunk, SQL)) {
      flattenSql(chunk, tokens);
    } else if (
      chunk &&
      typeof chunk === 'object' &&
      'value' in chunk &&
      Array.isArray((chunk as { value: unknown }).value) &&
      chunk.constructor?.name === 'StringChunk'
    ) {
      tokens.push({ type: 'str', text: ((chunk as { value: string[] }).value).join('') });
    } else if (
      chunk &&
      typeof chunk === 'object' &&
      'brand' in chunk &&
      'value' in chunk &&
      chunk.constructor?.name === 'Param'
    ) {
      tokens.push({ type: 'val', value: (chunk as { value: unknown }).value });
    } else if (
      chunk &&
      typeof chunk === 'object' &&
      'name' in chunk &&
      'table' in chunk
    ) {
      const col = chunk as AnyColumn;
      const tbl = col.table as Table;
      const keyMap = getColumnKeyMap(tbl);
      tokens.push({
        type: 'col',
        tableName: getTableName(tbl),
        propKey: keyMap.get(col.name) ?? col.name,
        dbName: col.name,
      });
    } else if (Array.isArray(chunk)) {
      const unwrapped = chunk.map((item) =>
        item && typeof item === 'object' && 'value' in item && item.constructor?.name === 'Param'
          ? (item as { value: unknown }).value
          : item,
      );
      tokens.push({ type: 'val', value: unwrapped });
    } else {
      tokens.push({ type: 'val', value: chunk });
    }
  }
  return tokens;
}

function getRowColValue(
  rowByTable: Map<string, AnyRow>,
  col: { tableName: string; propKey: string },
): unknown {
  const row = rowByTable.get(col.tableName);
  return row ? row[col.propKey] : undefined;
}

function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return String(a).localeCompare(String(b));
}

function matchLike(val: unknown, pattern: unknown, caseInsensitive: boolean): boolean {
  if (val === null || val === undefined) return false;
  const str = String(val);
  const pat = String(pattern ?? '');
  const escaped = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  const regex = new RegExp(`^${escaped}$`, caseInsensitive ? 'is' : 's');
  return regex.test(str);
}

function evalPredicate(sqlObj: SQL | undefined, rowByTable: Map<string, AnyRow>): boolean {
  if (!sqlObj) return true;
  const chunks = sqlObj.queryChunks;

  // Check for grouped ( ... and ... ) or ( ... or ... )
  const trimmedStr = chunks
    .map((c) => (c && typeof c === 'object' && c.constructor?.name === 'StringChunk' ? (c as { value: string[] }).value.join('') : ''))
    .join('');

  if (
    chunks.some((c) => is(c, SQL)) &&
    (trimmedStr.includes(' and ') || trimmedStr.includes(' or '))
  ) {
    const isOr = trimmedStr.includes(' or ') && !trimmedStr.includes(' and ');
    const subSqls = chunks.filter((c): c is SQL => is(c, SQL));
    if (isOr) {
      return subSqls.some((sub) => evalPredicate(sub, rowByTable));
    }
    return subSqls.every((sub) => evalPredicate(sub, rowByTable));
  }

  // Unwrap single nested SQL like ((...))
  if (chunks.length === 3 && is(chunks[1], SQL)) {
    return evalPredicate(chunks[1], rowByTable);
  }

  const tokens = flattenSql(sqlObj);
  const colIdx = tokens.findIndex((t) => t.type === 'col');
  if (colIdx === -1) return true;

  const leftCol = tokens[colIdx] as Extract<FlatToken, { type: 'col' }>;
  const leftVal = getRowColValue(rowByTable, leftCol);
  const rawOpsText = tokens
    .filter((t): t is Extract<FlatToken, { type: 'str' }> => t.type === 'str')
    .map((t) => t.text)
    .join(' ');
  const opsText = rawOpsText.toLowerCase();

  const rightTokens = tokens.slice(colIdx + 1);
  const rightCols = rightTokens.filter((t): t is Extract<FlatToken, { type: 'col' }> => t.type === 'col');
  const rightVals = rightTokens.filter((t): t is Extract<FlatToken, { type: 'val' }> => t.type === 'val');

  if (opsText.includes('is null')) return leftVal === null || leftVal === undefined;
  if (opsText.includes('is not null')) return leftVal !== null && leftVal !== undefined;

  if (opsText.includes('not in')) {
    const list = rightVals.flatMap((v) => (Array.isArray(v.value) ? v.value : [v.value]));
    return !list.includes(leftVal);
  }
  if (opsText.includes(' in ')) {
    const list = rightVals.flatMap((v) => (Array.isArray(v.value) ? v.value : [v.value]));
    return list.includes(leftVal);
  }
  if (opsText.includes('ilike')) {
    return matchLike(leftVal, rightVals[0]?.value, true);
  }
  if (opsText.includes('like')) {
    return matchLike(leftVal, rightVals[0]?.value, false);
  }

  let rightVal: unknown;
  if (rightCols.length > 0 && rightVals.length === 0) {
    rightVal = getRowColValue(rowByTable, rightCols[0]);
  } else {
    // Handle raw SQL literals like `<> 'Cancelled'`
    const rawMatch = rawOpsText.match(/<>\s*'([^']*)'|!=\s*'([^']*)'|=\s*'([^']*)'/);
    if (rightVals.length > 0) {
      rightVal = rightVals[0].value;
    } else if (rawMatch) {
      rightVal = rawMatch[1] ?? rawMatch[2] ?? rawMatch[3];
    }
  }

  if (opsText.includes('<>') || opsText.includes('!=')) {
    return leftVal !== rightVal;
  }
  if (opsText.includes('>=')) return compareValues(leftVal, rightVal) >= 0;
  if (opsText.includes('<=')) return compareValues(leftVal, rightVal) <= 0;
  if (opsText.includes('>')) return compareValues(leftVal, rightVal) > 0;
  if (opsText.includes('<')) return compareValues(leftVal, rightVal) < 0;
  if (opsText.includes('=')) return leftVal === rightVal;

  return true;
}

function getColumnFromTarget(target: unknown): { propKey: string } | null {
  if (!target || typeof target !== 'object') return null;
  if ('name' in target && 'table' in target) {
    const col = target as AnyColumn;
    const map = getColumnKeyMap(col.table as Table);
    return { propKey: map.get(col.name) ?? col.name };
  }
  return null;
}

function evalSetValue(val: unknown, currentRow: AnyRow): unknown {
  if (is(val, SQL)) {
    const tokens = flattenSql(val);
    const colTok = tokens.find((t): t is Extract<FlatToken, { type: 'col' }> => t.type === 'col');
    const ops = tokens
      .filter((t): t is Extract<FlatToken, { type: 'str' }> => t.type === 'str')
      .map((t) => t.text)
      .join('');
    if (colTok) {
      const cur = Number(currentRow[colTok.propKey] ?? 0);
      const addMatch = ops.match(/\+\s*(\d+)/);
      if (addMatch) return cur + Number(addMatch[1]);
      const subMatch = ops.match(/-\s*(\d+)/);
      if (subMatch) return cur - Number(subMatch[1]);
      return cur;
    }
  }
  return val;
}

function createMockDb(): NodePgDatabase<typeof schema> {
  console.warn('[AI Studio] SQL_HOST not set — using in-memory database mock');

  const mock = {
    select(projection?: Record<string, unknown>) {
      let baseTable: Table | null = null;
      const joins: Array<{ table: Table; on?: SQL }> = [];
      let whereClause: SQL | undefined;
      let orderSpecs: unknown[] = [];
      let limitCount: number | undefined;
      let offsetCount = 0;

      const executeSelect = async () => {
        if (!baseTable) return [];
        const baseName = getTableName(baseTable);
        let combined: Array<Map<string, AnyRow>> = getTableRows(baseTable).map((r) => {
          const m = new Map<string, AnyRow>();
          m.set(baseName, r);
          return m;
        });

        for (const j of joins) {
          const jName = getTableName(j.table);
          const jRows = getTableRows(j.table);
          const nextCombined: Array<Map<string, AnyRow>> = [];
          for (const entry of combined) {
            let matched = false;
            for (const jr of jRows) {
              const candidate = new Map(entry);
              candidate.set(jName, jr);
              if (evalPredicate(j.on, candidate)) {
                nextCombined.push(candidate);
                matched = true;
              }
            }
            if (!matched) {
              nextCombined.push(new Map(entry));
            }
          }
          combined = nextCombined;
        }

        if (whereClause) {
          combined = combined.filter((entry) => evalPredicate(whereClause, entry));
        }

        if (orderSpecs.length > 0) {
          combined.sort((a, b) => {
            for (const spec of orderSpecs) {
              let isDesc = false;
              let colInfo: { tableName: string; propKey: string } | null = null;
              if (is(spec, SQL)) {
                const tokens = flattenSql(spec);
                const colTok = tokens.find((t): t is Extract<FlatToken, { type: 'col' }> => t.type === 'col');
                const str = tokens
                  .filter((t): t is Extract<FlatToken, { type: 'str' }> => t.type === 'str')
                  .map((t) => t.text.toLowerCase())
                  .join(' ');
                isDesc = str.includes('desc');
                if (colTok) colInfo = colTok;
              } else if (spec && typeof spec === 'object' && 'name' in spec && 'table' in spec) {
                const col = spec as AnyColumn;
                const tbl = col.table as Table;
                const map = getColumnKeyMap(tbl);
                colInfo = { tableName: getTableName(tbl), propKey: map.get(col.name) ?? col.name };
              }
              if (colInfo) {
                const cmp = compareValues(
                  getRowColValue(a, colInfo),
                  getRowColValue(b, colInfo),
                );
                if (cmp !== 0) return isDesc ? -cmp : cmp;
              }
            }
            return 0;
          });
        }

        // Special projection like count(*)::int
        if (projection) {
          const projEntries = Object.entries(projection);
          const isCountOnly = projEntries.some(
            ([, v]) => is(v, SQL) && flattenSql(v).some((t) => t.type === 'str' && t.text.toLowerCase().includes('count(')),
          );
          if (isCountOnly) {
            return [{ count: combined.length }];
          }
        }

        const sliced = combined.slice(
          offsetCount,
          limitCount !== undefined ? offsetCount + limitCount : undefined,
        );

        return sliced.map((entry) => {
          if (!projection) {
            return { ...(entry.get(baseName) ?? {}) };
          }
          const out: AnyRow = {};
          for (const [alias, colRef] of Object.entries(projection)) {
            if (colRef && typeof colRef === 'object' && 'name' in colRef && 'table' in colRef) {
              const col = colRef as AnyColumn;
              const tbl = col.table as Table;
              const tName = getTableName(tbl);
              const prop = getColumnKeyMap(tbl).get(col.name) ?? col.name;
              const row = entry.get(tName);
              out[alias] = row ? (row[prop] ?? null) : null;
            }
          }
          return out;
        });
      };

      const builder: Record<string, unknown> = {
        from(table: Table) {
          baseTable = table;
          return builder;
        },
        leftJoin(table: Table, on: SQL) {
          joins.push({ table, on });
          return builder;
        },
        where(cond?: SQL) {
          whereClause = cond;
          return builder;
        },
        orderBy(...specs: unknown[]) {
          orderSpecs = specs;
          return builder;
        },
        limit(n: number) {
          limitCount = n;
          return builder;
        },
        offset(n: number) {
          offsetCount = n;
          return builder;
        },
        then(onFulfilled?: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
          return executeSelect().then(onFulfilled, onRejected);
        },
        catch(onRejected?: (err: unknown) => unknown) {
          return executeSelect().catch(onRejected);
        },
        finally(onFinally?: () => void) {
          return executeSelect().finally(onFinally);
        },
      };
      return builder;
    },

    insert(table: Table) {
      let valuesList: AnyRow[] = [];
      let conflictMode: 'none' | 'nothing' | 'update' = 'none';
      let conflictProp: string | null = null;
      let conflictSet: AnyRow | null = null;

      const executeInsert = async () => {
        const rows = getTableRows(table);
        const inserted: AnyRow[] = [];

        for (const item of valuesList) {
          const targetCol = conflictProp;
          let existing: AnyRow | undefined;
          if (conflictMode !== 'none' && targetCol && item[targetCol] !== undefined) {
            existing = rows.find((r) => r[targetCol] === item[targetCol]);
          }
          if (existing) {
            if (conflictMode === 'update' && conflictSet) {
              for (const [k, v] of Object.entries(conflictSet)) {
                existing[k] = evalSetValue(v, existing);
              }
              inserted.push({ ...existing });
            }
            continue;
          }
          const newRow = applyDefaults(table, item);
          rows.push(newRow);
          inserted.push({ ...newRow });
        }

        return inserted;
      };

      const builder: Record<string, unknown> = {
        values(input: AnyRow | AnyRow[]) {
          valuesList = Array.isArray(input) ? input : [input];
          return builder;
        },
        onConflictDoNothing(opts?: { target?: unknown }) {
          conflictMode = 'nothing';
          conflictProp = getColumnFromTarget(opts?.target)?.propKey ?? null;
          return builder;
        },
        onConflictDoUpdate(opts: { target?: unknown; set: AnyRow }) {
          conflictMode = 'update';
          conflictProp = getColumnFromTarget(opts?.target)?.propKey ?? null;
          conflictSet = opts.set;
          return builder;
        },
        returning() {
          return executeInsert();
        },
        then(onFulfilled?: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
          return executeInsert().then(onFulfilled, onRejected);
        },
        catch(onRejected?: (err: unknown) => unknown) {
          return executeInsert().catch(onRejected);
        },
      };
      return builder;
    },

    update(table: Table) {
      let patch: AnyRow = {};
      let whereClause: SQL | undefined;

      const executeUpdate = async () => {
        const tName = getTableName(table);
        const rows = getTableRows(table);
        const updated: AnyRow[] = [];
        for (const row of rows) {
          const m = new Map<string, AnyRow>([[tName, row]]);
          if (evalPredicate(whereClause, m)) {
            for (const [k, v] of Object.entries(patch)) {
              row[k] = evalSetValue(v, row);
            }
            updated.push({ ...row });
          }
        }
        return updated;
      };

      const builder: Record<string, unknown> = {
        set(nextSet: AnyRow) {
          patch = nextSet;
          return builder;
        },
        where(cond?: SQL) {
          whereClause = cond;
          return builder;
        },
        returning() {
          return executeUpdate();
        },
        then(onFulfilled?: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
          return executeUpdate().then(onFulfilled, onRejected);
        },
        catch(onRejected?: (err: unknown) => unknown) {
          return executeUpdate().catch(onRejected);
        },
      };
      return builder;
    },

    delete(table: Table) {
      let whereClause: SQL | undefined;

      const executeDelete = async () => {
        const tName = getTableName(table);
        const rows = getTableRows(table);
        const deleted: AnyRow[] = [];
        for (let i = rows.length - 1; i >= 0; i--) {
          const m = new Map<string, AnyRow>([[tName, rows[i]]]);
          if (evalPredicate(whereClause, m)) {
            deleted.push({ ...rows[i] });
            rows.splice(i, 1);
          }
        }
        return deleted.reverse();
      };

      const builder: Record<string, unknown> = {
        where(cond?: SQL) {
          whereClause = cond;
          return builder;
        },
        returning() {
          return executeDelete();
        },
        then(onFulfilled?: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
          return executeDelete().then(onFulfilled, onRejected);
        },
        catch(onRejected?: (err: unknown) => unknown) {
          return executeDelete().catch(onRejected);
        },
      };
      return builder;
    },
  };

  return mock as unknown as NodePgDatabase<typeof schema>;
}

export const db: NodePgDatabase<typeof schema> = process.env['SQL_HOST'] || process.env['DATABASE_URL']
  ? drizzle(createPool(), { schema })
  : createMockDb();
