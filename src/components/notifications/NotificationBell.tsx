"use client";

import Link from "next/link";
import { Bell, Heart, MessageCircle, AtSign } from "lucide-react";
import { type MouseEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { useCommunity } from "@/components/community/CommunityContext";
import { relativeTime } from "@/lib/utils";
import { focusPost } from "@/lib/focus-post";
import type { AppNotification } from "@/types";
import { useToast } from "@/components/shared/Toast";
import { useDismissibleMenu } from "@/components/shared/useDismissibleMenu";
import { InvitationList } from "@/components/community/InvitationList";

const icons = { reply: MessageCircle, mention: AtSign, like: Heart };

export function NotificationBell({ items, error = false }: { items: AppNotification[]; error?: boolean }) {
  const { members } = useCommunity();
  const client = useQueryClient();
  const setItems = (next: AppNotification[]) => {
    void client.cancelQueries({ queryKey: queries.notifications().queryKey });
    client.setQueryData(queries.notifications().queryKey, next);
    void client.invalidateQueries({ queryKey: queries.notifications().queryKey });
  };
  const { menuRef, onToggle, close } = useDismissibleMenu();
  const router = useRouter();
  const { showToast } = useToast();
  const invitations = useQuery({ ...queries.invitations(), refetchInterval: 30_000, refetchOnWindowFocus: true });
  const unread = items.filter((item) => !item.read).length;
  const badge = unread + (invitations.data?.length ?? 0);

  async function markAllRead() {
    try { setItems(await api.markNotificationsRead()); }
    catch { showToast(fr.state.error); }
  }

  // Mène au post dans le fil (sans ouvrir de nouvelle page) et ouvre ses commentaires si besoin
  function open(event: MouseEvent, item: AppNotification) {
    event.preventDefault();
    close();
    void api.markNotificationRead(item.id).then(setItems).catch(() => showToast(fr.state.error));
    if (item.postId) {
      focusPost.request(item.postId, item.type !== "like" || item.message === fr.notifications.likedComment);
      if (window.location.pathname !== "/") router.push("/");
    }
  }

  return (
    <details ref={menuRef} onToggle={onToggle} className="menu notification-menu">
      <summary
        className="icon-button"
        aria-label={`${fr.notifications.title}, ${unread} ${fr.notifications.unread}, ${invitations.data?.length ?? 0} ${fr.invitations.title}`}
      >
        <Bell size={20} aria-hidden="true" />
        {badge ? <span className="notification-badge">{badge}</span> : null}
      </summary>
      <div className="menu-popover notification-popover">
        <div className="popover-heading">
          <div>
            <p className="eyebrow">{fr.notifications.title}</p>
            <h2>{unread ? `${unread} ${fr.notifications.unread}` : fr.notifications.allRead}</h2>
          </div>
          <button type="button" onClick={markAllRead}>
            {fr.actions.markAllRead}
          </button>
        </div>
        <div className="notification-list">
          <InvitationList />
          {error ? <p role="alert">{fr.state.error}</p> : null}
          {items.map((item) => {
            const actor = members.find((member) => member.id === item.actorId);
            const Icon = icons[item.type];
            return (
              <Link
                key={item.id}
                href="/"
                onClick={(event) => open(event, item)}
                className={item.read ? "" : "is-unread"}
              >
                <span className={`notification-icon notification-${item.type}`}>
                  <Icon size={16} />
                </span>
                <span>
                  <strong>{actor?.name ?? fr.post.anonymous}</strong> {item.message}
                  <small>{relativeTime(item.createdAt)}</small>
                </span>
                {!item.read ? <i aria-label={fr.notifications.unread} /> : null}
              </Link>
            );
          })}
          {!items.length && !error ? <p>{fr.notifications.empty}</p> : null}
        </div>
      </div>
    </details>
  );
}
