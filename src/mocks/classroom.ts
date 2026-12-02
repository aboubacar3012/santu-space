import type { Author } from "@/types";
import type { Classroom, CourseModule, ForumPost } from "@/types/classroom";

// Vidéos libres de droits : "Flower" (CC0, MDN) et la bande-annonce de "Sintel" (CC BY 3.0, Blender Foundation).
const flower = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const sintel = "https://download.blender.org/durian/trailer/sintel_trailer-480p.mp4";
const flowerCredit = "Vidéo « Flower », domaine public (CC0)";
const sintelCredit = "© Blender Foundation | durian.blender.org, CC BY 3.0";

const teachers: Record<string, Author> = {
  diallo: { id: "t-diallo", name: "Mariam Diallo", initials: "MD", color: "bougainvillier", online: true, role: "admin" },
  camara: { id: "t-camara", name: "Ibrahima Camara", initials: "IC", color: "safran", online: true, role: "moderator" },
  keita: { id: "t-keita", name: "Fatoumata Keïta", initials: "FK", color: "mangue", online: false, role: "moderator" },
};
const students: Record<string, Author> = {
  bah: { id: "s-bah", name: "Aïssata Bah", initials: "AB", color: "lagon", online: false, role: "member" },
  sow: { id: "s-sow", name: "Moussa Sow", initials: "MS", color: "terre", online: true, role: "member" },
  barry: { id: "s-barry", name: "Kadiatou Barry", initials: "KB", color: "lagon", online: true, role: "member" },
  conde: { id: "s-conde", name: "Lansana Condé", initials: "LC", color: "safran", online: false, role: "member" },
};

export const classrooms: Classroom[] = [
  {
    id: "maths-tle",
    name: "Mathématiques · Terminale",
    description: "Analyse, probabilités et géométrie : tout le programme avec exercices corrigés.",
    level: "Terminale S",
    color: "safran",
    teacher: teachers.diallo,
    studentCount: 38,
    moduleIds: ["methode", "suites", "probabilites"],
  },
  {
    id: "physique-1re",
    name: "Physique-Chimie · Première",
    description: "Mécanique, électricité et réactions chimiques, avec des expériences filmées.",
    level: "Première S",
    color: "lagon",
    teacher: teachers.camara,
    studentCount: 31,
    moduleIds: ["methode", "mecanique", "electricite"],
  },
  {
    id: "francais-2nde",
    name: "Français · Seconde",
    description: "Expression écrite, étude de textes et préparation aux dissertations.",
    level: "Seconde",
    color: "mangue",
    teacher: teachers.keita,
    studentCount: 44,
    moduleIds: ["methode", "expression-ecrite"],
  },
];

// Les modules forment une bibliothèque indépendante : une salle les référence par `moduleIds`,
// et un même module peut donc être utilisé par plusieurs salles.
function lesson(
  moduleId: string, index: number, title: string, description: string,
  durationMin: number, video: "flower" | "sintel", resources: { name: string; size: number; type: string }[] = [],
) {
  return {
    id: `${moduleId}-l${index}`, moduleId, title, description, durationMin, resources,
    videoUrl: video === "flower" ? flower : sintel,
    videoCredit: video === "flower" ? flowerCredit : sintelCredit,
  };
}

const pdf = "application/pdf";
const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const modules: CourseModule[] = [
  {
    id: "methode", title: "Méthode de travail",
    description: "Organiser ses révisions et bien prendre des notes. Module commun à plusieurs salles.",
    lessons: [
      lesson("methode", 1, "Organiser son temps de révision", "Planning hebdomadaire et gestion des priorités.", 9, "flower", [{ name: "Planning-revisions.pdf", size: 150_000, type: pdf }]),
      lesson("methode", 2, "Prendre de bonnes notes", "Résumer, schématiser et relire efficacement.", 11, "sintel"),
    ],
  },
  {
    id: "suites", title: "Suites numériques",
    description: "Comprendre les suites arithmétiques et géométriques, et leurs limites.",
    lessons: [
      lesson("suites", 1, "Introduction aux suites", "Définition, notation et premiers exemples de suites.", 12, "flower", [{ name: "Fiche-suites.pdf", size: 420_000, type: pdf }]),
      lesson("suites", 2, "Suites arithmétiques", "Raison, terme général et somme des premiers termes.", 18, "sintel", [{ name: "Exercices-arithmetiques.pdf", size: 610_000, type: pdf }]),
      lesson("suites", 3, "Suites géométriques", "Raison, terme général et applications aux intérêts composés.", 20, "flower"),
    ],
  },
  {
    id: "probabilites", title: "Probabilités",
    description: "Dénombrement, probabilités conditionnelles et lois usuelles.",
    lessons: [
      lesson("probabilites", 1, "Dénombrement", "Arrangements, permutations et combinaisons.", 15, "sintel", [{ name: "Cours-denombrement.docx", size: 180_000, type: docx }]),
      lesson("probabilites", 2, "Probabilités conditionnelles", "Formule de Bayes et arbres pondérés.", 22, "flower"),
    ],
  },
  {
    id: "mecanique", title: "Mécanique",
    description: "Forces, mouvement et lois de Newton.",
    lessons: [
      lesson("mecanique", 1, "Notion de force", "Représenter et mesurer une force.", 14, "flower", [{ name: "Resume-forces.pdf", size: 350_000, type: pdf }]),
      lesson("mecanique", 2, "Les lois de Newton", "Principe d'inertie et relation fondamentale.", 19, "sintel"),
    ],
  },
  {
    id: "electricite", title: "Électricité",
    description: "Circuits, tension, intensité et loi d'Ohm.",
    lessons: [
      lesson("electricite", 1, "Courant et tension", "Mesurer avec un multimètre.", 11, "flower"),
      lesson("electricite", 2, "La loi d'Ohm", "Résistances en série et en parallèle.", 16, "sintel", [{ name: "TP-loi-ohm.pdf", size: 500_000, type: pdf }]),
    ],
  },
  {
    id: "expression-ecrite", title: "Expression écrite",
    description: "Construire un paragraphe, un plan et une conclusion.",
    lessons: [
      lesson("expression-ecrite", 1, "Structurer un paragraphe", "Idée directrice, argument et exemple.", 10, "flower", [{ name: "Modele-paragraphe.docx", size: 90_000, type: docx }]),
      lesson("expression-ecrite", 2, "Écrire une introduction", "Amorce, problématique et annonce du plan.", 13, "sintel"),
    ],
  },
];

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

export const forumPosts: ForumPost[] = [
  {
    id: "f1", classroomId: "maths-tle", author: teachers.diallo, pinned: true, createdAt: ago(60),
    title: "Règles du forum et calendrier des devoirs",
    content: "Bienvenue ! Posez vos questions ici, partagez vos fiches et aidez-vous. Le premier devoir surveillé aura lieu dans deux semaines : il portera sur les suites.",
    likes: 14, liked: false, attachments: [{ name: "Calendrier-devoirs.pdf", size: 230_000, type: pdf }],
    comments: [
      { id: "fc1", postId: "f1", parentId: null, author: students.bah, content: "Merci madame, c'est très clair !", createdAt: ago(50), likes: 3, liked: false },
      { id: "fc2", postId: "f1", parentId: "fc1", author: teachers.diallo, content: "Avec plaisir, bon courage à tous.", createdAt: ago(48), likes: 1, liked: false },
    ],
  },
  {
    id: "f2", classroomId: "maths-tle", author: students.sow, pinned: false, createdAt: ago(20),
    title: "Je ne comprends pas la somme d'une suite géométrique",
    content: "Quand la raison est différente de 1, pourquoi la formule fait apparaître (1 - q^(n+1)) / (1 - q) ? Quelqu'un peut m'expliquer simplement ?",
    likes: 5, liked: true, attachments: [],
    comments: [
      { id: "fc3", postId: "f2", parentId: null, author: students.barry, content: "On multiplie la somme par q puis on soustrait : presque tous les termes s'annulent.", createdAt: ago(18), likes: 4, liked: false },
      { id: "fc4", postId: "f2", parentId: "fc3", author: students.sow, content: "Ah oui, c'est ce qui reste qui donne la formule. Merci !", createdAt: ago(17), likes: 0, liked: false },
    ],
  },
  {
    id: "f3", classroomId: "maths-tle", author: students.conde, pinned: false, createdAt: ago(5),
    title: "Ma fiche de révision sur les probabilités",
    content: "J'ai résumé le chapitre en une page, avec un schéma d'arbre. N'hésitez pas à la compléter.",
    likes: 9, liked: false, attachments: [{ name: "Fiche-probabilites.jpg", size: 280_000, type: "image/jpeg" }],
    comments: [],
  },
  {
    id: "f4", classroomId: "physique-1re", author: teachers.camara, pinned: true, createdAt: ago(30),
    title: "Matériel pour le TP sur la loi d'Ohm",
    content: "Pensez à apporter une calculatrice et le compte rendu imprimé. Les résistances seront fournies.",
    likes: 7, liked: false, attachments: [],
    comments: [{ id: "fc5", postId: "f4", parentId: null, author: students.bah, content: "Faut-il aussi des fils de connexion ?", createdAt: ago(25), likes: 0, liked: false }],
  },
  {
    id: "f5", classroomId: "francais-2nde", author: students.barry, pinned: false, createdAt: ago(9),
    title: "Comment trouver une bonne problématique ?",
    content: "Je bloque toujours sur la problématique de mes introductions. Vos astuces ?",
    likes: 3, liked: false, attachments: [], comments: [],
  },
];
