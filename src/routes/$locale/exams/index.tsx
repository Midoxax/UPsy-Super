import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";

const ExamCentre = lazy(() => import("@/pages/ExamCentre"));

export const Route = createFileRoute("/$locale/exams/")({
  component: () => (
    <PageTransition>
      <ExamCentre />
    </PageTransition>
  ),
});
