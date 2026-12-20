export function openScheduleChannel(userPublicId: string, schoolPublicId: string) {
  try {
    return new BroadcastChannel(`learnforge.schedule:${userPublicId}:${schoolPublicId}`);
  } catch {
    return null;
  }
}
