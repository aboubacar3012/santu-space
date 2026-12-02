"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { Button } from "@/components/ui/button";

export function InvitationLanding({ token, communityName }: { token: string; communityName: string }) {
  const [status, setStatus] = useState<"member" | "pending" | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function requestJoin() {
    setLoading(true);
    setError("");
    try {
      const result = await api.requestInvitation(token);
      setStatus(result.status);
    } catch (error) {
      setError(error instanceof Error ? error.message : fr.state.error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="eyebrow">{fr.invitations.joinTitle}</p>
        <h1>{communityName}</h1>
        {status ? (
          <p role="status">{status === "pending" ? fr.invitations.requestSent : fr.invitations.alreadyMember}</p>
        ) : (
          <>
            <p>{fr.invitations.joinDescription}</p>
            <Button disabled={loading} onClick={() => void requestJoin()}>
              {loading ? fr.auth.loading : fr.invitations.requestJoin}
            </Button>
          </>
        )}
        {error ? <p className="auth-error" role="alert">{error}</p> : null}
        <p><Link href="/">{fr.invitations.home}</Link></p>
      </section>
    </main>
  );
}
