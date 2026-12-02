"use client";

import { useParams } from "next/navigation";
import { ClassroomForum } from "@/components/classroom/ClassroomForum";

export default function ClassroomForumPage() {
  const { classId } = useParams<{ classId: string }>();
  return <ClassroomForum classroomId={classId} />;
}
