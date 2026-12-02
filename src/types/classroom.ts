import type { Author } from "@/types";

/** `key` renseigné : fichier téléversé sur S3, téléchargeable par les membres. */
export type ClassroomResource = { name: string; size: number; type: string; key?: string };

export type Lesson = {
  id: string;
  moduleId: string;
  title: string;
  description: string;
  durationMin: number;
  /** Adresse HTTPS de la vidéo, vide lorsque la vidéo est téléversée (`videoKey`). */
  videoUrl: string;
  videoKey?: string;
  videoName?: string;
  videoCredit: string;
  /** Texte du cours en Markdown. */
  content: string;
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
  /** Identifiants des membres de l'espace inscrits dans la salle. */
  studentIds: string[];
  /** Modules de la bibliothèque affichés dans cette salle, dans l'ordre. */
  moduleIds: string[];
};

export type LessonInput = Omit<Lesson, "id" | "moduleId"> & { id: string | null };

export type ModuleInput = { title: string; description: string; lessons: LessonInput[] };

export type ClassroomInput = {
  name: string;
  description: string;
  level: string;
  teacherId: string;
  moduleIds: string[];
  studentIds: string[];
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
