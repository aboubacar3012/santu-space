"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, MessagesSquare, Users } from "lucide-react";
import { ClassroomAside } from "@/components/classroom/ClassroomAside";
import { EmptyState } from "@/components/shared/EmptyState";
import { Loader } from "@/components/shared/Loader";
import { fr } from "@/i18n/fr";
import { classroomQueries } from "@/lib/classroom-queries";
import { cn } from "@/lib/utils";
import "@/components/classroom/classroom.css";

export default function ClassroomLayout({ children }: { children: ReactNode }) {
  const { classId } = useParams<{ classId: string }>();
  const pathname = usePathname();
  const query = useQuery(classroomQueries.detail(classId));
  const base = `/classroom/${classId}`;
  const inLesson = pathname.startsWith(`${base}/lessons/`);
  const tabs = [
    { href: base, label: fr.classroom.tabs.courses, icon: BookOpen, active: pathname === base },
    { href: `${base}/forum`, label: fr.classroom.tabs.forum, icon: MessagesSquare, active: pathname === `${base}/forum` },
    { href: `${base}/members`, label: fr.classroom.tabs.members, icon: Users, active: pathname === `${base}/members` },
  ];

  if (query.isPending) return <Loader className="page-loader" label={fr.state.loading} />;
  if (query.isError) {
    return (
      <div className="classroom-page" role="alert">
        <Link href="/classroom" className="back-link"><ArrowLeft size={17} />{fr.classroom.back}</Link>
        <EmptyState title={fr.classroom.notFound} />
      </div>
    );
  }
  const classroom = query.data;

  if (inLesson) {
    return (
      <section className="classroom-page">
        <Link href={base} className="back-link"><ArrowLeft size={17} />{fr.classroom.backToCourses}</Link>
        {children}
      </section>
    );
  }

  return (
    <section className="classroom-page">
      <Link href="/classroom" className="back-link"><ArrowLeft size={17} />{fr.classroom.back}</Link>
      <header className="classroom-header">
        <div className="classroom-header-cover" aria-hidden="true">{classroom.name.slice(0, 2).toUpperCase()}</div>
        <div>
          <p className="eyebrow">{classroom.level}</p>
          <h1>{classroom.name}</h1>
        </div>
      </header>
      <nav className="classroom-tabs" aria-label={classroom.name}>
        {tabs.map(({ href, label, icon: Icon, active }) => (
          <Link key={href} href={href} className={cn(active && "active")} aria-current={active ? "page" : undefined}>
            <Icon size={17} />
            {label}
          </Link>
        ))}
      </nav>
      {tabs[0].active ? (
        <div className="classroom-layout">
          <ClassroomAside classroom={classroom} />
          <div className="classroom-main">{children}</div>
        </div>
      ) : (
        <div className="classroom-main">{children}</div>
      )}
    </section>
  );
}
