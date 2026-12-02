import assert from "node:assert/strict";
import { test } from "node:test";
import { classroomApi, lessonStats, resumeLesson } from "../../src/lib/classroom-api";
import { classrooms, modules } from "../../src/mocks/classroom";

const me = { id: "me", name: "Moi", initials: "M", color: "lagon", online: true, role: "member" as const };

test("chaque salle référence des modules existants et un module peut être partagé", () => {
  const ids = new Set(modules.map((module) => module.id));
  for (const classroom of classrooms) {
    assert.ok(classroom.moduleIds.length > 0);
    for (const id of classroom.moduleIds) assert.ok(ids.has(id), id);
  }
  const usage = (id: string) => classrooms.filter((classroom) => classroom.moduleIds.includes(id)).length;
  assert.ok(usage("methode") >= 2);
});

test("getModules renvoie les modules d'une salle dans l'ordre, y compris les modules partagés", async () => {
  const maths = await classroomApi.getModules("maths-tle");
  const physique = await classroomApi.getModules("physique-1re");
  assert.deepEqual(maths.map((module) => module.id), ["methode", "suites", "probabilites"]);
  assert.equal(maths[0].lessons[0].id, physique[0].lessons[0].id);
});

test("chaque leçon des mocks appartient à un module et utilise une vidéo https", () => {
  for (const item of modules) {
    for (const lesson of item.lessons) {
      assert.equal(lesson.moduleId, item.id);
      assert.match(lesson.videoUrl, /^https:\/\//);
    }
  }
});

test("lessonStats calcule la progression", () => {
  assert.deepEqual(lessonStats(["a", "b", "c", "d"], ["a", "c", "x"]), { done: 2, total: 4, percent: 50 });
  assert.deepEqual(lessonStats([], ["a"]), { done: 0, total: 0, percent: 0 });
});

test("un like de publication bascule et reste cohérent", async () => {
  const [post] = await classroomApi.getForum("maths-tle");
  const first = await classroomApi.toggleForumLike(post.id);
  assert.equal(first.liked, !post.liked);
  assert.equal(first.likes, post.likes + (first.liked ? 1 : -1));
  const second = await classroomApi.toggleForumLike(post.id);
  assert.deepEqual(second, { liked: post.liked, likes: post.likes });
});

test("les commentaires restent sur deux niveaux", async () => {
  const post = await classroomApi.createForumPost("maths-tle", me, { title: "T", content: "C", attachments: [] });
  const root = await classroomApi.addForumComment(post.id, me, "racine", null);
  const reply = await classroomApi.addForumComment(post.id, me, "réponse", root.id);
  const deep = await classroomApi.addForumComment(post.id, me, "réponse profonde", reply.id);
  assert.equal(root.parentId, null);
  assert.equal(reply.parentId, root.id);
  assert.equal(deep.parentId, root.id);
  const liked = await classroomApi.toggleForumCommentLike(post.id, deep.id);
  assert.deepEqual(liked, { liked: true, likes: 1 });
});

test("les actions sur une publication inconnue échouent", async () => {
  await assert.rejects(() => classroomApi.toggleForumLike("inconnu"));
  await assert.rejects(() => classroomApi.reportForumPost("inconnu", "motif"));
  await assert.rejects(() => classroomApi.getClassroom("inconnu"));
});

test("resumeLesson propose la première leçon non terminée", () => {
  const lessons = modules[0].lessons;
  assert.deepEqual(resumeLesson([modules[0]], []), { lesson: lessons[0], started: false });
  const next = resumeLesson([modules[0]], [lessons[0].id]);
  assert.equal(next.started, true);
  assert.equal(next.lesson?.id, lessons[1]?.id ?? lessons[0].id);
});

test("getClassroomMembers renvoie l'enseignant et des élèves propres à chaque salle", async () => {
  const [a, b] = await Promise.all([classroomApi.getClassroomMembers(classrooms[0].id), classroomApi.getClassroomMembers(classrooms[1].id)]);
  assert.equal(a.teacher.id, classrooms[0].teacher.id);
  assert.ok(a.students.length > 0);
  assert.notDeepEqual(a.students.map((m) => m.id), b.students.map((m) => m.id));
  await assert.rejects(classroomApi.getClassroomMembers("inconnue"));
});
