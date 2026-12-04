import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const ExamRoom = lazy(() => import("@/pages/admin/ExamRoom"));

// Not under AdminRoute: League reviewers watch League sessions too.
// exam_room() decides who may see what.
export const Route = createFileRoute("/$locale/admin/exams_/room/$windowId")({
  head: () => ({
    meta: [
      { title: "Exam room — U.Psy internal" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <ProtectedRoute>
      <PageTransition>
        <ExamRoom />
      </PageTransition>
    </ProtectedRoute>
  ),
});
