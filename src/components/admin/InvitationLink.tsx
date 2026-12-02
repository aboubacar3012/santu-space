"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/Toast";

export function InvitationLink() {
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  async function generate() {
    setLoading(true);
    setLink(null);
    try {
      const result = await api.createInvitationLink();
      setLink({ url: `${window.location.origin}/invite/${result.token}`, expiresAt: result.expiresAt });
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      showToast(fr.invitations.linkCopied);
    } catch {
      showToast(fr.state.error);
    }
  }

  return (
    <section className="invitation-link-settings">
      <h3>{fr.invitations.linkTitle}</h3>
      <p>{fr.invitations.linkDescription}</p>
      <p>{fr.invitations.linkReplace}</p>
      {link ? (
        <>
          <label htmlFor="community-invitation-link">{fr.invitations.linkTitle}</label>
          <div className="invitation-link-controls">
            <input id="community-invitation-link" readOnly value={link.url} onFocus={(event) => event.currentTarget.select()} />
            <Button variant="secondary" onClick={() => void copy()}>{fr.invitations.copyLink}</Button>
          </div>
          <small>{fr.invitations.linkExpires} {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" }).format(new Date(link.expiresAt))}</small>
        </>
      ) : null}
      <Button variant="secondary" disabled={loading} onClick={() => void generate()}>
        {loading ? fr.auth.loading : link ? fr.invitations.regenerateLink : fr.invitations.generateLink}
      </Button>
    </section>
  );
}
