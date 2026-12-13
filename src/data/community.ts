import { PlatformUser } from '../types';

export function searchPlatformUsers(users: PlatformUser[], rawQuery: string): PlatformUser[] {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return [];

  // Typing "@" alone shows registered members
  if (trimmed === '@') {
    return users;
  }

  const normalized = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  if (!normalized) return users;

  return users.filter((u) => {
    const username = u.username.toLowerCase();
    const name = u.name.toLowerCase();
    const city = u.city.toLowerCase();
    const role = u.role.toLowerCase();

    if (trimmed.startsWith('@')) {
      return username.includes(normalized) || name.includes(normalized);
    }

    return (
      username.includes(normalized) ||
      name.includes(normalized) ||
      city.includes(normalized) ||
      role.includes(normalized)
    );
  });
}
