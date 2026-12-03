export function getCoursesPath() {
  return '/app/courses';
}

export function getCoursePath(coursePublicId: string) {
  return `${getCoursesPath()}/${encodeURIComponent(coursePublicId)}`;
}

export function getCourseLessonPath(coursePublicId: string, lessonId: number, itemPublicId?: string) {
  return `${getCoursePath(coursePublicId)}/lessons/${lessonId}${itemPublicId ? `?item=${encodeURIComponent(itemPublicId)}` : ''}`;
}
