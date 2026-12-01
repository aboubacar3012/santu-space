import { MembershipRole, NotificationType, PrismaClient, ReportStatus } from "@prisma/client";
import { community, categories, reports } from "../src/mocks/community";
import { members, currentUser } from "../src/mocks/members";
import { posts, comments } from "../src/mocks/posts";
import { notifications } from "../src/mocks/notifications";

const prisma = new PrismaClient();

async function main() {
  if ((process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production") &&
      process.env.SANTU_ALLOW_DEMO_SEED !== "1") {
    throw new Error("Seed de démonstration refusé : définir SANTU_ALLOW_DEMO_SEED=1 pour l'autoriser explicitement.");
  }
  const categoryIds = new Set(categories.map((category) => category.id));
  if (!categoryIds.has("general")) throw new Error("La catégorie Général est nécessaire pour importer les publications.");
  const commentById = new Map(comments.map((comment) => [comment.id, comment]));
  const rootByPost = new Map(comments.filter((comment) => !comment.parentId).map((comment) => [comment.postId, comment.id]));

  await prisma.$transaction(async (tx) => {
    if (await tx.community.findUnique({ where: { id: community.id } })) {
      throw new Error("La communauté existe déjà : le seed ne modifie pas les données existantes.");
    }
    await tx.user.createMany({ data: members.map((member) => ({
      id: member.id,
      firstName: member.firstName,
      lastName: member.lastName,
      name: member.name,
      email: member.email ?? `${member.id}@example.invalid`,
      phone: member.phone,
      showEmail: member.showEmail,
      showPhone: member.showPhone,
      avatarColor: member.color,
      bio: member.bio,
    })) });
    await tx.community.create({ data: {
      id: community.id,
      name: community.name,
      shortName: community.shortName,
      description: community.description,
      city: community.city,
      bannerLabel: community.bannerLabel,
      rules: community.rules,
    } });
    await tx.membership.createMany({ data: members.map((member) => ({
      userId: member.id,
      communityId: community.id,
      role: member.role === "admin" ? MembershipRole.ADMIN : member.role === "moderator" ? MembershipRole.MODERATOR : MembershipRole.MEMBER,
      joinedAt: new Date(member.joinedAt),
    })) });
    await tx.category.createMany({ data: categories.map((category) => ({ ...category, communityId: community.id })) });
    await tx.post.createMany({ data: posts.map((post) => ({
      id: post.id,
      communityId: community.id,
      authorId: post.authorId,
      categoryId: categoryIds.has(post.categoryId) ? post.categoryId : "general",
      title: post.title,
      content: post.content,
      attachmentUrl: post.attachment ?? null,
      pinned: post.pinned,
      createdAt: new Date(post.createdAt),
    })) });
    const commentData = (comment: typeof comments[number], parentId: string | null) => ({
      id: comment.id, postId: comment.postId, authorId: comment.authorId,
      content: comment.content, parentId, createdAt: new Date(comment.createdAt),
    });
    await tx.comment.createMany({ data: comments.filter((comment) => !comment.parentId).map((comment) => commentData(comment, null)) });
    await tx.comment.createMany({ data: comments.filter((comment) => comment.parentId).map((comment) => {
      const parent = comment.parentId && commentById.get(comment.parentId);
      const parentId = parent && parent.postId === comment.postId && !parent.parentId
        ? parent.id : rootByPost.get(comment.postId);
      if (!parentId) throw new Error(`Commentaire parent introuvable pour ${comment.id}.`);
      return commentData(comment, parentId);
    }) });
    const postLikes = posts.flatMap((post) => {
      const eligible = members.filter((member) => member.id !== currentUser.id);
      const likedBy = post.liked ? [currentUser, ...eligible] : eligible;
      return likedBy.slice(0, post.likes).map((member) => ({ postId: post.id, userId: member.id }));
    });
    await tx.postLike.createMany({ data: postLikes });
    await tx.commentLike.createMany({ data: comments.flatMap((comment) =>
      members.slice(0, comment.likes).map((member) => ({ commentId: comment.id, userId: member.id })),
    ) });
    await tx.report.createMany({ data: reports.map((report) => ({
      id: report.id, communityId: community.id, postId: report.postId, reporterId: "member-3",
      reason: report.reason, status: report.status === "pending" ? ReportStatus.PENDING : ReportStatus.REVIEWED,
      createdAt: new Date(report.createdAt),
    })) });
    await tx.notification.createMany({ data: notifications.map((notification) => ({
      id: notification.id, communityId: community.id, recipientId: currentUser.id,
      actorId: notification.actorId, postId: notification.postId,
      type: notification.type === "reply" ? NotificationType.REPLY : notification.type === "mention" ? NotificationType.MENTION : NotificationType.LIKE,
      message: notification.message, read: notification.read, createdAt: new Date(notification.createdAt),
    })) });
  }, { timeout: 30000 });
  console.log("Données de démonstration importées.");
}

main()
  .catch((error: unknown) => { console.error("Échec du seed :", error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
