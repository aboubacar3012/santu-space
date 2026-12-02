"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { queries } from "@/lib/queries";
import { fr } from "@/i18n/fr";
import type { Category, Community, Member } from "@/types";
import { Loader } from "@/components/shared/Loader";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { useToast } from "@/components/shared/Toast";
import { InvitationList } from "@/components/community/InvitationList";

type CommunityData = {
  community: Community;
  members: Member[];
  categories: Category[];
  currentUser: Member;
  communities: { id: string; name: string }[];
  selectCommunity: (id: string) => void;
  updateCurrentUser: (member: Member) => void;
  updateCommunity: (community: Partial<Pick<Community, "name" | "description" | "logoUpdatedAt" | "bannerUpdatedAt">>) => void;
};

const Context = createContext<CommunityData | null>(null);

function subscribeCommunity(callback: () => void) {
  window.addEventListener("santu:community", callback);
  return () => window.removeEventListener("santu:community", callback);
}

function selectedCommunity() {
  try { return sessionStorage.getItem("santu:community") || process.env.NEXT_PUBLIC_COMMUNITY_ID || ""; }
  catch { return "!"; }
}

export function CommunityProvider({ children }: { children: ReactNode }) {
  const listQuery = useQuery({
    ...queries.communities(),
    refetchInterval: (query) => query.state.data?.length === 0 ? 10_000 : false,
    refetchOnWindowFocus: true,
  });
  const selected = useSyncExternalStore(subscribeCommunity, selectedCommunity, () => "");
  const communities = listQuery.data;
  const client = useQueryClient();
  const router = useRouter();
  const { showToast } = useToast();

  if (selected === "!" || listQuery.isError) return <div role="alert">{fr.state.error}</div>;
  if (!communities) return <Loader className="page-loader" />;
  if (!communities.length) return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>{fr.community.accessPendingTitle}</h1>
        <p>{fr.community.accessPendingDescription}</p>
        <InvitationList />
        <Button variant="secondary" onClick={() => void listQuery.refetch()}>{fr.actions.retry}</Button>
        <Button variant="ghost" onClick={() => {
          void authClient.signOut().then(({ error }) => {
            if (error) throw error;
            client.clear();
            router.replace("/auth");
            router.refresh();
          }).catch(() => showToast(fr.state.error));
        }}>{fr.actions.logout}</Button>
      </section>
    </main>
  );
  function selectCommunity(id: string) {
    if (!communities?.some((item) => item.id === id)) throw new Error(fr.state.error);
    sessionStorage.setItem("santu:community", id);
    client.clear();
    window.dispatchEvent(new Event("santu:community"));
    router.push("/");
    router.refresh();
  }
  if (!communities.some((item) => item.id === selected)) {
    return <div role="alert">{fr.community.chooseSpace}{communities.map((item) =>
      <Button key={item.id} onClick={() => selectCommunity(item.id)}>{item.name}</Button>,
    )}</div>;
  }

  return <CommunityScope key={selected} communities={communities} selectCommunity={selectCommunity}>{children}</CommunityScope>;
}

function CommunityScope({ children, communities, selectCommunity }: {
  children: ReactNode;
  communities: { id: string; name: string }[];
  selectCommunity: (id: string) => void;
}) {
  const client = useQueryClient();
  const communityQuery = useQuery({ ...queries.community(), refetchInterval: 60_000 });
  const profileQuery = useQuery(queries.profile());
  const community = communityQuery.data;
  const currentUser = profileQuery.data;
  if ((!community && communityQuery.isError) || (!currentUser && profileQuery.isError)) {
    return (
      <div role="alert">
        {fr.state.error}
        <Button onClick={() => {
          void communityQuery.refetch();
          void profileQuery.refetch();
        }}>
          {fr.actions.retry}
        </Button>
      </div>
    );
  }
  if (!community || !currentUser) return <Loader className="page-loader" />;
  return (
    <Context.Provider value={{
      community,
      currentUser,
      members: community.members,
      categories: community.categories,
      communities,
      selectCommunity,
      updateCurrentUser: (member) => {
        void client.cancelQueries({ queryKey: queries.profile().queryKey });
        void client.cancelQueries({ queryKey: queries.community().queryKey });
        client.setQueryData(queries.profile().queryKey, member);
        client.setQueryData(queries.community().queryKey, (current) => current && ({
          ...current,
          members: current.members.map((item) => item.id === member.id ? {
            ...member,
            email: member.showEmail ? member.email : undefined,
            phone: member.showPhone ? member.phone : undefined,
          } : item),
        }));
      },
      updateCommunity: (changes) => {
        void client.cancelQueries({ queryKey: queries.community().queryKey });
        client.setQueryData(queries.community().queryKey, (current) => current && ({ ...current, ...changes }));
      },
    }}>
      {children}
    </Context.Provider>
  );
}

export function useCommunity() {
  const data = useContext(Context);
  if (!data) throw new Error("CommunityProvider manquant.");
  return data;
}
