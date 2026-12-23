import { createFileRoute } from "@tanstack/react-router";
import { CourseScreen } from "../features/courses/CourseScreen";

/** One course (46-courses.md §4.3): the student's materials, cards, conversations and exam preparation. */
export const Route = createFileRoute("/_app/courses/$courseId")({
  component: function Course() {
    const { courseId } = Route.useParams();
    return <CourseScreen key={courseId} courseId={courseId} />;
  },
});
