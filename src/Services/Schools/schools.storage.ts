export function schoolStorageKey(userPublicId: string) {
  return `learnforge.school.${userPublicId}`;
}

export function readStoredSchool(userPublicId: string): string | undefined {
  try {
    return localStorage.getItem(schoolStorageKey(userPublicId)) || undefined;
  } catch {
    return undefined;
  }
}
