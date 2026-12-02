import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Post } from "@/types";

export const queries = {
  communities: () => queryOptions({ queryKey: ["communities"] as const, queryFn: api.getCommunities }),
  community: () => queryOptions({ queryKey: ["community"] as const, queryFn: api.getCommunity }),
  profile: () => queryOptions({ queryKey: ["profile"] as const, queryFn: api.getCurrentUser }),
  posts: (userId: string) => queryOptions({ queryKey: ["posts", userId] as const, queryFn: () => api.getPosts(userId) }),
  post: (postId: string, userId: string) => queryOptions({ queryKey: ["post", postId, userId] as const, queryFn: () => api.getPost(postId, userId) }),
  comments: (postId: string) => queryOptions({ queryKey: ["comments", postId] as const, queryFn: () => api.getComments(postId) }),
  notifications: () => queryOptions({ queryKey: ["notifications"] as const, queryFn: api.getNotifications }),
  invitations: () => queryOptions({ queryKey: ["invitations"] as const, queryFn: api.getInvitations }),
  reports: () => queryOptions({ queryKey: ["reports"] as const, queryFn: api.getReports }),
  adminMembers: (page: number) => queryOptions({ queryKey: ["admin", "members", page] as const, queryFn: () => api.getAdminMembers(page) }),
  adminPosts: (page: number) => queryOptions({ queryKey: ["admin", "posts", page] as const, queryFn: () => api.getAdminPosts(page) }),
  adminComments: (page: number) => queryOptions({ queryKey: ["admin", "comments", page] as const, queryFn: () => api.getAdminComments(page) }),
};

export function updatePostCaches(client: QueryClient, userId: string, postId: string, update: (post: Post) => Post) {
  void client.cancelQueries({ queryKey: queries.posts(userId).queryKey });
  void client.cancelQueries({ queryKey: queries.post(postId, userId).queryKey });
  client.setQueryData(queries.posts(userId).queryKey, (items) =>
    items?.map((item) => item.id === postId ? update(item) : item));
  client.setQueryData(queries.post(postId, userId).queryKey, (item) => item ? update(item) : item);
}
