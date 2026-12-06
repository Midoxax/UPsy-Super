import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const CampaignDesk = lazy(() => import("@/pages/CampaignDesk"));

// U.Psy admins and League reviewers (admins pass every role gate).
export const Route = createFileRoute("/campaign-desk")({
  component: () => (
    <ProtectedRoute role="league">
      <PageTransition>
        <CampaignDesk />
      </PageTransition>
    </ProtectedRoute>
  ),
});
