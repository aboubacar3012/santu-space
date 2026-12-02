"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Search } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { MemberCard } from "@/components/members/MemberCard";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import { classroomQueries } from "@/lib/classroom-queries";

export default function ClassroomMembersPage() {
  const { classId } = useParams<{ classId: string }>();
  const [query, setQuery] = useState("");
  const result = useQuery(classroomQueries.members(classId));

  if (result.isPending) {
    return <Loader className="module-list" label={fr.state.loading}><div className="card skeleton-card classroom-skeleton" aria-hidden="true" /></Loader>;
  }
  if (result.isError) {
    return (
      <div role="alert">
        <EmptyState title={fr.state.error} action={<Button onClick={() => void result.refetch()}><AlertCircle size={16} />{fr.actions.retry}</Button>} />
      </div>
    );
  }

  const { teacher, students } = result.data;
  const needle = query.trim().toLocaleLowerCase("fr");
  const filtered = students.filter((member) => member.name.toLocaleLowerCase("fr").includes(needle));

  return (
    <div className="forum-page">
      <Card className="classroom-teacher-card">
        <Avatar member={teacher} size="md" />
        <div>
          <strong>{teacher.name}</strong>
          <small className="forum-muted">{fr.classroom.teacher}</small>
        </div>
      </Card>
      <div className="member-toolbar">
        <label>
          <Search size={17} />
          <span className="sr-only">{fr.members.search}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={fr.members.search} />
        </label>
        <span className="heading-count">{fr.classroom.membersCount.replace("{count}", String(students.length))}</span>
      </div>
      {filtered.length ? (
        <Card>
          <ul className="member-list">
            {filtered.map((member) => <MemberCard key={member.id} member={member} />)}
          </ul>
        </Card>
      ) : (
        <EmptyState title={fr.state.empty} />
      )}
    </div>
  );
}
