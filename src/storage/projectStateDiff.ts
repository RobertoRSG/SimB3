import type { ProjectState } from "../domain/types";

export type ProjectStoreField = keyof Pick<
  ProjectState,
  | "simulations"
  | "assumptionRevisions"
  | "portfolios"
  | "runs"
  | "journalEntries"
  | "tradeTheses"
  | "simulatedAccounts"
  | "simulatedOrders"
  | "pendingOrders"
  | "timelineEvents"
  | "accountCheckpoints"
  | "marketSegments"
  | "marketCandles"
  | "dailyAccountSnapshots"
  | "optionContracts"
  | "optionQuotes"
>;

export interface ProjectStoreMutation {
  deleteIds: string[];
  putRecords: Array<{ id: string }>;
}

export const PROJECT_STORE_FIELDS = [
  "simulations",
  "assumptionRevisions",
  "portfolios",
  "runs",
  "journalEntries",
  "tradeTheses",
  "simulatedAccounts",
  "simulatedOrders",
  "pendingOrders",
  "timelineEvents",
  "accountCheckpoints",
  "marketSegments",
  "marketCandles",
  "dailyAccountSnapshots",
  "optionContracts",
  "optionQuotes",
] as const satisfies readonly ProjectStoreField[];

export function buildProjectStateDiff(
  previous: ProjectState,
  next: ProjectState,
): Record<ProjectStoreField, ProjectStoreMutation> {
  return Object.fromEntries(
    PROJECT_STORE_FIELDS.map((field) => [field, buildStoreMutation(previous[field], next[field])]),
  ) as Record<ProjectStoreField, ProjectStoreMutation>;
}

function buildStoreMutation(
  previousRecords: Array<{ id: string }>,
  nextRecords: Array<{ id: string }>,
): ProjectStoreMutation {
  const previousById = new Map(previousRecords.map((record) => [record.id, record]));
  const nextById = new Map(nextRecords.map((record) => [record.id, record]));

  const deleteIds = [...previousById.keys()]
    .filter((id) => !nextById.has(id))
    .sort(compareIds);
  const putRecords = [...nextById.values()]
    .filter((record) => {
      const previousRecord = previousById.get(record.id);
      return previousRecord === undefined || (
        previousRecord !== record && !areStructurallyEqual(previousRecord, record)
      );
    })
    .sort((left, right) => compareIds(left.id, right.id));

  return { deleteIds, putRecords };
}

function compareIds(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  return left < right ? -1 : 1;
}

function areStructurallyEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) {
    return true;
  }

  if (typeof left !== typeof right || left === null || right === null) {
    return false;
  }

  if (typeof left !== "object" || typeof right !== "object") {
    return false;
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    return Array.isArray(left)
      && Array.isArray(right)
      && left.length === right.length
      && left.every((item, index) => areStructurallyEqual(item, right[index]));
  }

  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord).sort();
  const rightKeys = Object.keys(rightRecord).sort();

  return leftKeys.length === rightKeys.length
    && leftKeys.every(
      (key, index) => key === rightKeys[index]
        && areStructurallyEqual(leftRecord[key], rightRecord[key]),
    );
}
