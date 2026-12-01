"use client";

import { LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useCommunity } from "@/components/CommunityContext";
import { Avatar } from "@/components/ui/avatar";
import { fr } from "@/i18n/fr";
import { authClient } from "@/lib/auth-client";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

export function UserMenu() {
  const { currentUser } = useCommunity();
  const { showToast } = useToast();
  const router = useRouter();
  const client = useQueryClient();
  return (
    <details className="menu user-menu">
      <summary className="avatar-button" aria-label={fr.actions.openMenu}>
        <Avatar member={currentUser} />
      </summary>
      <div className="menu-popover user-popover">
        <div className="user-summary">
          <Avatar member={currentUser} />
          <span>
            <strong>{currentUser.name}</strong>
            <small>{fr.userMenu.signedInAs}</small>
          </span>
        </div>
        <Link href="/profile">
          <UserRound size={17} />
          {fr.userMenu.profile}
        </Link>
        <Link href="/settings">
          <Settings size={17} />
          {fr.userMenu.settings}
        </Link>
        <button type="button" className="danger-text" onClick={() => {
          void authClient.signOut().then(({ error }) => {
            if (error) showToast(fr.state.error);
            else { client.clear(); router.replace("/auth"); router.refresh(); }
          }).catch(() => showToast(fr.state.error));
        }}>
          <LogOut size={17} />
          {fr.actions.logout}
        </button>
      </div>
    </details>
  );
}
