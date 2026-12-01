"use client";

import { Bell, Home, MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { Loader } from "@/components/shared/Loader";
import { Upcoming } from "@/components/shared/Upcoming";
import { fr } from "@/i18n/fr";
import { CommunityBrand } from "@/components/community/CommunityBrand";
import { SearchBar } from "@/components/search/SearchBar";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserMenu } from "@/components/account/UserMenu";
import { TabsNav } from "@/components/layout/TabsNav";

function MobileHomeLink() {
  const pathname = usePathname();
  const active = pathname === "/" || pathname.startsWith("/posts");

  return (
    <Link
      href="/"
      className="icon-button mobile-home"
      aria-label={fr.community.tabs.community}
      aria-current={active ? "page" : undefined}
    >
      <Home size={21} aria-hidden="true" />
    </Link>
  );
}

export function AppHeader() {
  const notifications = useQuery({ ...queries.notifications(), refetchInterval: 30_000, refetchOnWindowFocus: true });

  return (
    <header className="app-header">
      <div className="header-main">
        <CommunityBrand />
        <SearchBar />
        <nav className={`header-actions${process.env.NODE_ENV === "production" ? " header-actions-production" : ""}`} aria-label={fr.common.quickNavigation}>
          <Suspense fallback={null}><MobileHomeLink /></Suspense>
          <Upcoming><button
            type="button"
            className="icon-button messages-disabled"
            disabled
            aria-label={`${fr.messages} — ${fr.community.soon}`}
          >
            <MessageCircle size={20} />
            <span>{fr.community.soon}</span>
          </button></Upcoming>
          {notifications.data ? (
            <NotificationBell items={notifications.data} />
          ) : notifications.isError ? (
            <span role="alert" title={fr.state.error}><Bell size={20} /></span>
          ) : (
            <Loader className="icon-button skeleton-notification">
              <Bell size={20} />
            </Loader>
          )}
          <UserMenu />
        </nav>
      </div>
      <div className="header-tabs">
        <Suspense
          fallback={<nav className="tabs-nav tabs-loading" aria-label={fr.state.loading} />}
        >
          <TabsNav />
        </Suspense>
      </div>
    </header>
  );
}
