import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  ChartColumn,
  ClipboardList,
  ClipboardPlus,
  Clock,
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
import { HoursDesk } from "@/components/hours-desk";
import { NonBillableTab } from "@/components/non-billable-tab";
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
import { JobCard } from "@/components/ui";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { assignedCounts } from "@/lib/shop/assign";
import { isDemo } from "@/lib/shop/demo";
import { useShop } from "@/lib/shop/store";
import { HOME_SECTIONS, HOME_TABS, type HomeTab } from "@/lib/shop/types";

const DESK_TABS: HomeTab[] = ["find-company", "service-area", "customer-map"];

function canOpen(tab: HomeTab, role: string) {
  if (tab === "financials" || tab === "decisions") return role === "owner";
  if (tab === "send-qb" || tab === "create-parts" || tab === "find-parts" || tab === "planned-maintenance") return role === "owner" || role === "dispatcher";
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
  "non-billable": Clock,
  "find-wo": ClipboardList,
  "create-po": FilePlus2,
  "find-po": FileSearch,
  "create-parts": PackagePlus,
  "find-parts": PackageSearch,
  "send-qb": Send,
  dashboard: Clock,
  financials: ChartColumn,
  decisions: Scale,
  "planned-maintenance": Wrench,
};

function Panel({ tab, order, list }: { tab: HomeTab; order: string | null; list: "new" | "pending" | null }) {
  if (tab === "create-wo") return <DispatchDesk />;
  if (tab === "create-po") return <CreatePo />;
  if (tab === "create-company") return <CreateCompany />;
  if (tab === "create-parts") return <CreatePartsOrder />;
  if (tab === "find-wo") return <TechDesk initialFilter={list ?? "all"} />;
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
  if (tab === "dashboard") return <HoursDesk />;
  if (tab === "non-billable") return <NonBillableTab />;
  if (tab === "decisions") return <Decisions />;
  if (tab === "planned-maintenance") return <PlannedMaintenance />;
  return null;
}

export function DeskHome({ tab, order, list }: { tab: HomeTab | null; order: string | null; list: "new" | "pending" | null }) {
  const navigate = useNavigate();
  const { user, isPending } = useCurrentUserState();
  const ready = useShop((state) => state.ready);
  const shopId = useShop((state) => state.shopId);
  const role = useShop((state) => state.role);
  const userId = useShop((state) => state.userId);
  const decisions = useShop((state) => state.decisions);
  const jobs = useShop((state) => state.jobs);
  const shopName = useShop((state) => state.settings.shopName);
  const demo = isDemo();
  const open = demo ? ready && !!shopId : !isPending && !!user && ready && !!shopId;
  const editor = role === "owner" || role === "dispatcher";
  const counts = assignedCounts(jobs, userId, editor);
  const homeSearch = { tab: null, order: null, list: null };
  useEffect(() => {
    document.title = shopName || "Service Desk";
  }, [shopName]);

  function openTab(next: HomeTab) {
    void navigate({ to: "/", search: { tab: next, order: null, list: null } });
  }

  function openCounts(status: "new" | "pending") {
    if (editor) void navigate({ to: "/", search: { tab: "find-wo", order: null, list: status } });
    else void navigate({ to: "/", search: { tab: null, order: null, list: status } });
  }

  if (!tab && list && !editor) {
    const mine = jobs.filter((job) => job.assignedUserId === userId && job.status === list);
    return (
      <>
        <ShopHeader
          eyebrow={shopName || "Service Desk"}
          title={list === "new" ? "New work orders" : "Pending"}
          onBack={() => {
            void navigate({ to: "/", search: homeSearch });
          }}
          trailing={<SettingsButton />}
        />
        {mine.length === 0 ? (
          <p className="mt-5 text-sm text-muted">None of these are linked to you.</p>
        ) : (
          <div className="mt-5 grid gap-2">
            {mine.map((job) => (
              <JobCard key={job.id} job={job} from="find-wo" />
            ))}
          </div>
        )}
      </>
    );
  }

  if (tab) {
    const label = HOME_TABS.find((item) => item.id === tab)?.label ?? "Home";
    return (
      <>
        <ShopHeader
          eyebrow={shopName || "Service Desk"}
          title={label}
          onBack={() => {
            void navigate({ to: "/", search: homeSearch });
          }}
          trailing={<SettingsButton />}
        />
        {open && !canOpen(tab, role) ? (
          <p className="mt-5 text-sm text-muted">
            {tab === "financials" || tab === "decisions" ? "Only an administrator can see that." : "Only an administrator or a dispatcher can see that."}
          </p>
        ) : null}
        {open && canOpen(tab, role) ? <Panel tab={tab} order={order} list={list} /> : null}
      </>
    );
  }

  return (
    <>
      <ShopHeader title={shopName || "Service Desk"} trailing={<SettingsButton />}>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" className="rounded-lg bg-white/10 px-3 py-2 text-left" onClick={() => openCounts("new")}>
            <p className="text-2xl font-medium">{counts.fresh}</p>
            <p className="text-xs text-accent-fg/80">New work orders</p>
          </button>
          <button type="button" className="rounded-lg bg-white/10 px-3 py-2 text-left" onClick={() => openCounts("pending")}>
            <p className="text-2xl font-medium">{counts.waiting}</p>
            <p className="text-xs text-accent-fg/80">Pending</p>
          </button>
        </div>
        <p className="mt-2 text-xs text-accent-fg/80">{editor ? "All work orders" : "Linked to you"}</p>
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

      <button
        type="button"
        className="press mt-2 flex min-h-14 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-base font-medium text-ink"
        onClick={() => openTab("non-billable")}
      >
        <Clock className="size-5" aria-hidden />
        Non-billable hours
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
