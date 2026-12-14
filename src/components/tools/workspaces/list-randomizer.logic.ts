/**
 * Fair randomisation helpers.
 *
 * Every draw here comes from the browser crypto engine, and the shuffle uses
 * the Fisher and Yates algorithm so every permutation is equally likely.
 */

/**
 * Returns a random integer between 0 and the given maximum.
 *
 * `crypto.getRandomValues` fills a whole 32 bit number, and taking the
 * remainder would make the low values slightly more likely. The value is
 * therefore rejected and redrawn while it falls in the biased tail.
 */
export function secureRandomInt(maxExclusive: number): number {
  const limit = Math.floor(maxExclusive);
  if (limit <= 1) return 0;
  const range = 0x1_0000_0000;
  const cutoff = range - (range % limit);
  const buffer = new Uint32Array(1);
  for (;;) {
    globalThis.crypto.getRandomValues(buffer);
    const value = buffer[0] ?? 0;
    if (value < cutoff) return value % limit;
  }
}

/**
 * Shuffles a copy of a list.
 *
 * The algorithm walks the list from the end and swaps each item with a random
 * earlier one. That gives every one of the n factorial arrangements the same
 * chance.
 */
export function shuffle<T>(items: readonly T[]): T[] {
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const target = secureRandomInt(index + 1);
    const swap = output[index] as T;
    output[index] = output[target] as T;
    output[target] = swap;
  }
  return output;
}

/**
 * Splits a list into teams of almost the same size.
 *
 * The names are shuffled first, so the result is both fair and different on
 * every run. The size of each team differs by at most one.
 */
export function balanceTeams(names: readonly string[], teamCount: number): string[][] {
  const count = Math.max(1, Math.floor(teamCount));
  const shuffled = shuffle(names);
  const teams: string[][] = Array.from({ length: count }, () => []);
  const base = Math.floor(shuffled.length / count);
  const extra = shuffled.length % count;
  let index = 0;
  for (let team = 0; team < count; team += 1) {
    const size = base + (team < extra ? 1 : 0);
    for (let slot = 0; slot < size && index < shuffled.length; slot += 1) {
      teams[team]?.push(shuffled[index] as string);
      index += 1;
    }
  }
  return teams;
}

/**
 * Picks a number of items at random without repeating any of them.
 */
export function pickWinners(items: readonly string[], count: number): string[] {
  const wanted = Math.max(0, Math.floor(count));
  return shuffle(items).slice(0, Math.min(wanted, items.length));
}

/**
 * Picks one item at random.
 */
export function pickOne<T>(items: readonly T[]): T | null {
  if (items.length === 0) return null;
  return items[secureRandomInt(items.length)] ?? null;
}

/**
 * The sample list used by the Try sample button.
 */
export const RANDOM_SAMPLE = [
  "Amara Okafor",
  "Ben Takahashi",
  "Chiara Rossi",
  "Dmitri Volkov",
  "Elena Marquez",
  "Faisal Rahman",
  "Grace Mbeki",
  "Hugo Lindqvist",
  "Ines Duarte",
  "Jonas Weber",
  "Kavya Nair",
  "Liam O'Brien",
];
