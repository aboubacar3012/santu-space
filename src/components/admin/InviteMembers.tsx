"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import type { AdminMember, Invitee } from "@/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/shared/Toast";

export function InviteMembers() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Invitee[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(false);
  const { showToast } = useToast();

  async function search(event: FormEvent) {
    event.preventDefault();
    setSearching(true);
    setError(false);
    try { setResults(await api.searchInvitees(query.trim())); }
    catch { setResults(null); setError(true); }
    finally { setSearching(false); }
  }

  return (
    <Card className="settings-card admin-list">
      <h2>{fr.invitations.searchTitle}</h2>
      <form className="settings-form" onSubmit={(event) => void search(event)}>
        <label>
          {fr.invitations.searchLabel}
          <input value={query} onChange={(event) => setQuery(event.target.value)} minLength={2} maxLength={100} required />
        </label>
        <Button type="submit" disabled={searching || query.trim().length < 2}>{fr.invitations.search}</Button>
      </form>
      {error ? <p role="alert">{fr.state.error}</p> : null}
      {results?.length ? (
        <ul>{results.map((person) => (
          <InviteeRow key={person.id} person={person} onSent={() => {
            setResults((items) => items?.filter((item) => item.id !== person.id) ?? null);
            showToast(fr.invitations.sent);
          }} />
        ))}</ul>
      ) : results ? <p>{fr.invitations.noResults}</p> : null}
    </Card>
  );
}

function InviteeRow({ person, onSent }: { person: Invitee; onSent: () => void }) {
  const [role, setRole] = useState<AdminMember["role"]>("MEMBER");
  const [sending, setSending] = useState(false);
  const { showToast } = useToast();
  const name = `${person.firstName} ${person.lastName}`.trim();

  async function invite() {
    setSending(true);
    try {
      await api.inviteMember(person.id, role);
      onSent();
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    } finally { setSending(false); }
  }

  return (
    <li className="admin-list-row">
      <div className="admin-list-copy">
        <strong>{name}</strong>
        <small>{fr.members.joined} {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(person.joinedAt))}</small>
        {person.bio ? <small>{person.bio}</small> : null}
        {person.email ? <small>{person.email}</small> : null}
      </div>
      <div className="admin-list-actions">
        <select aria-label={`${fr.invitations.role} : ${name}`} value={role} disabled={sending} onChange={(event) => {
          const value = event.target.value;
          if (value === "MEMBER" || value === "MODERATOR" || value === "ADMIN") setRole(value);
        }}>
          <option value="MEMBER">{fr.members.member}</option>
          <option value="MODERATOR">{fr.members.moderator}</option>
          <option value="ADMIN">{fr.members.admin}</option>
        </select>
        <Button disabled={sending} aria-label={`${fr.invitations.invite} : ${name}`} onClick={() => void invite()}>{fr.invitations.invite}</Button>
      </div>
    </li>
  );
}
