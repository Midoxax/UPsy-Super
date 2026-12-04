import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";
import { AdminRoute } from "@/components/AdminRoute";

const AdminExams = lazy(() => import("@/pages/admin/Exams"));

export const Route = createFileRoute("/$locale/admin/exams")({
  head: () => ({
    meta: [
      { title: "Exams — U.Psy internal" },
      {
        name: "description",
        content: "Certification exams, sessions, question bank and candidates.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <AdminRoute>
      <PageTransition>
        <AdminExams />
      </PageTransition>
    </AdminRoute>
  ),
});
