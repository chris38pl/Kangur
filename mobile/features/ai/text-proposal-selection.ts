/**
 * What a text import with groups (dishes, wishes) adds after the review.
 * Pure, so node --test runs it without React Native.
 */

export type ReviewRow = {
  proposalRowId: string;
  op: "create" | "merge" | "update" | "ignore";
  name: string;
  groupId?: string | null;
};

export type ReviewGroup<Row extends ReviewRow = ReviewRow> = {
  groupId: string;
  kind: "dish" | "wish";
  title: string;
  alternative: Row;
};

export type ReviewChoices = {
  /** Rows the user unticked. */
  off: ReadonlySet<string>;
  /** Groups shown as their one alternative row ("Rosół"). */
  swapped: ReadonlySet<string>;
  /** Groups thrown away. */
  rejected: ReadonlySet<string>;
};

export const NO_CHOICES: ReviewChoices = {
  off: new Set(),
  swapped: new Set(),
  rejected: new Set(),
};

function nameKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/g, "l")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Rows outside every group: the products the user typed. */
export function looseRows<Row extends ReviewRow>(
  operations: readonly Row[],
  groups: readonly ReviewGroup<Row>[],
): Row[] {
  const ids = new Set(groups.map((group) => group.groupId));
  return operations.filter(
    (op) => op.op !== "ignore" && !(op.groupId && ids.has(op.groupId)),
  );
}

export function groupRows<Row extends ReviewRow>(
  operations: readonly Row[],
  groupId: string,
): Row[] {
  return operations.filter(
    (op) => op.groupId === groupId && op.op !== "ignore",
  );
}

/**
 * Every row of the proposal with the op to send: kept rows as proposed,
 * unticked or replaced rows as "ignore", and the alternative row of each
 * replaced group as a create. A second create of the same product is
 * ignored, so a list never gets "Jajka" twice.
 */
export function reviewedOperations<Row extends ReviewRow>(
  proposal: { operations: readonly Row[]; groups?: readonly ReviewGroup<Row>[] },
  choices: ReviewChoices,
): Row[] {
  const groups = proposal.groups ?? [];
  const byId = new Map(groups.map((group) => [group.groupId, group]));
  const created = new Set<string>();
  const out: Row[] = [];

  const keep = (row: Row): Row => {
    if (row.op !== "create") return row;
    const key = nameKey(row.name);
    if (key && created.has(key)) return { ...row, op: "ignore" };
    if (key) created.add(key);
    return row;
  };

  for (const row of proposal.operations) {
    if (row.op === "ignore") {
      out.push(row);
      continue;
    }
    const group = row.groupId ? byId.get(row.groupId) : undefined;
    const dropped =
      choices.off.has(row.proposalRowId) ||
      (group !== undefined &&
        (choices.swapped.has(group.groupId) ||
          choices.rejected.has(group.groupId)));
    out.push(dropped ? { ...row, op: "ignore" } : keep(row));
  }

  for (const group of groups) {
    if (
      choices.swapped.has(group.groupId) &&
      !choices.rejected.has(group.groupId)
    ) {
      out.push(keep({ ...group.alternative, op: "create" }));
    }
  }

  return out;
}

/** How many items the review adds or changes: the number on the button. */
export function countKept(rows: readonly ReviewRow[]): number {
  return rows.filter((row) => row.op !== "ignore").length;
}
