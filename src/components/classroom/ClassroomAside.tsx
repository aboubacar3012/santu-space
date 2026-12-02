"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import { lessonStats, resumeLesson } from "@/lib/classroom-api";
import { classroomQueries } from "@/lib/classroom-queries";
import type { Classroom } from "@/types/classroom";

export function ClassroomAside({ classroom }: { classroom: Classroom }) {
  const modules = useQuery(classroomQueries.modules(classroom.id));
  const completed = useQuery(classroomQueries.completed());
  const list = modules.data ?? [];
  const done = completed.data ?? [];
  const stats = lessonStats(list.flatMap((item) => item.lessons.map((lesson) => lesson.id)), done);
  const target = list.length ? resumeLesson(list, done) : null;
  const label = !target?.started ? fr.classroom.start : stats.percent === 100 ? fr.classroom.allDone : fr.classroom.resume;

  return (
    <aside className="classroom-aside" aria-label={fr.classroom.aboutRoom}>
      <Card className="aside-card">
        <div className="aside-progress">
          <div className="progress-ring" style={{ "--value": stats.percent } as CSSProperties} role="img" aria-label={`${fr.classroom.progress} ${stats.percent} %`}>
            <span>{stats.percent}%</span>
          </div>
          <div>
            <strong>{fr.classroom.progress}</strong>
            <small>{stats.done}/{stats.total} {fr.classroom.completed}</small>
          </div>
        </div>
        {target?.lesson ? (
          <Link className="button button-primary" href={`/classroom/${classroom.id}/lessons/${target.lesson.id}`}>
            <Play size={16} fill="currentColor" />
            {label}
          </Link>
        ) : null}
        <p className="aside-description">{classroom.description}</p>
        <div className="classroom-teacher">
          <Avatar member={classroom.teacher} size="sm" />
          <span className="truncate">{fr.classroom.teacher} : {classroom.teacher.name}</span>
        </div>
        <dl className="aside-stats">
          <div><dt>{fr.classroom.modules}</dt><dd>{list.length}</dd></div>
          <div><dt>{fr.classroom.lessons}</dt><dd>{stats.total}</dd></div>
          <div><dt>{fr.classroom.students}</dt><dd>{classroom.studentCount}</dd></div>
        </dl>
      </Card>
    </aside>
  );
}
