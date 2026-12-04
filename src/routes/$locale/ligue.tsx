import { createFileRoute } from "@tanstack/react-router";
import { lazy } from "react";
import PageTransition from "@/components/PageTransition";

const LeagueSite = lazy(() => import("@/pages/LeagueSite"));

export const Route = createFileRoute("/$locale/ligue")({
  component: () => (
    <PageTransition>
      <LeagueSite />
    </PageTransition>
  ),
});
