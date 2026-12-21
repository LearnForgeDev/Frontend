import type { CourseCompletionRule, CourseDto, CourseItemDto, CourseItemUpdateInput } from '@/Endpoints/Courses';

export interface CourseSummary {
  publicId: string;
  title: string;
  description: string;
  lessonCount: number;
  itemCount: number;
  studentCount: number | null;
  completedLessonCount: number | null;
  requiredItemCount: number;
  progressPercent: number | null;
}

export interface CourseLesson {
  lessonId: number;
  itemPublicId: string;
  title: string;
  position: number;
  isCompleted: boolean;
  isUnlocked: boolean;
  elapsedSeconds: number;
  completionRule: CourseCompletionRule;
  requiredSeconds: number | null;
  completeAfterUtc: string | null;
  isRequired: boolean;
  availableFromUtc: string | null;
  availableUntilUtc: string | null;
}

export type CourseBlock =
  | { kind: 'supported'; clientId: string; publicId: string | null; input: CourseItemUpdateInput }
  | { kind: 'unsupported'; clientId: string; publicId: string; original: CourseItemDto };

export interface CourseProgramItem {
  block: CourseBlock;
  publicId: string;
  position: number;
  title: string;
  description: string;
  itemType: number;
  isRequired: boolean;
  isCompleted: boolean;
  isUnlocked: boolean;
  elapsedSeconds: number;
  completionRule: CourseCompletionRule;
  requiredSeconds: number | null;
  completeAfterUtc: string | null;
  availableFromUtc: string | null;
  availableUntilUtc: string | null;
}

export interface CourseStudentOption {
  userPublicId: string;
  displayName: string;
}

export interface CourseStudent extends CourseStudentOption {
  completedCount: number;
  totalCount: number;
  percentage: number;
  items: { itemPublicId: string; isCompleted: boolean; isUnlocked: boolean }[];
}

export interface CourseDetail extends CourseSummary {
  raw: CourseDto;
  canManage: boolean;
  items: CourseProgramItem[];
  lessons: CourseLesson[];
  otherItems: CourseItemDto[];
  students: CourseStudent[];
}

export interface CourseInput {
  title: string;
  description: string;
  blocks: CourseBlock[];
  sourceItemPublicIds: string[];
  studentPublicIds: string[];
  groupIds: number[];
  accessMode: 'selected' | 'school';
  keepCompletion?: boolean;
}

export interface CourseResourceActions {
  onRefreshEvents?: () => void;
  isRefreshingEvents?: boolean;
  eventsDescending?: boolean;
  onSortEvents?: (descending: boolean) => void;
  onOpenCreator?: (type: 1 | 3) => boolean;
  onCreateArticle?: () => void;
  isCreatingArticle?: boolean;
}

export interface CourseResourceOption {
  key: string;
  title: string;
  startLabel?: string;
  reference: CourseItemUpdateInput;
}

export type CourseTab = 'lessons' | 'progress';

export interface CourseFormState extends CourseInput {
  error: string | null;
}
