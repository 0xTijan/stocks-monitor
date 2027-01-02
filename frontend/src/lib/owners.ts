// What the list of owners of a company says
import type { CompanyOwners, OwnerKind } from "./api";
import { formatDigits, withPercent } from "./format";
import type { Text } from "./language";

export const KINDS: Record<OwnerKind, { one: Text; many: Text }> = {
  state: { one: "State or owned by it", many: "State and what it owns" },
  pension: { one: "Pension fund", many: "Pension funds" },
  fund: { one: "Investment fund", many: "Investment funds" },
  company: { one: "Company", many: "Companies" },
  person: { one: "Person", many: "People" },
  account: { one: "Bank account for clients", many: "Bank accounts for clients" },
  own: { one: "Own shares", many: "Own shares" },
  group: { one: "Groups", many: "Other groups of owners" },
};

/** What the report says nothing about. Rounding can leave a few hundredths. */
export const restOf = ({ owners }: CompanyOwners) => {
  const rest = 100 - owners.reduce((sum, o) => sum + o.share, 0);
  return rest >= 0.1 ? rest : 0;
};

/** The named owners together by kind, the largest first */
export function ownerKinds({ owners }: CompanyOwners) {
  const sums = new Map<OwnerKind, number>();
  for (const { kind, share } of owners) sums.set(kind, (sums.get(kind) ?? 0) + share);
  return [...sums].map(([kind, share]) => ({ kind, share })).sort((a, b) => b.share - a.share);
}

/** A text and its values. Own shares have no vote, and behind a bank account or in a group there are many owners */
export function whoDecides(data: CompanyOwners): [Text, Record<string, string>?] {
  const voting = 100 - data.owners.filter((o) => o.kind === "own").reduce((sum, o) => sum + o.share, 0);
  const votes = (share: number) => (share / voting) * 100;
  const write = (share: number) => withPercent(formatDigits(votes(share), 1));
  const single = data.owners.filter((o) => !["own", "group", "account"].includes(o.kind)).sort((a, b) => b.share - a.share)[0];
  const state = data.owners.filter((o) => o.kind === "state").reduce((sum, o) => sum + o.share, 0);
  if (single && votes(single.share) > 50) return ["{name} has {part} of the votes, so it can decide most things alone.", { name: single.name, part: write(single.share) }];
  if (votes(state) > 50) return ["No owner has more than half of the votes, but the state and what it owns have {part} together.", { part: write(state) }];
  if (single && votes(single.share) > 25) return ["No owner has more than half of the votes. {name} has {part}, which is enough to stop large changes.", { name: single.name, part: write(single.share) }];
  if (single) return ["No owner has more than a quarter of the votes. The largest known one is {name} with {part}.", { name: single.name, part: write(single.share) }];
  return ["The report names no single large owner."];
}
