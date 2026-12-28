import { createFileRoute } from "@tanstack/react-router";
import { DeskHome } from "@/components/desk-home";
import { ShopAccess } from "@/components/shop-hydrator";
import { openedTab } from "@/lib/shop/types";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { tab: ReturnType<typeof openedTab>; order: string | null; list: "new" | "pending" | null } => ({
    tab: search.desk === "tech" && search.tab == null ? "find-wo" : openedTab(search.tab),
    order: typeof search.order === "string" && search.order.trim() ? search.order : null,
    list: search.list === "new" || search.list === "pending" ? search.list : null,
  }),
  component: Home,
});

function Home() {
  const { tab, order, list } = Route.useSearch();
  return (
    <ShopAccess>
      <DeskHome tab={tab} order={order} list={list} />
    </ShopAccess>
  );
}
