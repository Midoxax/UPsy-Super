import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const ExamPractice = lazy(() => import("@/pages/ExamPractice"));

export const Route = createFileRoute("/$locale/exams/practice/$examId")({
  component: () => (
    <ProtectedRoute>
      <ExamPractice />
    </ProtectedRoute>
  ),
});
