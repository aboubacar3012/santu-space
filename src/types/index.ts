export type MemberRole = "admin" | "moderator" | "member";

export type Member = {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  showEmail: boolean;
  showPhone: boolean;
  role: MemberRole;
  joinedAt: string;
  initials: string;
  color: string;
  avatarUrl?: string;
  online: boolean;
  posts: number;
  bio: string;
};

export type Author = Pick<Member, "id" | "name" | "initials" | "color" | "online"> & { avatarUrl?: string } & {
  role?: MemberRole;
};

export type Category = {
  id: string;
  name: string;
  color: string;
  order: number;
};

export type Community = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  city: string;
  bannerLabel: string;
  logoUpdatedAt?: string | null;
  bannerUpdatedAt?: string | null;
  rules: string[];
  memberCount: number;
  onlineCount: number;
  adminCount: number;
};

export type DeliveryStatus = "idle" | "sending" | "failed";

export type Comment = {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
  parentId: string | null;
  likes: number;
  hasPendingReport?: boolean;
  status?: DeliveryStatus;
};

export type PostAttachment = { name: string; size: number; type: string; key?: string };

export type Post = {
  id: string;
  authorId: string;
  categoryId: string;
  title: string;
  content: string;
  excerpt: string;
  createdAt: string;
  likes: number;
  liked: boolean;
  commentCount: number;
  pinned: boolean;
  hasPendingReport?: boolean;
  lastCommenterId?: string;
  attachment?: PostAttachment;
  status?: DeliveryStatus;
};

export type AppNotification = {
  id: string;
  type: "reply" | "mention" | "like";
  actorId: string;
  postId: string | null;
  message: string;
  createdAt: string;
  read: boolean;
};

export type Report = {
  id: string;
  postId: string;
  commentId: string | null;
  reason: string;
  createdAt: string;
  status: "pending" | "reviewed";
};

export type SortMode = "recent" | "popular" | "pinned";

export type AdminMember = {
  userId: string;
  role: "ADMIN" | "MODERATOR" | "MEMBER";
  approved: boolean;
  joinedAt: string;
  user: { firstName: string; lastName: string; email: string; isActive: boolean };
};

export type AdminPost = {
  id: string;
  title: string;
  createdAt: string;
  author: { firstName: string; lastName: string };
  _count: { reports: number };
};

export type AdminComment = {
  id: string;
  postId: string;
  content: string;
  createdAt: string;
  author: { firstName: string; lastName: string };
  _count: { reports: number };
};

export type AdminPage<T> = { items: T[]; hasMore: boolean };

export type Invitee = { id: string; firstName: string; lastName: string; bio: string | null; email: string | null; joinedAt: string };
export type CommunityInvitation = {
  id: string;
  role: AdminMember["role"];
  createdAt: string;
  community: { id: string; name: string };
  inviter: { firstName: string; lastName: string };
};
