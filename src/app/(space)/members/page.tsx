"use client";

import { Search, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCommunity } from "@/components/community/CommunityContext";
import { fr } from "@/i18n/fr";
import type { MemberRole } from "@/types";
import { MemberCard } from "@/components/members/MemberCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";

export default function MembersPage() {
  const { community, members } = useCommunity();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<"all" | MemberRole>("all");
  useEffect(() => {
    const scroll = () => {
      if (window.location.hash.startsWith("#member-"))
        document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    };
    scroll();
    window.addEventListener("hashchange", scroll);
    return () => window.removeEventListener("hashchange", scroll);
  }, []);

  const filtered = useMemo(
    () =>
      members.filter(
        (member) =>
          (role === "all" || member.role === role) &&
          member.name.toLowerCase().includes(query.toLowerCase().trim()),
      ),
    [members, query, role],
  );

  return (
    <section className="members-page">
      <div className="standard-page-heading">
        <div className="page-icon">
          <Users size={23} />
        </div>
        <div>
          <p className="eyebrow">{community.name}</p>
          <h1>{fr.members.title}</h1>
          <p>{fr.members.subtitle}</p>
        </div>
        <span className="heading-count">{members.length}</span>
      </div>
      <div className="member-toolbar">
        <label>
          <Search size={17} />
          <span className="sr-only">{fr.members.search}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={fr.members.search}
          />
        </label>
        <select
          aria-label={fr.members.role}
          value={role}
          onChange={(event) => setRole(event.target.value as "all" | MemberRole)}
        >
          <option value="all">{fr.members.allRoles}</option>
          <option value="admin">{fr.members.admin}</option>
          <option value="moderator">{fr.members.moderator}</option>
          <option value="member">{fr.members.member}</option>
        </select>
      </div>
      {filtered.length ? (
        <Card>
          <ul className="member-list">
            {filtered.map((member) => (
              <MemberCard key={member.id} member={member} />
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState title={fr.state.empty} />
      )}
    </section>
  );
}
