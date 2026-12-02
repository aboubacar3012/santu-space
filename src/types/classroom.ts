import type { Author } from "@/types";

export type ClassroomResource = { name: string; size: number; type: string };

export type Lesson = {
  id: string;
  moduleId: string;
  title: string;
  description: string;
  durationMin: number;
  videoUrl: string;
  videoCredit: string;
  resources: ClassroomResource[];
};

export type CourseModule = {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
};

export type Classroom = {
  id: string;
  name: string;
  description: string;
  level: string;
  color: string;
  teacher: Author;
  studentCount: number;
  /** Modules de la bibliothèque affichés dans cette salle, dans l'ordre. */
  moduleIds: string[];
};

export type ForumAttachment = ClassroomResource & { previewUrl?: string };

export type ForumComment = {
  id: string;
  postId: string;
  parentId: string | null;
  author: Author;
  content: string;
  createdAt: string;
  likes: number;
  liked: boolean;
};

export type ForumPost = {
  id: string;
  classroomId: string;
  author: Author;
  title: string;
  content: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  pinned: boolean;
  attachments: ForumAttachment[];
  comments: ForumComment[];
};
