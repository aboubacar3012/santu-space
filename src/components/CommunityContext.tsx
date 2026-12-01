"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queries } from "@/lib/queries";
import { fr } from "@/i18n/fr";
import type { Category, Community, Member } from "@/types";
import { Loader } from "@/components/Loader";
import { Button } from "@/components/ui/button";

type CommunityData = {
  community: Community;
  members: Member[];
  categories: Category[];
  currentUser: Member;
  updateCurrentUser: (member: Member) => void;
  updateCommunity: (community: Pick<Community, "name" | "description">) => void;
};

const Context = createContext<CommunityData | null>(null);

export function CommunityProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const communityQuery = useQuery(queries.community());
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
  if (!community || !currentUser) return <Loader />;
  return (
    <Context.Provider value={{
      community,
      currentUser,
      members: community.members,
      categories: community.categories,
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
