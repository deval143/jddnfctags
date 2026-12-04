export function assignmentTotal(existing: string[], incoming: string[]) {
  return new Set([...existing, ...incoming].map((id) => id.trim().toUpperCase())).size;
}

export function canUnassignCard(card: { is_activated: boolean; user_id: string | null }) {
  return !card.is_activated && card.user_id === null;
}