"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queries } from "@/lib/queries";
import { fr } from "@/i18n/fr";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/shared/Loader";
import { useToast } from "@/components/shared/Toast";
import type { CommunityInvitation } from "@/types";

const roleLabels = { ADMIN: fr.members.admin, MODERATOR: fr.members.moderator, MEMBER: fr.members.member };

export function InvitationList() {
  const invitations = useQuery({ ...queries.invitations(), refetchInterval: 30_000, refetchOnWindowFocus: true });
  const client = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const { showToast } = useToast();

  async function respond(invitation: CommunityInvitation, action: "accept" | "decline") {
    setBusy(invitation.id);
    try {
      await api.respondToInvitation(invitation.id, action);
      client.setQueryData(queries.invitations().queryKey, (items) => items?.filter((item) => item.id !== invitation.id));
      await Promise.all([
        client.invalidateQueries({ queryKey: queries.invitations().queryKey }),
        client.invalidateQueries({ queryKey: queries.communities().queryKey }),
      ]);
      showToast(action === "accept" ? fr.invitations.accepted : fr.invitations.declined);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    } finally { setBusy(null); }
  }

  return (
    <section className="invitation-list" aria-label={fr.invitations.title}>
      <h3>{fr.invitations.title}</h3>
      {invitations.isPending ? <Loader /> : invitations.isError && !invitations.data ? (
        <div role="alert">{fr.state.error} <Button variant="secondary" onClick={() => void invitations.refetch()}>{fr.actions.retry}</Button></div>
      ) : invitations.data?.length ? invitations.data.map((invitation) => (
        <div className="invitation-item" key={invitation.id}>
          <strong>{invitation.community.name}</strong>
          <span>{fr.invitations.from} {invitation.inviter.firstName} {invitation.inviter.lastName}</span>
          <span>{fr.invitations.role} : {roleLabels[invitation.role]}</span>
          <div className="admin-list-actions">
            <Button size="sm" disabled={busy !== null} onClick={() => void respond(invitation, "accept")}>{fr.invitations.accept}</Button>
            <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void respond(invitation, "decline")}>{fr.invitations.decline}</Button>
          </div>
        </div>
      )) : <p>{fr.invitations.none}</p>}
    </section>
  );
}
