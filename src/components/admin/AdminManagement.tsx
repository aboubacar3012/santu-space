"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queries } from "@/lib/queries";
import { fr } from "@/i18n/fr";
import type { AdminComment, AdminMember, AdminPage, AdminPost } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader } from "@/components/shared/Loader";
import { useToast } from "@/components/shared/Toast";
import { InviteMembers } from "@/components/admin/InviteMembers";

function AdminList<T>({ id, title, page, setPage, query, empty, renderItem }: {
  id: string;
  title: string;
  page: number;
  setPage: (page: number) => void;
  query: UseQueryResult<AdminPage<T>, Error>;
  empty: string;
  renderItem: (item: T) => ReactNode;
}) {
  return (
    <Card id={id} className="settings-card admin-list">
      <h2>{title}</h2>
      {query.isPending ? <Loader /> : query.isError && !query.data ? (
        <div role="alert">{fr.state.error} <Button variant="secondary" onClick={() => void query.refetch()}>{fr.actions.retry}</Button></div>
      ) : query.data?.items.length ? (
        <ul>{query.data.items.map(renderItem)}</ul>
      ) : <p>{empty}</p>}
      <nav className="admin-pagination" aria-label={`${title} : ${fr.admin.page} ${page}`}>
        <Button variant="secondary" disabled={page === 1 || query.isFetching} onClick={() => setPage(page - 1)}>{fr.admin.previous}</Button>
        <span>{fr.admin.page} {page}</span>
        <Button variant="secondary" disabled={!query.data?.hasMore || query.isFetching} onClick={() => setPage(page + 1)}>{fr.admin.next}</Button>
      </nav>
    </Card>
  );
}

export function AdminManagement({ currentUserId, section }: { currentUserId: string; section: "members" | "content" }) {
  const [memberPage, setMemberPage] = useState(1);
  const [postPage, setPostPage] = useState(1);
  const [commentPage, setCommentPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const { showToast } = useToast();
  const members = useQuery({ ...queries.adminMembers(memberPage), enabled: section === "members", refetchInterval: 30_000 });
  const posts = useQuery({ ...queries.adminPosts(postPage), enabled: section === "content" });
  const comments = useQuery({ ...queries.adminComments(commentPage), enabled: section === "content" });

  async function mutate(action: () => Promise<void>, keys: string[][], message: string) {
    setBusy(true);
    try {
      await action();
      await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    } finally {
      setBusy(false);
    }
  }

  const memberKeys = [["admin", "members"], ["community"], ["communities"]];
  const postKeys = [["admin", "posts"], ["admin", "comments"], ["posts"], ["post"], ["comments"], ["community"], ["reports"]];
  const commentKeys = [["admin", "comments"], ["admin", "posts"], ["comments"], ["posts"], ["post"], ["reports"]];

  function member(item: AdminMember) {
    const name = `${item.user.firstName} ${item.user.lastName}`.trim();
    const own = item.userId === currentUserId;
    return (
      <li key={item.userId} className="admin-list-row">
        <div className="admin-list-copy">
          <strong>{name}</strong>
          <small>{item.user.email}</small>
          {!item.approved ? <small>{fr.admin.waiting}</small> : null}
          {!item.user.isActive ? <small>{fr.admin.inactive}</small> : null}
        </div>
        <div className="admin-list-actions">
          {!item.approved ? (
            <Button variant="secondary" disabled={busy || !item.user.isActive} aria-label={`${fr.admin.approve} : ${name}`} onClick={() => void mutate(
              () => api.updateAdminMember(item.userId, { action: "approve" }), memberKeys, fr.admin.saved,
            )}>{fr.admin.approve}</Button>
          ) : (
            <select
              aria-label={`${fr.admin.role} : ${name}`}
              value={item.role}
              disabled={busy || own}
              onChange={(event) => {
                const role = event.target.value;
                if (role !== "ADMIN" && role !== "MODERATOR" && role !== "MEMBER") return;
                void mutate(() => api.updateAdminMember(item.userId, { action: "role", role }), memberKeys, fr.admin.saved);
              }}
            >
              <option value="MEMBER">{fr.members.member}</option>
              <option value="MODERATOR">{fr.members.moderator}</option>
              <option value="ADMIN">{fr.members.admin}</option>
            </select>
          )}
          <Button variant="danger" disabled={busy || own} aria-label={`${fr.admin.remove} : ${name}`} onClick={() => {
            if (window.confirm(fr.admin.confirmMember)) void mutate(() => api.removeAdminMember(item.userId), memberKeys, fr.admin.deleted);
          }}>{fr.admin.remove}</Button>
        </div>
      </li>
    );
  }

  function post(item: AdminPost) {
    return (
      <li key={item.id} className="admin-list-row">
        <div className="admin-list-copy">
          <Link href={`/posts/${item.id}`}><strong>{item.title}</strong></Link>
          <small>{item.author.firstName} {item.author.lastName} · {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(item.createdAt))}</small>
          {!item._count.reports ? <small>{fr.admin.reportRequired}</small> : null}
        </div>
        <Button variant="danger" disabled={busy || !item._count.reports} aria-label={`${fr.actions.delete} : ${item.title}`} onClick={() => {
          if (window.confirm(fr.admin.confirmPost)) void mutate(() => api.deletePost(item.id), postKeys, fr.admin.deleted);
        }}>{fr.actions.delete}</Button>
      </li>
    );
  }

  function comment(item: AdminComment) {
    return (
      <li key={item.id} className="admin-list-row">
        <div className="admin-list-copy">
          <Link href={`/posts/${item.postId}#comment-${item.id}`} className="admin-comment-content">{item.content}</Link>
          <small>{item.author.firstName} {item.author.lastName} · {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(item.createdAt))}</small>
          {!item._count.reports ? <small>{fr.admin.reportRequired}</small> : null}
        </div>
        <Button variant="danger" disabled={busy || !item._count.reports} aria-label={`${fr.actions.delete} : ${item.author.firstName} ${item.author.lastName}`} onClick={() => {
          if (window.confirm(fr.admin.confirmComment)) void mutate(() => api.deleteComment(item.id), commentKeys, fr.admin.deleted);
        }}>{fr.actions.delete}</Button>
      </li>
    );
  }

  return (
    <>
      {section === "members" ? (
        <>
          <AdminList id="admin-members" title={fr.admin.members} page={memberPage} setPage={setMemberPage} query={members} empty={fr.admin.noMembers} renderItem={member} />
          <InviteMembers />
        </>
      ) : (
        <>
          <AdminList id="admin-posts" title={fr.admin.posts} page={postPage} setPage={setPostPage} query={posts} empty={fr.admin.noPosts} renderItem={post} />
          <AdminList id="admin-comments" title={fr.admin.comments} page={commentPage} setPage={setCommentPage} query={comments} empty={fr.admin.noComments} renderItem={comment} />
        </>
      )}
    </>
  );
}
