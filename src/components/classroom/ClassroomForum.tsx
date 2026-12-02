"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import { useCommunity } from "@/components/community/CommunityContext";
import { ForumComposer } from "@/components/classroom/ForumComposer";
import { ForumPostCard } from "@/components/classroom/ForumPostCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { SkeletonPost } from "@/components/shared/Skeleton";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { fr } from "@/i18n/fr";
import { classroomApi } from "@/lib/classroom-api";
import { classroomQueries } from "@/lib/classroom-queries";
import type { ForumAttachment, ForumPost } from "@/types/classroom";

function sortPosts(posts: ForumPost[]) {
  return [...posts].sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function ClassroomForum({ classroomId }: { classroomId: string }) {
  const { currentUser } = useCommunity();
  const client = useQueryClient();
  const { showToast } = useToast();
  const query = useQuery(classroomQueries.forum(classroomId));
  const key = classroomQueries.forum(classroomId).queryKey;

  const patch = (postId: string, update: (post: ForumPost) => ForumPost) =>
    client.setQueryData(key, (posts) => posts?.map((post) => (post.id === postId ? update(post) : post)));

  async function publish(draft: { title: string; content: string; attachments: ForumAttachment[] }) {
    const post = await classroomApi.createForumPost(classroomId, currentUser, draft);
    client.setQueryData(key, (posts) => [post, ...(posts ?? [])]);
    showToast(fr.classroom.forum.published);
  }

  // Le like s'affiche tout de suite puis revient en arrière si l'envoi échoue.
  async function like(post: ForumPost) {
    const previous = { liked: post.liked, likes: post.likes };
    patch(post.id, (item) => ({ ...item, liked: !item.liked, likes: item.likes + (item.liked ? -1 : 1) }));
    try {
      const result = await classroomApi.toggleForumLike(post.id);
      patch(post.id, (item) => ({ ...item, ...result }));
    } catch {
      patch(post.id, (item) => ({ ...item, ...previous }));
      showToast(fr.state.error);
    }
  }

  async function likeComment(post: ForumPost, commentId: string) {
    const update = (change: { liked: boolean; likes: number } | ((liked: boolean, likes: number) => { liked: boolean; likes: number })) =>
      patch(post.id, (item) => ({
        ...item,
        comments: item.comments.map((comment) => comment.id === commentId
          ? { ...comment, ...(typeof change === "function" ? change(comment.liked, comment.likes) : change) }
          : comment),
      }));
    const current = post.comments.find((comment) => comment.id === commentId);
    if (!current) return;
    update((liked, likes) => ({ liked: !liked, likes: likes + (liked ? -1 : 1) }));
    try {
      update(await classroomApi.toggleForumCommentLike(post.id, commentId));
    } catch {
      update({ liked: current.liked, likes: current.likes });
      showToast(fr.state.error);
    }
  }

  async function addComment(post: ForumPost, content: string, parentId: string | null) {
    const comment = await classroomApi.addForumComment(post.id, currentUser, content, parentId);
    patch(post.id, (item) => ({ ...item, comments: [...item.comments, comment] }));
  }

  async function report(post: ForumPost, reason: string) {
    await classroomApi.reportForumPost(post.id, reason);
    showToast(fr.classroom.forum.reportSent);
  }

  return (
    <div className="forum-page">
      <ForumComposer user={currentUser} onPublish={publish} />
      {query.isPending ? (
        <Loader className="post-skeleton-list" label={fr.common.loadingPosts}>
          {Array.from({ length: 2 }, (_, index) => <SkeletonPost key={index} />)}
        </Loader>
      ) : query.isError ? (
        <div role="alert">
          <EmptyState
            title={fr.classroom.forum.loadError}
            action={<Button onClick={() => void query.refetch()}><AlertCircle size={16} />{fr.actions.retry}</Button>}
          />
        </div>
      ) : query.data.length ? (
        <div className="post-list">
          {sortPosts(query.data).map((post) => (
            <ForumPostCard
              key={post.id}
              post={post}
              user={currentUser}
              onLike={() => void like(post)}
              onCommentLike={(commentId) => void likeComment(post, commentId)}
              onAddComment={(content, parentId) => addComment(post, content, parentId)}
              onReport={(reason) => report(post, reason)}
            />
          ))}
        </div>
      ) : (
        <EmptyState title={fr.classroom.forum.empty} description={fr.classroom.forum.emptyHint} />
      )}
    </div>
  );
}
