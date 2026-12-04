import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const Inbox = lazy(() => import("@/pages/Inbox"));

export const Route = createFileRoute("/$locale/inbox")({
  component: () => (
    <ProtectedRoute>
      <PageTransition>
        <Inbox />
      </PageTransition>
    </ProtectedRoute>
  ),
});
