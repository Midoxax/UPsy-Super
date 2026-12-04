import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const ExamRunner = lazy(() => import("@/pages/ExamRunner"));

// The exam itself: full page, no transition, signed-in only.
export const Route = createFileRoute("/$locale/exams/$registrationId")({
  component: () => (
    <ProtectedRoute>
      <ExamRunner />
    </ProtectedRoute>
  ),
});
