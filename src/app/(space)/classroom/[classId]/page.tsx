"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Check, ChevronRight, Play } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { Button } from "@/components/ui/button";
import { fr } from "@/i18n/fr";
import { lessonStats, resumeLesson } from "@/lib/classroom-api";
import { classroomQueries } from "@/lib/classroom-queries";

export default function ClassroomCoursesPage() {
  const { classId } = useParams<{ classId: string }>();
  const modules = useQuery(classroomQueries.modules(classId));
  const completed = useQuery(classroomQueries.completed());

  if (modules.isPending) {
    return (
      <Loader className="module-list" label={fr.state.loading}>
        {Array.from({ length: 2 }, (_, index) => <div key={index} className="card skeleton-card classroom-skeleton short" aria-hidden="true" />)}
      </Loader>
    );
  }
  if (modules.isError) {
    return (
      <div role="alert">
        <EmptyState title={fr.state.error} action={<Button onClick={() => void modules.refetch()}><AlertCircle size={16} />{fr.actions.retry}</Button>} />
      </div>
    );
  }
  if (!modules.data.length) return <EmptyState title={fr.classroom.noModules} />;

  const done = completed.data ?? [];
  const next = resumeLesson(modules.data, done).lesson;

  return (
    <div className="module-list">
      {modules.data.map((item, index) => {
        const stats = lessonStats(item.lessons.map((lesson) => lesson.id), done);
        return (
          <details key={item.id} className="card module-card" open={index === 0}>
            <summary>
              <span className={`module-index ${stats.percent === 100 ? "done" : ""}`} aria-hidden="true">
                {stats.percent === 100 ? <Check size={16} /> : index + 1}
              </span>
              <span className="module-title">
                <strong>{item.title}</strong>
                <small>{item.lessons.length} {fr.classroom.lessons} · {stats.done}/{stats.total} {fr.classroom.completed}</small>
              </span>
              <ChevronRight size={18} className="module-chevron" aria-hidden="true" />
            </summary>
            <div className="progress module-progress" role="progressbar" aria-label={item.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent}>
              <i style={{ width: `${stats.percent}%` }} />
            </div>
            <p className="module-description">{item.description}</p>
            <ol className="lesson-list">
              {item.lessons.map((lesson) => {
                const finished = done.includes(lesson.id);
                const upNext = lesson.id === next?.id && !finished;
                return (
                  <li key={lesson.id}>
                    <Link href={`/classroom/${classId}/lessons/${lesson.id}`} className={upNext ? "current" : undefined}>
                      <span className={`lesson-state ${finished ? "done" : ""}`} aria-hidden="true">
                        {finished ? <Check size={14} /> : <Play size={12} fill="currentColor" />}
                      </span>
                      <span className="lesson-name">
                        <strong>{lesson.title}</strong>
                        <small>{lesson.durationMin} {fr.classroom.minutes}{finished ? ` · ${fr.classroom.done}` : ""}</small>
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}
    </div>
  );
}
