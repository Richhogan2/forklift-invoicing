import { createFileRoute } from "@tanstack/react-router";
import { JobView } from "@/components/job-view";
import { ShopAccess } from "@/components/shop-hydrator";
import { homeTab } from "@/lib/shop/types";

export const Route = createFileRoute("/jobs/$jobId")({
  validateSearch: (search: Record<string, unknown>): { from: ReturnType<typeof homeTab> } => ({
    from: search.from === "dispatch" ? "create-wo" : search.from === "tech" ? "find-wo" : homeTab(search.from),
  }),
  component: JobPage,
});

function JobPage() {
  const { jobId } = Route.useParams();
  const { from } = Route.useSearch();
  return (
    <ShopAccess>
      <JobView jobId={jobId} from={from} />
    </ShopAccess>
  );
}
