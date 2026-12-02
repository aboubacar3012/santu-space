import { classrooms, forumPosts, modules } from "@/mocks/classroom";
import { members } from "@/mocks/members";
import type { Author } from "@/types";
import type { Classroom, ClassroomInput, CourseModule, ModuleInput, ForumAttachment, ForumComment, ForumPost } from "@/types/classroom";

// Couche d'accès mock : seul ce fichier devra être remplacé par de vrais appels API.
const store = { posts: structuredClone(forumPosts), classrooms: structuredClone(classrooms), modules: structuredClone(modules) };
const PROGRESS_KEY = "santu:classroom:completed";

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
const copy = <T,>(value: T): T => structuredClone(value);

function readCompleted(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

const view = (classroom: (typeof store.classrooms)[number]): Classroom => ({ ...classroom, studentCount: classroom.studentIds.length });

export function validateClassroomInput(input: ClassroomInput): string | null {
  if (!input.name.trim()) return "Le nom de la salle est obligatoire.";
  if (input.name.trim().length > 80) return "Le nom est limité à 80 caractères.";
  if (!input.level.trim()) return "Le niveau est obligatoire.";
  if (input.description.length > 500) return "La description est limitée à 500 caractères.";
  if (!members.some((member) => member.id === input.teacherId)) return "Choisissez un enseignant.";
  if (input.moduleIds.some((id) => !store.modules.some((item) => item.id === id))) return "Module inconnu.";
  if (new Set(input.moduleIds).size !== input.moduleIds.length) return "Un module ne peut être ajouté qu'une fois.";
  if (input.studentIds.some((id) => !members.some((member) => member.id === id))) return "Élève inconnu.";
  return null;
}

const MAX_CONTENT = 20_000;
const VIDEO_KEY = /^communities\/[^/]+\/lesson-video\/[^/]+\/[\w-]+\.(mp4|webm)$/;
const RESOURCE_KEY = /^communities\/[^/]+\/lesson-resource\/[^/]+\/[\w-]+\.[a-z0-9]+$/;

function isHttpsUrl(value: string) {
  try {
    return value.length <= 2000 && new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function validateModuleInput(input: ModuleInput): string | null {
  if (!input.title.trim()) return "Le titre du module est obligatoire.";
  if (input.title.trim().length > 80) return "Le titre est limité à 80 caractères.";
  if (input.description.length > 500) return "La description est limitée à 500 caractères.";
  const ids = input.lessons.flatMap((item) => item.id ?? []);
  if (new Set(ids).size !== ids.length) return "Identifiant de leçon en double.";
  for (const item of input.lessons) {
    if (!item.title.trim()) return "Chaque leçon doit avoir un titre.";
    if (!Number.isInteger(item.durationMin) || item.durationMin < 1 || item.durationMin > 600) return "La durée doit être comprise entre 1 et 600 minutes.";
    if (item.content.length > MAX_CONTENT) return "Le texte du cours est limité à 20 000 caractères.";
    if (item.videoCredit.length > 200) return "Le crédit de la vidéo est limité à 200 caractères.";
    if (item.videoKey) {
      if (!VIDEO_KEY.test(item.videoKey)) return "Fichier vidéo invalide.";
    } else if (!isHttpsUrl(item.videoUrl)) return "L'adresse de la vidéo doit être un lien HTTPS valide.";
    if (item.resources.length > 20) return "Une leçon est limitée à 20 documents.";
    for (const file of item.resources) {
      if (!file.name.trim() || file.name.length > 200) return "Nom de document invalide.";
      if (file.key && !RESOURCE_KEY.test(file.key)) return "Fichier de document invalide.";
    }
  }
  return null;
}

function buildModule(id: string, input: ModuleInput, reserved: string[] = []): CourseModule {
  const error = validateModuleInput(input);
  if (error) throw new Error(error);
  // Les identifiants déjà attribués ne sont jamais réutilisés : la progression y est rattachée.
  const used = new Set([...reserved, ...input.lessons.flatMap((item) => item.id ?? [])]);
  let counter = 0;
  return {
    id,
    title: input.title.trim(),
    description: input.description.trim(),
    lessons: input.lessons.map((item) => {
      let lessonId = item.id;
      while (!lessonId) {
        counter += 1;
        if (!used.has(`${id}-l${counter}`)) { lessonId = `${id}-l${counter}`; used.add(lessonId); }
      }
      return {
        id: lessonId, moduleId: id, title: item.title.trim(), description: item.description.trim(),
        durationMin: item.durationMin, content: item.content,
        videoUrl: item.videoKey ? "" : item.videoUrl.trim(), videoKey: item.videoKey || undefined, videoName: item.videoKey ? item.videoName : undefined,
        videoCredit: item.videoCredit.trim(), resources: item.resources,
      };
    }),
  };
}

function buildClassroom(id: string, input: ClassroomInput, color: string) {
  const error = validateClassroomInput(input);
  if (error) throw new Error(error);
  const teacher = members.find((member) => member.id === input.teacherId)!;
  return {
    id,
    name: input.name.trim(),
    description: input.description.trim(),
    level: input.level.trim(),
    color,
    teacher: { id: teacher.id, name: teacher.name, initials: teacher.initials, color: teacher.color, online: teacher.online, role: teacher.role },
    studentIds: [...new Set(input.studentIds)],
    moduleIds: input.moduleIds,
  };
}

function slugify(name: string) {
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug || "salle";
}

function findPost(postId: string) {
  const post = store.posts.find((item) => item.id === postId);
  if (!post) throw new Error("Publication introuvable.");
  return post;
}

export const classroomApi = {
  async getClassrooms() {
    await wait();
    return copy(store.classrooms.map(view));
  },

  async getEnrollableMembers() {
    await wait(100);
    return copy(members);
  },

  async createClassroom(input: ClassroomInput) {
    await wait();
    const base = slugify(input.name);
    let id = base;
    for (let n = 2; store.classrooms.some((item) => item.id === id); n += 1) id = `${base}-${n}`;
    const created = buildClassroom(id, input, "safran");
    store.classrooms.push(created);
    return copy(view(created));
  },

  async updateClassroom(classroomId: string, input: ClassroomInput) {
    await wait();
    const position = store.classrooms.findIndex((item) => item.id === classroomId);
    if (position < 0) throw new Error("Salle de classe introuvable.");
    const updated = buildClassroom(classroomId, input, store.classrooms[position].color);
    store.classrooms[position] = updated;
    return copy(view(updated));
  },

  async deleteClassroom(classroomId: string) {
    await wait();
    const position = store.classrooms.findIndex((item) => item.id === classroomId);
    if (position < 0) throw new Error("Salle de classe introuvable.");
    store.classrooms.splice(position, 1);
    store.posts = store.posts.filter((post) => post.classroomId !== classroomId);
  },

  async getClassroom(classroomId: string) {
    await wait(150);
    const classroom = store.classrooms.find((item) => item.id === classroomId);
    if (!classroom) throw new Error("Salle de classe introuvable.");
    return copy(view(classroom));
  },

  async getClassroomMembers(classroomId: string) {
    await wait(200);
    const classroom = store.classrooms.find((item) => item.id === classroomId);
    if (!classroom) throw new Error("Salle de classe introuvable.");
    const students = members.filter((member) => classroom.studentIds.includes(member.id));
    return copy({ teacher: classroom.teacher, students });
  },

  async getAllModules() {
    await wait();
    return copy(store.modules);
  },

  async createModule(input: ModuleInput) {
    await wait();
    const base = slugify(input.title);
    let id = base;
    for (let n = 2; store.modules.some((item) => item.id === id); n += 1) id = `${base}-${n}`;
    const created = buildModule(id, input);
    store.modules.push(created);
    return copy(created);
  },

  async updateModule(moduleId: string, input: ModuleInput) {
    await wait();
    const position = store.modules.findIndex((item) => item.id === moduleId);
    if (position < 0) throw new Error("Module introuvable.");
    const known = new Set(store.modules[position].lessons.map((item) => item.id));
    if (input.lessons.some((item) => item.id && !known.has(item.id))) throw new Error("Leçon inconnue.");
    const updated = buildModule(moduleId, input, [...known]);
    store.modules[position] = updated;
    return copy(updated);
  },

  /** Supprime le module et le retire de toutes les salles qui l'utilisaient. */
  async deleteModule(moduleId: string) {
    await wait();
    const position = store.modules.findIndex((item) => item.id === moduleId);
    if (position < 0) throw new Error("Module introuvable.");
    store.modules.splice(position, 1);
    for (const room of store.classrooms) room.moduleIds = room.moduleIds.filter((id) => id !== moduleId);
  },

  async getModules(classroomId: string) {
    await wait();
    const classroom = store.classrooms.find((item) => item.id === classroomId);
    if (!classroom) throw new Error("Salle de classe introuvable.");
    return copy(classroom.moduleIds.flatMap((id) => store.modules.find((item) => item.id === id) ?? []));
  },

  async getCompletedLessons() {
    await wait(100);
    return readCompleted();
  },

  async setLessonCompleted(lessonId: string, completed: boolean) {
    await wait(100);
    const next = new Set(readCompleted());
    if (completed) next.add(lessonId);
    else next.delete(lessonId);
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify([...next]));
    } catch {
      throw new Error("Impossible d'enregistrer la progression.");
    }
    return [...next];
  },

  async getForum(classroomId: string) {
    await wait();
    return copy(store.posts.filter((post) => post.classroomId === classroomId));
  },

  async createForumPost(
    classroomId: string, author: Author,
    draft: { title: string; content: string; attachments: ForumAttachment[] },
  ) {
    await wait(500);
    const post: ForumPost = {
      id: crypto.randomUUID(), classroomId, author, pinned: false, createdAt: new Date().toISOString(),
      likes: 0, liked: false, comments: [], ...draft,
    };
    store.posts.unshift(post);
    return copy(post);
  },

  async toggleForumLike(postId: string) {
    await wait(120);
    const post = findPost(postId);
    post.liked = !post.liked;
    post.likes += post.liked ? 1 : -1;
    return { liked: post.liked, likes: post.likes };
  },

  async addForumComment(postId: string, author: Author, content: string, parentId: string | null) {
    await wait(350);
    const post = findPost(postId);
    // Deux niveaux maximum : une réponse à une réponse reste rattachée au commentaire racine.
    const parent = parentId ? post.comments.find((item) => item.id === parentId) : undefined;
    const comment: ForumComment = {
      id: crypto.randomUUID(), postId, parentId: parent ? parent.parentId ?? parent.id : null,
      author, content, createdAt: new Date().toISOString(), likes: 0, liked: false,
    };
    post.comments.push(comment);
    return copy(comment);
  },

  async toggleForumCommentLike(postId: string, commentId: string) {
    await wait(120);
    const comment = findPost(postId).comments.find((item) => item.id === commentId);
    if (!comment) throw new Error("Commentaire introuvable.");
    comment.liked = !comment.liked;
    comment.likes += comment.liked ? 1 : -1;
    return { liked: comment.liked, likes: comment.likes };
  },

  async reportForumPost(postId: string, reason: string) {
    await wait(300);
    findPost(postId);
    if (!reason.trim()) throw new Error("Motif requis.");
  },
};

export function lessonStats(lessonIds: string[], completed: string[]) {
  const done = lessonIds.filter((id) => completed.includes(id)).length;
  return { done, total: lessonIds.length, percent: lessonIds.length ? Math.round((done / lessonIds.length) * 100) : 0 };
}

/** Première leçon non terminée (ou la première leçon du cours si tout est fini). */
export function resumeLesson(modules: CourseModule[], completed: string[]) {
  const lessons = modules.flatMap((item) => item.lessons);
  return { lesson: lessons.find((item) => !completed.includes(item.id)) ?? lessons[0], started: completed.some((id) => lessons.some((item) => item.id === id)) };
}
