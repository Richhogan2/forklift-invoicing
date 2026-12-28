import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { DeskHome } from "@/components/desk-home";
import { ShopAccess } from "@/components/shop-hydrator";
import { homeSearch } from "@/lib/shop/types";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => homeSearch(search),
  search: {
    middlewares: [stripSearchParams({ tab: null, order: null, list: null })],
  },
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
