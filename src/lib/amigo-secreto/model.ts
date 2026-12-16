export type Participant = { name: string; wishes: string };
export type EventData = {
  group: string;
  title: string;
  date: string;
  time: string;
  address: string;
  people: Participant[];
};
export type Settings = EventData & { exclusions: [number, number][] };
export type Invitation = EventData & { instant: string; me: number | null };
export type Panel = {
  settings: Settings | null;
  revision: string | null;
  instant?: string;
  groupToken?: string;
  tokens: string[];
  codes: string[];
  viewed: (boolean | null)[];
};

export const zone = "America/Santiago";

// Match the wall clock in Santiago, even if the server and guest are abroad.
// Reject missing or ambiguous times on daylight saving changeovers.
export function eventInstant(date: string, time: string) {
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const wall = Date.parse(date + "T" + time + ":00Z");
  if (!Number.isFinite(wall)) return null;
  const matches = [2, 3, 4, 5]
    .map(offset => new Date(wall + offset * 3600000))
    .filter(candidate => format.format(candidate) === date + " " + time);
  return matches.length === 1 ? matches[0].toISOString() : null;
}
