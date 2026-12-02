"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, FileText } from "lucide-react";
import { CourseOutline } from "@/components/classroom/CourseOutline";
import { Markdown } from "@/components/shared/Markdown";
import { useCommunity } from "@/components/community/CommunityContext";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { fr } from "@/i18n/fr";
import { classroomApi } from "@/lib/classroom-api";
import { lessonFileUrl } from "@/lib/classroom-files";
import { classroomQueries } from "@/lib/classroom-queries";
import { cn, formatFileSize } from "@/lib/utils";

export default function LessonPage() {
  const { classId, lessonId } = useParams<{ classId: string; lessonId: string }>();
  const client = useQueryClient();
  const { community } = useCommunity();
  const { showToast } = useToast();
  const modules = useQuery(classroomQueries.modules(classId));
  const completed = useQuery(classroomQueries.completed());
  const completedKey = classroomQueries.completed().queryKey;
  const toggle = useMutation({
    mutationFn: (next: boolean) => classroomApi.setLessonCompleted(lessonId, next),
    onMutate: async (next) => {
      await client.cancelQueries({ queryKey: completedKey });
      const previous = client.getQueryData(completedKey);
      client.setQueryData(completedKey, (ids = []) => next ? [...new Set([...ids, lessonId])] : ids.filter((id) => id !== lessonId));
      return { previous };
    },
    onError: (_error, _next, context) => {
      client.setQueryData(completedKey, context?.previous);
      showToast(fr.classroom.progressError);
    },
    onSettled: () => void client.invalidateQueries({ queryKey: completedKey }),
  });

  if (modules.isPending) return <Loader className="page-loader" label={fr.state.loading} />;
  const lessons = (modules.data ?? []).flatMap((item) => item.lessons.map((lesson) => ({ lesson, module: item })));
  const index = lessons.findIndex((item) => item.lesson.id === lessonId);
  if (modules.isError || index < 0) {
    return (
      <div role="alert">
        <EmptyState
          title={fr.classroom.lessonNotFound}
          action={<Link className="button button-primary" href={`/classroom/${classId}`}>{fr.classroom.backToCourses}</Link>}
        />
      </div>
    );
  }

  const { lesson, module: parent } = lessons[index];
  const previous = lessons[index - 1]?.lesson;
  const next = lessons[index + 1]?.lesson;
  const finished = completed.data?.includes(lesson.id) ?? false;
  const position = fr.classroom.lessonOf.replace("{current}", String(index + 1)).replace("{total}", String(lessons.length));

  return (
    <div className="lesson-layout">
      <article className="lesson-main">
        <div className="lesson-video">
          {/* Pas de lecture automatique ni de préchargement : on économise les données mobiles. */}
          <video
            key={lesson.id}
            controls
            playsInline
            preload="none"
            aria-label={lesson.title}
            src={lesson.videoKey ? lessonFileUrl(community.id, lesson.videoKey, { inline: true }) : lesson.videoUrl}
          >
            {fr.classroom.videoUnsupported}
          </video>
        </div>
        <Card className="lesson-card">
          <p className="eyebrow">{parent.title} · {position}</p>
          <h1>{lesson.title}</h1>
          <p className="forum-muted">{lesson.durationMin} {fr.classroom.minutes} · {fr.classroom.videoHint}</p>
          <h2>{fr.classroom.about}</h2>
          <p>{lesson.description}</p>
          {lesson.videoCredit ? <p className="video-credit">{lesson.videoCredit}</p> : null}
        </Card>
        {lesson.content.trim() ? (
          <Card className="lesson-card">
            <Markdown source={lesson.content} />
          </Card>
        ) : null}
        {lesson.resources.length ? (
          <Card className="lesson-card">
            <h2>{fr.classroom.resources}</h2>
            <ul className="forum-docs">
              {lesson.resources.map((file) => (
                <li key={file.key ?? file.name} className="attachment-chip">
                  <FileText size={14} />
                  {file.key ? (
                    <a className="truncate" href={lessonFileUrl(community.id, file.key, { name: file.name })} rel="noopener">{file.name} · {formatFileSize(file.size)}</a>
                  ) : (
                    <span className="truncate">{file.name} · {formatFileSize(file.size)}</span>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        <nav className="lesson-actions" aria-label={position}>
          {previous ? (
            <Link className="button button-secondary button-icon-only" href={`/classroom/${classId}/lessons/${previous.id}`} aria-label={fr.classroom.previous} title={fr.classroom.previous}>
              <ArrowLeft size={18} />
            </Link>
          ) : <span className="lesson-actions-spacer" />}
          <Button
            className={cn("lesson-done")}
            variant={finished ? "secondary" : "primary"}
            aria-pressed={finished}
            disabled={completed.isPending || toggle.isPending}
            onClick={() => toggle.mutate(!finished)}
          >
            <Check size={16} />
            {finished ? fr.classroom.done : fr.classroom.markDone}
          </Button>
          {next ? (
            <Link className="button button-secondary button-icon-only" href={`/classroom/${classId}/lessons/${next.id}`} aria-label={fr.classroom.next} title={fr.classroom.next}>
              <ArrowRight size={18} />
            </Link>
          ) : <span className="lesson-actions-spacer" />}
        </nav>
      </article>
      <aside className="lesson-aside">
        <CourseOutline classroomId={classId} modules={modules.data} completed={completed.data ?? []} currentId={lesson.id} />
      </aside>
    </div>
  );
}
