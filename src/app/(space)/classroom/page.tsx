"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, GraduationCap } from "lucide-react";
import { ClassroomCard } from "@/components/classroom/ClassroomCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { Button } from "@/components/ui/button";
import { fr } from "@/i18n/fr";
import { lessonStats } from "@/lib/classroom-api";
import { classroomQueries } from "@/lib/classroom-queries";
import "@/components/classroom/classroom.css";

export default function ClassroomsPage() {
  const classrooms = useQuery(classroomQueries.list());
  const allModules = useQuery(classroomQueries.allModules());
  const completed = useQuery(classroomQueries.completed());
  const loading = classrooms.isPending || allModules.isPending;
  const failed = classrooms.isError || allModules.isError;

  return (
    <section className="classroom-page">
      <div className="standard-page-heading">
        <div className="page-icon"><GraduationCap size={23} /></div>
        <div>
          <p className="eyebrow">{fr.community.tabs.classroom}</p>
          <h1>{fr.classroom.title}</h1>
          <p>{fr.classroom.subtitle}</p>
        </div>
      </div>
      {loading ? (
        <Loader className="classroom-grid" label={fr.state.loading}>
          {Array.from({ length: 3 }, (_, index) => <div key={index} className="card skeleton-card classroom-skeleton" aria-hidden="true" />)}
        </Loader>
      ) : failed ? (
        <div role="alert">
          <EmptyState
            title={fr.state.error}
            action={<Button onClick={() => { void classrooms.refetch(); void allModules.refetch(); }}><AlertCircle size={16} />{fr.actions.retry}</Button>}
          />
        </div>
      ) : classrooms.data?.length ? (
        <div className="classroom-grid">
          {classrooms.data.map((classroom) => {
            const ids = classroom.moduleIds.flatMap((id) => (allModules.data ?? []).find((item) => item.id === id)?.lessons.map((lesson) => lesson.id) ?? []);
            return <ClassroomCard key={classroom.id} classroom={classroom} lessonCount={ids.length} percent={lessonStats(ids, completed.data ?? []).percent} />;
          })}
        </div>
      ) : (
        <EmptyState title={fr.classroom.empty} description={fr.classroom.emptyHint} />
      )}
    </section>
  );
}
