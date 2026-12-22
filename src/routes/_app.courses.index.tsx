import { createFileRoute } from "@tanstack/react-router";
import { CoursesScreen } from "../features/courses/CoursesScreen";

/** Courses (46-courses.md §4.2): the student's study plan, and any course by search. */
export const Route = createFileRoute("/_app/courses/")({
  component: CoursesScreen,
});
