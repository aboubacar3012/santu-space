import { classrooms, forumPosts, modules } from "@/mocks/classroom";
import { members } from "@/mocks/members";
import type { Author } from "@/types";
import type { CourseModule, ForumAttachment, ForumComment, ForumPost } from "@/types/classroom";

// Couche d'accès mock : seul ce fichier devra être remplacé par de vrais appels API.
const store = { posts: structuredClone(forumPosts) };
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

function findPost(postId: string) {
  const post = store.posts.find((item) => item.id === postId);
  if (!post) throw new Error("Publication introuvable.");
  return post;
}

export const classroomApi = {
  async getClassrooms() {
    await wait();
    return copy(classrooms);
  },

  async getClassroom(classroomId: string) {
    await wait(150);
    const classroom = classrooms.find((item) => item.id === classroomId);
    if (!classroom) throw new Error("Salle de classe introuvable.");
    return copy(classroom);
  },

  async getClassroomMembers(classroomId: string) {
    await wait(200);
    const position = classrooms.findIndex((item) => item.id === classroomId);
    if (position < 0) throw new Error("Salle de classe introuvable.");
    // Mock : chaque salle inscrit un sous-ensemble différent des membres de l'espace.
    const students = members.filter((_, index) => (index + position) % 3 !== 0);
    return copy({ teacher: classrooms[position].teacher, students });
  },

  async getAllModules() {
    await wait();
    return copy(modules);
  },

  async getModules(classroomId: string) {
    await wait();
    const classroom = classrooms.find((item) => item.id === classroomId);
    if (!classroom) throw new Error("Salle de classe introuvable.");
    return copy(classroom.moduleIds.flatMap((id) => modules.find((item) => item.id === id) ?? []));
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
