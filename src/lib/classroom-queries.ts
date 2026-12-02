import { queryOptions } from "@tanstack/react-query";
import { classroomApi } from "@/lib/classroom-api";

export const classroomQueries = {
  list: () => queryOptions({ queryKey: ["classrooms"] as const, queryFn: classroomApi.getClassrooms }),
  detail: (id: string) => queryOptions({ queryKey: ["classroom", id] as const, queryFn: () => classroomApi.getClassroom(id) }),
  modules: (id: string) => queryOptions({ queryKey: ["classroom", id, "modules"] as const, queryFn: () => classroomApi.getModules(id) }),
  members: (id: string) => queryOptions({ queryKey: ["classroom", id, "members"] as const, queryFn: () => classroomApi.getClassroomMembers(id) }),
  enrollable: () => queryOptions({ queryKey: ["classroom", "enrollable"] as const, queryFn: classroomApi.getEnrollableMembers }),
  allModules: () => queryOptions({ queryKey: ["classroom", "all-modules"] as const, queryFn: classroomApi.getAllModules }),
  completed: () => queryOptions({ queryKey: ["classroom", "completed"] as const, queryFn: classroomApi.getCompletedLessons }),
  forum: (id: string) => queryOptions({ queryKey: ["classroom", id, "forum"] as const, queryFn: () => classroomApi.getForum(id) }),
};
