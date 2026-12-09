import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";

const Page = lazy(() => import("@/pages/CohortTrainerDashboard"));

export const Route = createFileRoute("/$locale/learn/formateur")({
  component: () => (
    <PageTransition>
      <Page />
    </PageTransition>
  ),
});
