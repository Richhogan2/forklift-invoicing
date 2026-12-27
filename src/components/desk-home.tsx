import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ChartColumn,
  ClipboardList,
  ClipboardPlus,
  FilePlus2,
  FileSearch,
  Map,
  MapPin,
  PackagePlus,
  PackageSearch,
  Scale,
  Search,
  Send,
  Truck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { CreateCompany } from "@/components/create-company";
import { CreatePartsOrder } from "@/components/create-parts-order";
import { CreatePo } from "@/components/create-po";
import { Decisions } from "@/components/decisions";
import { DispatchDesk } from "@/components/dispatch-desk";
import { Financials } from "@/components/financials";
import { PlannedMaintenance } from "@/components/planned-maintenance";
import { FindCompany } from "@/components/find-company";
import { FindPartsOrder } from "@/components/find-parts-order";
import { FindPo } from "@/components/find-po";
import { FindTruck } from "@/components/find-truck";
import { ShopHeader } from "@/components/shop-header";
import { SyncStatus } from "@/components/sync-status";
import { SendToQb } from "@/components/send-to-qb";
import { CustomerMap, ServiceArea } from "@/components/service-area";
import { SettingsButton } from "@/components/settings-dialog";
import { TechDesk } from "@/components/tech-desk";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { isDemo } from "@/lib/shop/demo";
import { useShop } from "@/lib/shop/store";
import { HOME_SECTIONS, HOME_TABS, type HomeTab } from "@/lib/shop/types";

const DESK_TABS: HomeTab[] = ["find-company", "service-area", "customer-map"];

function canOpen(tab: HomeTab, role: string) {
  if (tab === "financials" || tab === "decisions") return role === "owner";
  if (DESK_TABS.includes(tab)) return role === "owner" || role === "dispatcher";
  return true;
}

const TAB_ICONS: Record<HomeTab, LucideIcon> = {
  "create-company": Building2,
  "find-company": Search,
  "find-truck": Truck,
  "service-area": MapPin,
  "customer-map": Map,
  "create-wo": ClipboardPlus,
  "find-wo": ClipboardList,
  "create-po": FilePlus2,
  "find-po": FileSearch,
  "create-parts": PackagePlus,
  "find-parts": PackageSearch,
  "send-qb": Send,
  financials: ChartColumn,
  decisions: Scale,
  "planned-maintenance": Wrench,
};

function Panel({ tab, order }: { tab: HomeTab; order: string | null }) {
  if (tab === "create-wo") return <DispatchDesk />;
  if (tab === "create-po") return <CreatePo />;
  if (tab === "create-company") return <CreateCompany />;
  if (tab === "create-parts") return <CreatePartsOrder />;
  if (tab === "find-wo") return <TechDesk />;
  if (tab === "find-po") return <FindPo />;
  if (tab === "find-parts") return <FindPartsOrder orderId={order} />;
  if (tab === "find-company") return <FindCompany />;
  if (tab === "find-truck") return <FindTruck />;
  if (tab === "service-area") return <ServiceArea />;
  if (tab === "customer-map") return <CustomerMap />;
  if (tab === "send-qb") {
    if (isDemo()) return <p className="mt-5 text-sm text-muted">QuickBooks is turned off in the demo.</p>;
    return <SendToQb />;
  }
  if (tab === "financials") return <Financials />;
  if (tab === "decisions") return <Decisions />;
  if (tab === "planned-maintenance") return <PlannedMaintenance />;
  return null;
}

export function DeskHome({ tab, order }: { tab: HomeTab | null; order: string | null }) {
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();
  const ready = useShop((state) => state.ready);
  const shopId = useShop((state) => state.shopId);
  const role = useShop((state) => state.role);
  const decisions = useShop((state) => state.decisions);
  const jobs = useShop((state) => state.jobs);
  const shopName = useShop((state) => state.settings.shopName);
  const demo = isDemo();
  const open = demo ? ready && !!shopId : !isPending && !!user && ready && !!shopId;
  const fresh = jobs.filter((job) => job.status === "new").length;
  const waiting = jobs.filter((job) => job.status === "pending").length;
  useEffect(() => {
    document.title = shopName || "Service Desk";
  }, [shopName]);

  function openTab(next: HomeTab) {
    void navigate({ to: "/", search: { tab: next, order: null } });
  }

  if (tab) {
    const label = HOME_TABS.find((item) => item.id === tab)?.label ?? "Home";
    return (
      <>
        <ShopHeader
          eyebrow={shopName || "Service Desk"}
          title={label}
          onBack={() => {
            void navigate({ to: "/", search: { tab: null, order: null } });
          }}
          trailing={<SettingsButton />}
        />
        {open && !canOpen(tab, role) ? (
          <p className="mt-5 text-sm text-muted">
            {tab === "financials" || tab === "decisions" ? "Only an administrator can see that." : "Only an administrator or a dispatcher can see that."}
          </p>
        ) : null}
        {open && canOpen(tab, role) ? <Panel tab={tab} order={order} /> : null}
      </>
    );
  }

  return (
    <>
      <ShopHeader title={shopName || "Service Desk"} trailing={<SettingsButton />}>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-white/10 px-3 py-2">
            <p className="text-2xl font-medium">{fresh}</p>
            <p className="text-xs text-accent-fg/80">New work orders</p>
          </div>
          <div className="rounded-lg bg-white/10 px-3 py-2">
            <p className="text-2xl font-medium">{waiting}</p>
            <p className="text-xs text-accent-fg/80">Pending</p>
          </div>
        </div>
        <div className="mt-4">
          <UserButton onDark />
        </div>
      </ShopHeader>

      <SyncStatus />

      <button
        type="button"
        className="press mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 text-base font-medium text-accent-fg"
        onClick={() => openTab("create-wo")}
      >
        <ClipboardPlus className="size-5" aria-hidden />
        Create work order
      </button>

      <div className="mt-5 grid gap-5">
        {HOME_SECTIONS.map((section) => {
          const tabs = section.tabs.filter((id) => canOpen(id, role));
          if (tabs.length === 0) return null;
          return (
            <section key={section.label}>
              <h2 className="text-sm font-medium text-muted">{section.label}</h2>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {tabs.map((id) => {
                  const item = HOME_TABS.find((tabItem) => tabItem.id === id);
                  if (!item) return null;
                  const Icon = TAB_ICONS[item.id];
                  const label = item.id === "decisions" && decisions.length > 0 ? `${item.label} (${decisions.length})` : item.label;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className="flex min-h-16 items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-left text-sm font-medium leading-tight text-ink"
                      onClick={() => openTab(item.id)}
                    >
                      <Icon className="size-5 shrink-0 text-accent" aria-hidden />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
