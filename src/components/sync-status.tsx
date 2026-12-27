import { useShop } from "@/lib/shop/store";

export function SyncStatus({ jobId }: { jobId?: string }) {
  const offline = useShop((state) => state.offline);
  const syncing = useShop((state) => state.syncing);
  const pendingSync = useShop((state) => state.pendingSync);
  const conflicts = useShop((state) => state.conflicts);
  const decisions = useShop((state) => state.decisions);
  const userId = useShop((state) => state.userId);
  const role = useShop((state) => state.role);
  const useShopCopy = useShop((state) => state.useShopCopy);
  const mine = jobId ? conflicts.filter((item) => item.jobId === jobId) : conflicts;
  const waiting = jobId ? pendingSync > 0 && mine.length === 0 && conflicts.length === 0 : pendingSync > 0;
  const notices = jobId ? [] : decisions.filter((item) => item.place === "Number" && item.userId === userId);
  if (!offline && !syncing && pendingSync === 0 && mine.length === 0 && notices.length === 0) return null;

  let label = "Saved";
  if (syncing) label = "Syncing";
  else if (offline && pendingSync > 0) label = `Offline. ${pendingSync} ${pendingSync === 1 ? "change is" : "changes are"} saved on this phone.`;
  else if (offline) label = "Offline. Open work orders on this phone.";
  else if (mine.length > 0) label = "Needs review";
  else if (pendingSync > 0) label = `${pendingSync} ${pendingSync === 1 ? "change is" : "changes are"} waiting to sync.`;
  else if (waiting) label = "Waiting to sync";

  return (
    <div className="mt-3 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
      <p>{label}</p>
      {mine.map((conflict) => (
        <div key={conflict.id} className="mt-2 border-t border-line pt-2">
          <p>{conflict.message}</p>
          {conflict.canKeep ? <p className="mt-1 text-muted">Waiting for an administrator to choose which copy to keep.</p> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-lg border border-line px-3 text-sm font-medium" onClick={() => void useShopCopy(conflict.id)}>
              Use the shop copy
            </button>
          </div>
        </div>
      ))}
      {notices.map((notice) => (
        <p key={notice.id} className="mt-2 border-t border-line pt-2">
          {notice.summary}
          {role === "owner" ? "" : " An administrator can see this under Decisions."}
        </p>
      ))}
    </div>
  );
}
