import { JoinEdge, TableDef } from '../types/queryOpt';

export interface ParsedSqlResult {
  success: boolean;
  tableIds: string[];
  edges: JoinEdge[];
  errors: string[];
  warnings: string[];
}

/**
 * Parses a SQL SELECT query with FROM + JOIN ... ON clauses (and optional WHERE equi-join predicates)
 * against the known table catalog. Preserves declaration order of tables.
 */
export function parseSqlQuery(
  sql: string,
  catalog: TableDef[],
  existingEdges: JoinEdge[] = []
): ParsedSqlResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const normalized = sql.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return {
      success: false,
      tableIds: [],
      edges: [],
      errors: ['SQL query cannot be empty.'],
      warnings: [],
    };
  }

  // Map lowercase table name -> TableDef
  const byName = new Map<string, TableDef>();
  for (const t of catalog) {
    byName.set(t.name.toLowerCase(), t);
    byName.set(t.id.toLowerCase(), t);
  }

  const aliasToTableId = new Map<string, string>();
  const orderedTableIds: string[] = [];

  const registerTable = (rawName: string, rawAlias?: string): TableDef | null => {
    const cleanName = rawName.replace(/[`";,]/g, '').toLowerCase();
    const table = byName.get(cleanName);
    if (!table) {
      errors.push(`Unknown table "${rawName}" in query. Available tables: ${catalog.map((t) => t.name).join(', ')}.`);
      return null;
    }
    if (!orderedTableIds.includes(table.id)) {
      orderedTableIds.push(table.id);
    }
    aliasToTableId.set(table.name.toLowerCase(), table.id);
    aliasToTableId.set(table.id.toLowerCase(), table.id);
    if (rawAlias) {
      const cleanAlias = rawAlias.replace(/[`";,]/g, '').toLowerCase();
      if (!['on', 'join', 'where', 'inner', 'left', 'right', 'cross', 'group', 'order'].includes(cleanAlias)) {
        aliasToTableId.set(cleanAlias, table.id);
      }
    }
    return table;
  };

  // Extract FROM clause table
  const fromMatch = normalized.match(/\bFROM\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*))?/i);
  if (!fromMatch) {
    errors.push('Query must include a valid FROM <table> clause.');
    return { success: false, tableIds: [], edges: [], errors, warnings };
  }

  registerTable(fromMatch[1], fromMatch[2]);

  // Also check comma-separated tables right after FROM before JOIN/WHERE
  const fromSectionMatch = normalized.match(/\bFROM\s+(.+?)(?=\b(?:INNER|LEFT|RIGHT|FULL|CROSS)?\s*JOIN\b|\bWHERE\b|\bGROUP\b|\bORDER\b|;|$)/i);
  if (fromSectionMatch && fromSectionMatch[1].includes(',')) {
    const parts = fromSectionMatch[1].split(',');
    for (let i = 1; i < parts.length; i++) {
      const m = parts[i].trim().match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*))?/i);
      if (m) registerTable(m[1], m[2]);
    }
  }

  // Extract JOIN clauses
  const joinRegex = /\b(?:(INNER|LEFT|RIGHT|FULL|CROSS)\s+)?JOIN\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+(?:AS\s+)?([a-zA-Z_][a-zA-Z0-9_]*))?(?:\s+ON\s+([^;]+?))?(?=\b(?:INNER|LEFT|RIGHT|FULL|CROSS)?\s*JOIN\b|\bWHERE\b|\bGROUP\b|\bORDER\b|;|$)/gi;

  const parsedEdges: JoinEdge[] = [];
  const seenEdgePairs = new Set<string>();

  const addJoinPredicate = (lhsTableToken: string, lhsCol: string, rhsTableToken: string, rhsCol: string) => {
    const leftId = aliasToTableId.get(lhsTableToken.toLowerCase()) ?? byName.get(lhsTableToken.toLowerCase())?.id;
    const rightId = aliasToTableId.get(rhsTableToken.toLowerCase()) ?? byName.get(rhsTableToken.toLowerCase())?.id;

    if (!leftId || !rightId) {
      warnings.push(`Could not resolve join predicate ${lhsTableToken}.${lhsCol} = ${rhsTableToken}.${rhsCol}.`);
      return;
    }
    if (leftId === rightId) {
      warnings.push(`Self-join predicate on ${leftId} ignored in base relation DP.`);
      return;
    }

    const pairKey = [leftId, rightId].sort().join('::');
    if (seenEdgePairs.has(pairKey)) return;
    seenEdgePairs.add(pairKey);

    // Preserve selectivity from existingEdges if same table pair exists
    const existing = existingEdges.find(
      (e) =>
        (e.leftTableId === leftId && e.rightTableId === rightId) ||
        (e.leftTableId === rightId && e.rightTableId === leftId)
    );

    const tLeft = catalog.find((t) => t.id === leftId)!;
    const tRight = catalog.find((t) => t.id === rightId)!;
    const defaultSel = Number((1 / Math.max(tLeft.rows, tRight.rows)).toFixed(6));

    parsedEdges.push({
      id: existing?.id ?? `edge_${leftId}_${rightId}`,
      leftTableId: leftId,
      rightTableId: rightId,
      leftColumn: lhsCol,
      rightColumn: rhsCol,
      selectivity: existing?.selectivity ?? Math.max(0.000001, Math.min(1, defaultSel)),
    });
  };

  let match: RegExpExecArray | null;
  while ((match = joinRegex.exec(normalized)) !== null) {
    const joinType = (match[1] || 'INNER').toUpperCase();
    const tableName = match[2];
    const alias = match[3];
    const onClause = match[4];

    registerTable(tableName, alias);

    if (joinType === 'CROSS') {
      warnings.push(`CROSS JOIN on ${tableName} produces a Cartesian product unless constrained by a join condition.`);
    }

    if (onClause) {
      const eqRegex = /([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)/g;
      let eqMatch: RegExpExecArray | null;
      while ((eqMatch = eqRegex.exec(onClause)) !== null) {
        addJoinPredicate(eqMatch[1], eqMatch[2], eqMatch[3], eqMatch[4]);
      }
    }
  }

  // Also inspect WHERE clause for equi-join predicates
  const whereMatch = normalized.match(/\bWHERE\s+(.+?)(?=\bGROUP\b|\bORDER\b|;|$)/i);
  if (whereMatch) {
    const eqRegex = /([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)/g;
    let eqMatch: RegExpExecArray | null;
    while ((eqMatch = eqRegex.exec(whereMatch[1])) !== null) {
      addJoinPredicate(eqMatch[1], eqMatch[2], eqMatch[3], eqMatch[4]);
    }
  }

  if (orderedTableIds.length < 2 && errors.length === 0) {
    errors.push('Select at least 2 tables to perform join-order optimization.');
  }

  return {
    success: errors.length === 0,
    tableIds: orderedTableIds,
    edges: parsedEdges,
    errors,
    warnings,
  };
}
