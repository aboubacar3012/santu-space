import { PlayCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import Link from "next/link";
import { fr } from "@/i18n/fr";
import type { Classroom } from "@/types/classroom";

export function ClassroomCard({ classroom, lessonCount, percent }: {
  classroom: Classroom;
  lessonCount: number;
  percent: number;
}) {
  return (
    <Card className="classroom-card">
      <Link href={`/classroom/${classroom.id}`} className="classroom-card-link">
        <div className={`classroom-cover category-${classroom.color}`} aria-hidden="true">
          <PlayCircle size={34} />
          <span>{classroom.level}</span>
        </div>
        <div className="classroom-card-body">
          <h2>{classroom.name}</h2>
          <p>{classroom.description}</p>
          <div className="classroom-teacher">
            <Avatar member={classroom.teacher} size="sm" />
            <span className="truncate">{classroom.teacher.name}</span>
          </div>
          <div className="classroom-meta">
            <span>{lessonCount} {fr.classroom.lessons}</span>
            <span>{classroom.studentCount} {fr.classroom.students}</span>
          </div>
          <div
            className="progress"
            role="progressbar"
            aria-label={fr.classroom.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <i style={{ width: `${percent}%` }} />
          </div>
        </div>
      </Link>
    </Card>
  );
}
