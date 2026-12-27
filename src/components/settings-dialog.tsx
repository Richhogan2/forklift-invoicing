import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Settings } from "lucide-react";
import { Button, Field, NumberField, TextInput } from "@/components/ui";
import { buildBackup, parseBackup, type ShopBackup } from "@/lib/shop/backup";
import { downloadText } from "@/lib/shop/export";
import { useShop } from "@/lib/shop/store";

export function SettingsButton() {
  const [open, setOpen] = useState(false);
  const settings = useShop((state) => state.settings);
  const inviteCode = useShop((state) => state.inviteCode);
  const role = useShop((state) => state.role);
  const members = useShop((state) => state.members);
  const updateSettings = useShop((state) => state.updateSettings);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [backupFile, setBackupFile] = useState<ShopBackup | null>(null);
  const [backupNote, setBackupNote] = useState("");
  const [backupError, setBackupError] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [memberError, setMemberError] = useState("");
  const owner = role === "owner";
  const editor = role === "owner" || role === "dispatcher";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label="Shop settings"
          className="press inline-flex size-11 items-center justify-center rounded-sm border border-white/30 bg-white/10 text-accent-fg"
        >
          <Settings className="size-5" aria-hidden />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="no-print fixed inset-0 z-40 bg-ink/40" />
        <Dialog.Content className="sheet no-print rounded-xl border border-line bg-surface p-4 shadow-none">
          <Dialog.Title className="text-lg font-medium text-ink">Shop settings</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">
            {owner
              ? "Printed on invoices. Labor rate fills new labor lines. Tax applies when a tech starts a job."
              : editor
                ? "You can edit the shop and the work. Financials stay with the owner."
                : "Only the shop owner can change settings, restore a backup, or see financials."}
          </Dialog.Description>
          {editor ? (
          <div className="mt-4 grid gap-3">
            <Field label="Shop name">
              <TextInput
                value={settings.shopName}
                onChange={(event) => updateSettings({ shopName: event.target.value })}
                placeholder="Shop name"
                autoComplete="organization"
              />
            </Field>
            <Field label="Number prefix">
              <TextInput
                value={settings.docPrefix}
                onChange={(event) => updateSettings({ docPrefix: event.target.value.toUpperCase() })}
                placeholder="Letters on invoices"
                maxLength={6}
              />
            </Field>
            <Field label="Shop phone">
              <TextInput
                value={settings.shopPhone}
                onChange={(event) => updateSettings({ shopPhone: event.target.value })}
                placeholder="Phone"
                autoComplete="tel"
                inputMode="tel"
              />
            </Field>
            <Field label="Shop email">
              <TextInput
                value={settings.shopEmail}
                onChange={(event) => updateSettings({ shopEmail: event.target.value })}
                placeholder="Email"
                autoComplete="email"
                inputMode="email"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Labor rate">
                <NumberField
                  label="Default labor rate"
                  value={settings.laborRate}
                  max={10000}
                  onCommit={(laborRate) => updateSettings({ laborRate })}
                />
              </Field>
              <Field label="Tax percent">
                <NumberField
                  label="Tax percent"
                  value={settings.taxPercent}
                  max={100}
                  onCommit={(taxPercent) => updateSettings({ taxPercent })}
                />
              </Field>
            </div>
          </div>
          ) : null}

          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-medium text-ink">Other phone</h2>
            <p className="mt-1 text-sm text-muted">
              Sign in on the tech phone and enter this code. Both phones then share the same tickets.
            </p>
            <p className="mt-3 font-mono text-lg font-medium tracking-wide text-ink">{inviteCode}</p>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => {
                void navigator.clipboard.writeText(inviteCode).then(
                  () => setCopied(true),
                  () => setCopied(false),
                );
              }}
            >
              {copied ? "Code copied" : "Copy code"}
            </Button>
            {owner ? (
              <Button
                variant="secondary"
                className="mt-2 w-full"
                onClick={() => {
                  if (!window.confirm("Reset the shop code? Phones that have not joined yet will need the new code.")) return;
                  setMemberError("");
                  void useShop.getState().resetInvite().catch((err) => {
                    setMemberError(err instanceof Error ? err.message : "Could not reset the code.");
                  });
                }}
              >
                Reset code
              </Button>
            ) : null}
          </div>

          {owner ? (
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-medium text-ink">People</h2>
            <p className="mt-1 text-sm text-muted">The code is the start of a work order or purchase order made offline. Two people should not share a code.</p>
            <div className="mt-3 grid gap-3">
              {members.map((member) => (
                <div key={member.userId} className="rounded-lg border border-line p-3">
                  <p className="text-sm text-ink">{member.name || member.email || "Shop login"}</p>
                  <p className="text-xs text-muted">{member.role === "owner" ? "Owner" : member.role === "dispatcher" ? "Dispatcher" : "Tech"}{member.email ? ` · ${member.email}` : ""}</p>
                  <label className="mt-2 block text-xs text-muted">
                    Code
                    <input
                      key={member.shortCode}
                      defaultValue={member.shortCode}
                      maxLength={4}
                      aria-label={`Code for ${member.name || "person"}`}
                      className="ml-2 h-9 w-20 rounded-sm border border-line bg-surface px-2 font-mono text-sm text-ink uppercase"
                      onBlur={(event) => {
                        const code = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
                        if (!code || code === member.shortCode) return;
                        setMemberError("");
                        void useShop.getState().setMemberCode(member.userId, code).catch((err) => {
                          setMemberError(err instanceof Error ? err.message : "Could not save that code.");
                        });
                      }}
                    />
                  </label>
                  {member.role === "owner" ? null : (
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Button
                        variant={member.role === "dispatcher" ? "primary" : "secondary"}
                        onClick={() => {
                          if (member.role === "dispatcher") return;
                          setMemberError("");
                          void useShop.getState().setMemberRole(member.userId, "dispatcher").catch((err) => {
                            setMemberError(err instanceof Error ? err.message : "Could not change that role.");
                          });
                        }}
                      >
                        Dispatcher
                      </Button>
                      <Button
                        variant={member.role === "tech" ? "primary" : "secondary"}
                        onClick={() => {
                          if (member.role === "tech") return;
                          setMemberError("");
                          void useShop.getState().setMemberRole(member.userId, "tech").catch((err) => {
                            setMemberError(err instanceof Error ? err.message : "Could not change that role.");
                          });
                        }}
                      >
                        Tech
                      </Button>
                      <Button
                        variant="ghost"
                        className="text-danger"
                        onClick={() => {
                          if (!window.confirm("Remove this person from the shop?")) return;
                          setMemberError("");
                          void useShop.getState().removeMember(member.userId).catch((err) => {
                            setMemberError(err instanceof Error ? err.message : "Could not remove that person.");
                          });
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {memberError ? <p className="mt-2 text-sm text-danger">{memberError}</p> : null}
          </div>
          ) : null}

          {owner ? (
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-medium text-ink">Backup</h2>
            <p className="mt-1 text-sm text-muted">
              Download every work order, purchase order, and shop setting. If you rebuild the app, restore
              this file into the new shop. Logins are not in the file.
            </p>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => {
                void (async () => {
                  setBackupError("");
                  setBackupNote("");
                  await useShop.getState().refresh(true);
                  const state = useShop.getState();
                  const backup = buildBackup(state.settings, state.jobs, state.purchaseOrders, state.companies, state.partsOrders);
                  const day = backup.exportedAt.slice(0, 10);
                  downloadText(`bay-desk-backup-${day}.json`, JSON.stringify(backup, null, 2), "application/json");
                  setBackupNote("Backup downloaded. Save that file somewhere you can find it.");
                })();
              }}
            >
              Download backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                setBackupFile(null);
                setBackupNote("");
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  try {
                    setBackupFile(parseBackup(JSON.parse(String(reader.result))));
                    setBackupError("");
                  } catch (err) {
                    setBackupError(err instanceof Error ? err.message : "That file is not a shop backup.");
                  }
                };
                reader.readAsText(file);
              }}
            />
            <Button variant="secondary" className="mt-2 w-full" onClick={() => fileRef.current?.click()}>
              Choose backup file
            </Button>
            {backupFile ? (
              <div className="mt-3 grid gap-2">
                <p className="text-sm text-ink">
                  This replaces this shop with {backupFile.jobs.length} work orders, {backupFile.purchaseOrders.length}{" "}
                  purchase orders, {backupFile.companies.length} companies, and {backupFile.partsOrders.length} parts orders. Shop name, labor rate, and tax are updated. Logins stay as they are.
                </p>
                <Button
                  className="w-full"
                  disabled={restoring}
                  onClick={() => {
                    void (async () => {
                      setRestoring(true);
                      setBackupError("");
                      try {
                        await useShop.getState().restoreBackup(backupFile);
                        setBackupFile(null);
                        setBackupNote("Backup restored.");
                      } catch (err) {
                        setBackupError(err instanceof Error ? err.message : "Could not restore the backup.");
                      } finally {
                        setRestoring(false);
                      }
                    })();
                  }}
                >
                  {restoring ? "Restoring" : "Restore this file"}
                </Button>
              </div>
            ) : null}
            {backupNote ? <p className="mt-2 text-sm text-ink">{backupNote}</p> : null}
            {backupError ? <p className="mt-2 text-sm text-danger">{backupError}</p> : null}
          </div>
          ) : null}

          <div className="mt-4">
            <Dialog.Close asChild>
              <Button variant="primary" className="w-full">
                Done
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
