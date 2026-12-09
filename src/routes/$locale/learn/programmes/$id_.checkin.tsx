import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";

const Page = lazy(() => import("@/pages/CohortCheckin"));

export const Route = createFileRoute("/$locale/learn/programmes/$id_/checkin")({
  component: () => (
    <PageTransition>
      <Page />
    </PageTransition>
  ),
});
