import type { UploadKind } from "@/lib/upload-rules";
import type { AdminComment, AdminMember, AdminPage, AdminPost, AppNotification, Category, Comment, Community, CommunityInvitation, Invitee, Member, Post, Report } from "@/types";

function communityId() {
  const id = typeof window === "undefined"
    ? process.env.NEXT_PUBLIC_COMMUNITY_ID
    : sessionStorage.getItem("santu:community") || process.env.NEXT_PUBLIC_COMMUNITY_ID;
  if (!id) throw new Error("NEXT_PUBLIC_COMMUNITY_ID n'est pas configuré.");
  return id;
}

function communityPath() {
  return `/api/communities/${encodeURIComponent(communityId())}`;
}

function adminPath() {
  return `/api/admin/communities/${encodeURIComponent(communityId())}`;
}

function communityQuery() {
  return `communityId=${encodeURIComponent(communityId())}`;
}

async function remote<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("santu:unauthorized"));
    const body: { error?: string } = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `Erreur serveur (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

type DatabaseCommunity = Community & { categories: Category[]; members: Member[] };
type DatabasePost = {
  id: string;
  authorId: string;
  categoryId: string;
  title: string;
  content: string;
  attachmentKey: string | null;
  attachmentName: string | null;
  attachmentType: string | null;
  attachmentSize: number | null;
  createdAt: string;
  pinned: boolean;
  hasPendingReport?: boolean;
  likes: { userId: string }[];
  _count: { comments: number };
  comments: { author: { id: string } }[];
};
type DatabaseComment = Omit<Comment, "likes"> & { likes: { userId: string }[] };
type DatabaseReport = Omit<Report, "status"> & { status: "PENDING" | "REVIEWED" | "DISMISSED" };

function toPost(item: DatabasePost, userId: string): Post {
  return {
    id: item.id, authorId: item.authorId, categoryId: item.categoryId,
    title: item.title, content: item.content, excerpt: item.content,
    attachment: item.attachmentKey && item.attachmentName
      ? { key: item.attachmentKey, name: item.attachmentName, type: item.attachmentType ?? "", size: item.attachmentSize ?? 0 }
      : undefined,
    createdAt: item.createdAt,
    likes: item.likes.length, liked: item.likes.some((like) => like.userId === userId),
    commentCount: item._count.comments, pinned: item.pinned, hasPendingReport: item.hasPendingReport,
    lastCommenterId: item.comments[0]?.author.id,
  };
}

async function getDatabaseCommunity() {
  return remote<DatabaseCommunity>(communityPath());
}

export const api = {
  getCommunities: async () => remote<{ id: string; name: string }[]>("/api/communities"),
  getCommunity: async () => getDatabaseCommunity(),
  search: async (query: string) => remote<{
    posts: { id: string; title: string }[];
    comments: { id: string; postId: string; content: string }[];
    members: { id: string; name: string }[];
  }>(`${communityPath()}/search?${new URLSearchParams({ q: query })}`),
  getCurrentUser: async () => remote<Member>(`/api/profile?${communityQuery()}`),
  updateProfile: async (input: Pick<Member, "firstName" | "lastName" | "email" | "phone" | "showEmail" | "showPhone">) =>
    remote<Member>(`/api/profile?${communityQuery()}`, { method: "PATCH", body: JSON.stringify(input) }),
  getPosts: async (userId: string) => {
    const items: DatabasePost[] = [];
    let cursor: string | null = null;
    do {
      const query = new URLSearchParams({ take: "30" });
      if (cursor) query.set("cursor", cursor);
      const result: { items: DatabasePost[]; nextCursor: string | null } =
        await remote(`${communityPath()}/posts?${query}`);
      items.push(...result.items);
      cursor = result.nextCursor;
    } while (cursor);
    return items.map((item) => toPost(item, userId));
  },
  getPost: async (id: string, userId: string) => {
    const item = await remote<DatabasePost>(`/api/posts/${encodeURIComponent(id)}`);
    return toPost(item, userId);
  },
  getComments: async (postId: string) =>
    (await remote<DatabaseComment[]>(`/api/posts/${encodeURIComponent(postId)}/comments`))
      .map((item) => ({ ...item, likes: item.likes.length })),
  getNotifications: async () => remote<AppNotification[]>(`/api/notifications?${communityQuery()}`),
  getReports: async () => (await remote<DatabaseReport[]>(`${communityPath()}/reports`.replace("/api/communities/", "/api/admin/communities/")))
    .map((report): Report => ({ ...report, status: report.status === "PENDING" ? "pending" : "reviewed" })),
  getAdminMembers: async (page: number) => remote<AdminPage<AdminMember>>(`${adminPath()}/members?page=${page}`),
  getAdminPosts: async (page: number) => remote<AdminPage<AdminPost>>(`${adminPath()}/content?type=posts&page=${page}`),
  getAdminComments: async (page: number) => remote<AdminPage<AdminComment>>(`${adminPath()}/content?type=comments&page=${page}`),
  searchInvitees: async (query: string) => remote<Invitee[]>(`${adminPath()}/invitees?${new URLSearchParams({ q: query })}`),
  inviteMember: async (userId: string, role: AdminMember["role"]) =>
    remote<void>(`${adminPath()}/invitations`, { method: "POST", body: JSON.stringify({ userId, role }) }),
  getInvitations: async () => remote<CommunityInvitation[]>("/api/invitations"),
  respondToInvitation: async (id: string, action: "accept" | "decline") =>
    remote<void>(`/api/invitations/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ action }) }),
  updateAdminMember: async (userId: string, input: { action: "approve" } | { action: "role"; role: AdminMember["role"] }) =>
    remote<void>(`${adminPath()}/members/${encodeURIComponent(userId)}`, { method: "PATCH", body: JSON.stringify(input) }),
  removeAdminMember: async (userId: string) =>
    remote<void>(`${adminPath()}/members/${encodeURIComponent(userId)}`, { method: "DELETE" }),
  createPost: async (input: Pick<Post, "title" | "content" | "categoryId" | "attachment">, userId: string, key?: string) => {
    const { title, content, categoryId, attachment } = input;
    const body = { title, content, categoryId, ...(attachment?.key ? { attachment: { key: attachment.key, name: attachment.name } } : {}) };
    const item = await remote<Omit<DatabasePost, "_count" | "comments">>(`${communityPath()}/posts`, { method: "POST", body: JSON.stringify(body), headers: key ? { "Idempotency-Key": key } : undefined });
    return toPost({ ...item, _count: { comments: 0 }, comments: [] }, userId);
  },
  createComment: async (postId: string, content: string, parentId: string | null, key?: string) => {
    const item = await remote<DatabaseComment>(`/api/posts/${encodeURIComponent(postId)}/comments`, { method: "POST", body: JSON.stringify({ content, parentId }), headers: key ? { "Idempotency-Key": key } : undefined });
    return { ...item, likes: item.likes.length };
  },
  toggleLike: async (postId: string) =>
    remote<{ liked: boolean; likes: number }>(`/api/posts/${encodeURIComponent(postId)}/likes`, { method: "POST" }),
  togglePin: async (postId: string, pinned: boolean) =>
    remote(`/api/posts/${encodeURIComponent(postId)}`, { method: "PATCH", body: JSON.stringify({ pinned }) }),
  deletePost: async (postId: string) => remote<void>(`/api/posts/${encodeURIComponent(postId)}`, { method: "DELETE" }),
  markNotificationsRead: async () => remote<AppNotification[]>(`/api/notifications?${communityQuery()}`, { method: "PATCH" }),
  markNotificationRead: async (id: string) => remote<AppNotification[]>(`/api/notifications?${communityQuery()}`, { method: "PATCH", body: JSON.stringify({ id }) }),
  saveCategories: async (categories: Category[], replacements: { fromId: string; toId: string }[] = [], deletedIds: string[] = []) => remote<Category[]>(`${communityPath()}/categories`, {
    method: "PUT",
    body: JSON.stringify({ categories: categories.map(({ id, name, color }) => ({ ...(id ? { id } : {}), name, color })), replacements, deletedIds }),
  }),
  resolveReport: async (reportId: string) =>
    remote(`/api/admin/reports/${encodeURIComponent(reportId)}`, { method: "PATCH", body: JSON.stringify({ status: "REVIEWED" }) }),
  updateCommunity: async (input: { name: string; description: string }) =>
    remote<Community>(communityPath(), { method: "PATCH", body: JSON.stringify(input) }),
  createUpload: async (input: { kind: UploadKind; type: string; size: number }) =>
    remote<{ url: string; fields: Record<string, string>; key: string }>(`${communityPath()}/uploads`, { method: "POST", body: JSON.stringify(input) }),
  updateAvatar: async (key: string) =>
    remote<{ avatarUrl: string }>(`/api/profile/avatar?${communityQuery()}`, { method: "PUT", body: JSON.stringify({ key }) }),
  removeAvatar: async () =>
    remote<{ avatarUrl: null }>(`/api/profile/avatar?${communityQuery()}`, { method: "DELETE" }),
  updateCommunityBanner: async (key: string) =>
    remote<{ bannerUpdatedAt: string }>(`${communityPath()}/banner`, { method: "PUT", body: JSON.stringify({ key }) }),
  removeCommunityBanner: async () =>
    remote<{ bannerUpdatedAt: null }>(`${communityPath()}/banner`, { method: "DELETE" }),
  updateCommunityLogo: async (key: string) =>
    remote<{ logoUpdatedAt: string }>(`${communityPath()}/logo`, { method: "PUT", body: JSON.stringify({ key }) }),
  createInvitationLink: async () =>
    remote<{ token: string; expiresAt: string }>(`${adminPath()}/invitation-link`, { method: "POST" }),
  requestInvitation: async (token: string) =>
    remote<{ status: "member" | "pending" }>(`/api/invitation-links/${encodeURIComponent(token)}`, { method: "POST" }),
  reportPost: async (postId: string, reason: string) =>
    remote(`/api/posts/${encodeURIComponent(postId)}/reports`, { method: "POST", body: JSON.stringify({ reason }) }),
  reportComment: async (commentId: string, reason: string) =>
    remote(`/api/comments/${encodeURIComponent(commentId)}/reports`, { method: "POST", body: JSON.stringify({ reason }) }),
  updatePost: async (postId: string, input: Pick<Post, "title" | "content">) =>
    remote(`/api/posts/${encodeURIComponent(postId)}`, { method: "PATCH", body: JSON.stringify(input) }),
  updateComment: async (commentId: string, content: string) =>
    remote<Comment>(`/api/comments/${encodeURIComponent(commentId)}`, { method: "PATCH", body: JSON.stringify({ content }) }),
  deleteComment: async (commentId: string) => remote<void>(`/api/comments/${encodeURIComponent(commentId)}`, { method: "DELETE" }),
  toggleCommentLike: async (commentId: string) =>
    remote<{ likes: number; liked: boolean }>(`/api/comments/${encodeURIComponent(commentId)}/likes`, { method: "POST" }),
};
