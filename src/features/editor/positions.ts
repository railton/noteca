type Position = { from: number; to: number; top: number };
export const positions = new Map<string, Position>();
export function remember(key: string, value: Position) {
  positions.delete(key);
  positions.set(key, value);
  if (positions.size > 200) positions.delete(positions.keys().next().value!);
}
