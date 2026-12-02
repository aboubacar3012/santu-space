import assert from "node:assert/strict";
import { test } from "node:test";
import { classroomApi, lessonStats, resumeLesson, validateClassroomInput, validateModuleInput } from "../../src/lib/classroom-api";
import { classrooms, modules, videoOptions } from "../../src/mocks/classroom";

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

const validInput = { name: "Chimie · Terminale", description: "", level: "Terminale", teacherId: "member-1", moduleIds: ["methode"], studentIds: ["member-3"] };

test("validateClassroomInput refuse les saisies invalides", () => {
  assert.equal(validateClassroomInput(validInput), null);
  assert.ok(validateClassroomInput({ ...validInput, name: "  " }));
  assert.ok(validateClassroomInput({ ...validInput, level: "" }));
  assert.ok(validateClassroomInput({ ...validInput, teacherId: "inconnu" }));
  assert.ok(validateClassroomInput({ ...validInput, moduleIds: ["methode", "methode"] }));
  assert.ok(validateClassroomInput({ ...validInput, moduleIds: ["fantome"] }));
  assert.ok(validateClassroomInput({ ...validInput, studentIds: ["fantome"] }));
});

test("créer, modifier puis supprimer une salle", async () => {
  const created = await classroomApi.createClassroom(validInput);
  assert.equal(created.id, "chimie-terminale");
  assert.equal(created.studentCount, 1);
  const twin = await classroomApi.createClassroom(validInput);
  assert.equal(twin.id, "chimie-terminale-2");

  const updated = await classroomApi.updateClassroom(created.id, { ...validInput, name: "Chimie", moduleIds: ["suites", "methode"], studentIds: [] });
  assert.equal(updated.name, "Chimie");
  assert.equal(updated.studentCount, 0);
  assert.deepEqual((await classroomApi.getModules(created.id)).map((item) => item.id), ["suites", "methode"]);
  await assert.rejects(classroomApi.updateClassroom(created.id, { ...validInput, name: "" }));
  await assert.rejects(classroomApi.updateClassroom("inconnue", validInput));

  await classroomApi.deleteClassroom(created.id);
  await classroomApi.deleteClassroom(twin.id);
  await assert.rejects(classroomApi.getClassroom(created.id));
  await assert.rejects(classroomApi.deleteClassroom(created.id));
  assert.ok(!(await classroomApi.getClassrooms()).some((item) => item.id.startsWith("chimie")));
});

test("supprimer une salle supprime son forum", async () => {
  const room = await classroomApi.createClassroom({ ...validInput, name: "Éphémère" });
  await classroomApi.createForumPost(room.id, me, { title: "Test", content: "Bonjour", attachments: [] });
  assert.equal((await classroomApi.getForum(room.id)).length, 1);
  await classroomApi.deleteClassroom(room.id);
  assert.equal((await classroomApi.getForum(room.id)).length, 0);
});

const lessonDraft = { id: null, title: "Intro", description: "", durationMin: 10, videoUrl: videoOptions[0].url, videoCredit: "", content: "", resources: [] };
const moduleDraft = { title: "Géométrie", description: "", lessons: [lessonDraft, { ...lessonDraft, title: "Vecteurs" }] };

test("validateModuleInput refuse les saisies invalides", () => {
  assert.equal(validateModuleInput(moduleDraft), null);
  assert.ok(validateModuleInput({ ...moduleDraft, title: " " }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, title: "" }] }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, durationMin: 0 }] }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, durationMin: 1.5 }] }));
  assert.equal(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, videoUrl: "https://exemple.com/v.mp4" }] }), null);
  for (const videoUrl of ["http://exemple.com/v.mp4", "javascript:alert(1)", "pas une url", ""]) {
    assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, videoUrl }] }), videoUrl);
  }
  const key = "communities/c1/lesson-video/u1/6f9619ff-8b86-d011-b42d-00c04fc964ff.mp4";
  assert.equal(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, videoUrl: "", videoKey: key }] }), null);
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, videoKey: "../secret.mp4" }] }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, videoKey: key.replace("lesson-video", "post-attachment") }] }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, content: "x".repeat(20_001) }] }));
  const file = { name: "cours.pdf", size: 10, type: "application/pdf", key: "communities/c1/lesson-resource/u1/6f9619ff-8b86-d011-b42d-00c04fc964ff.pdf" };
  assert.equal(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, resources: [file] }] }), null);
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, resources: [{ ...file, key: "autre/chemin.pdf" }] }] }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, resources: Array.from({ length: 21 }, () => file) }] }));
  assert.ok(validateModuleInput({ ...moduleDraft, lessons: [{ ...lessonDraft, id: "a" }, { ...lessonDraft, id: "a" }] }));
});

test("créer, modifier et supprimer un module met à jour les salles", async () => {
  const created = await classroomApi.createModule(moduleDraft);
  assert.equal(created.id, "geometrie");
  assert.deepEqual(created.lessons.map((item) => item.id), ["geometrie-l1", "geometrie-l2"]);
  assert.equal(created.lessons[0].videoUrl, videoOptions[0].url);

  const room = await classroomApi.createClassroom({ ...validInput, name: "Salle géo", moduleIds: ["geometrie", "methode"] });
  const kept = created.lessons[1];
  const updated = await classroomApi.updateModule(created.id, {
    title: "Géo", description: "",
    lessons: [{ ...lessonDraft, title: "Nouvelle" }, { ...lessonDraft, id: kept.id, title: kept.title }],
  });
  assert.equal(updated.lessons[1].id, kept.id);
  // l'identifiant de la leçon retirée n'est pas réattribué
  assert.ok(!["geometrie-l1"].includes(updated.lessons[0].id));
  await assert.rejects(classroomApi.updateModule(created.id, { ...moduleDraft, lessons: [{ ...lessonDraft, id: "etranger" }] }));
  await assert.rejects(classroomApi.updateModule("inconnu", moduleDraft));

  await classroomApi.deleteModule("geometrie");
  assert.deepEqual((await classroomApi.getClassroom(room.id)).moduleIds, ["methode"]);
  assert.ok(!(await classroomApi.getAllModules()).some((item) => item.id === "geometrie"));
  await assert.rejects(classroomApi.deleteModule("geometrie"));
  await classroomApi.deleteClassroom(room.id);
});

test("une leçon conserve sa vidéo téléversée, son texte et ses documents", async () => {
  const videoKey = "communities/c1/lesson-video/u1/6f9619ff-8b86-d011-b42d-00c04fc964ff.webm";
  const resource = { name: "fiche.pdf", size: 10, type: "application/pdf", key: "communities/c1/lesson-resource/u1/6f9619ff-8b86-d011-b42d-00c04fc964ff.pdf" };
  const created = await classroomApi.createModule({
    title: "Avec fichiers", description: "",
    lessons: [{ ...lessonDraft, videoUrl: "https://ignoree.example/x.mp4", videoKey, videoName: "cours.webm", content: "## Titre", resources: [resource] }],
  });
  const [saved] = created.lessons;
  assert.equal(saved.videoKey, videoKey);
  assert.equal(saved.videoUrl, "");
  assert.equal(saved.content, "## Titre");
  assert.deepEqual(saved.resources, [resource]);
  await classroomApi.deleteModule(created.id);
});
