"use client";

import { Bell, MessageCircle } from "lucide-react";
import { Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { Loader } from "@/components/shared/Loader";
import { fr } from "@/i18n/fr";
import { CommunityBrand } from "@/components/community/CommunityBrand";
import { SearchBar } from "@/components/search/SearchBar";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { UserMenu } from "@/components/account/UserMenu";
import { TabsNav } from "@/components/layout/TabsNav";

export function AppHeader() {
  const notifications = useQuery({ ...queries.notifications(), refetchInterval: 30_000, refetchOnWindowFocus: true });

  return (
    <header className="app-header">
      <div className="header-main">
        <CommunityBrand />
        <SearchBar />
        <div className="header-actions">
          <button
            type="button"
            className="icon-button messages-disabled"
            disabled
            aria-label={fr.messages}
          >
            <MessageCircle size={20} />
            <span>{fr.community.soon}</span>
          </button>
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
        </div>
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
