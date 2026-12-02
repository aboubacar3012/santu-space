import Link from "next/link";
import { Check, Play } from "lucide-react";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import type { CourseModule } from "@/types/classroom";

export function CourseOutline({ classroomId, modules, completed, currentId }: {
  classroomId: string;
  modules: CourseModule[];
  completed: string[];
  currentId: string;
}) {
  return (
    <Card className="outline-card">
      <h2>{fr.classroom.outline}</h2>
      {modules.map((item) => (
        <section key={item.id}>
          <h3>{item.title}</h3>
          <ol>
            {item.lessons.map((lesson) => {
              const current = lesson.id === currentId;
              const finished = completed.includes(lesson.id);
              return (
                <li key={lesson.id}>
                  <Link href={`/classroom/${classroomId}/lessons/${lesson.id}`} aria-current={current ? "page" : undefined} className={current ? "current" : undefined}>
                    <span className={`lesson-state ${finished ? "done" : ""}`} aria-hidden="true">
                      {finished ? <Check size={14} /> : current ? <Play size={12} fill="currentColor" /> : null}
                    </span>
                    <span className="lesson-name">
                      <strong>{lesson.title}</strong>
                      <small>{lesson.durationMin} {fr.classroom.minutes}{current ? ` · ${fr.classroom.nowPlaying}` : ""}</small>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </Card>
  );
}
