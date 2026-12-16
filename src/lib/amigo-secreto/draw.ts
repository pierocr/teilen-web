import { randomInt } from "node:crypto";

function shuffle(values: number[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

// Randomized bipartite matching. Augmenting paths allow an earlier choice
// to move without an exponential search or an arbitrary retry limit.
export function draw(size: number, excluded: [number, number][]) {
  const ids = Array.from({ length: size }, (_, i) => i);
  const blocked = ids.map(i => new Set([i]));
  for (const [a, b] of excluded) {
    blocked[a].add(b);
    blocked[b].add(a);
  }
  const options = ids.map(i => shuffle(ids.filter(j => !blocked[i].has(j))));
  const giver = ids.map(() => -1);

  function match(i: number, seen: Set<number>): boolean {
    for (const j of options[i]) {
      if (seen.has(j)) continue;
      seen.add(j);
      if (giver[j] === -1 || match(giver[j], seen)) {
        giver[j] = i;
        return true;
      }
    }
    return false;
  }

  for (const i of shuffle([...ids])) if (!match(i, new Set())) return null;
  const recipients: number[] = [];
  giver.forEach((i, j) => { recipients[i] = j; });
  return recipients;
}
