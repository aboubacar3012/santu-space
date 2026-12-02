"use client";

import { LogOut, Moon, Settings, Sun, UserRound } from "lucide-react";
import Link from "next/link";
import { useCommunity } from "@/components/community/CommunityContext";
import { Avatar } from "@/components/ui/avatar";
import { fr } from "@/i18n/fr";
import { authClient } from "@/lib/auth-client";
import { useToast } from "@/components/shared/Toast";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/components/providers/Theme";
import { useDismissibleMenu } from "@/components/shared/useDismissibleMenu";

export function UserMenu() {
  const { currentUser } = useCommunity();
  const { showToast } = useToast();
  const router = useRouter();
  const client = useQueryClient();
  const theme = useTheme();
  const { menuRef, onToggle, close } = useDismissibleMenu();
  return (
    <details ref={menuRef} onToggle={onToggle} className="menu user-menu">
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
        <Link href="/profile" onClick={close}>
          <UserRound size={17} />
          {fr.userMenu.profile}
        </Link>
        {currentUser.role === "admin" ? <Link href="/settings" onClick={close}>
          <Settings size={17} />
          {fr.userMenu.settings}
        </Link> : null}
        <button type="button" onClick={() => {
          try {
            localStorage.setItem("santu:theme", theme === "dark" ? "light" : "dark");
            window.dispatchEvent(new Event("santu:theme"));
          } catch { showToast(fr.userMenu.themeError); }
        }}>
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          {theme === "dark" ? fr.userMenu.lightTheme : fr.userMenu.darkTheme}
        </button>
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
