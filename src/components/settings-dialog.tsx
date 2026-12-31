import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { Settings } from "lucide-react";
import { signOut } from "@/lib/auth/client";
import { Button, Field, NumberField, TextInput } from "@/components/ui";
import { roleLabel } from "@/lib/shop/access";
import { parseBackup, type ShopBackup } from "@/lib/shop/backup";
import { downloadText } from "@/lib/shop/export";
import type { ShopMember, ShopRole } from "@/lib/shop/api";
import { useShop } from "@/lib/shop/store";

export function SettingsButton() {
  const [open, setOpen] = useState(false);
  const settings = useShop((state) => state.settings);
  const role = useShop((state) => state.role);
  const members = useShop((state) => state.members);
  const updateSettings = useShop((state) => state.updateSettings);
  const fileRef = useRef<HTMLInputElement>(null);
  const [backupFile, setBackupFile] = useState<ShopBackup | null>(null);
  const [backupNote, setBackupNote] = useState("");
  const [backupError, setBackupError] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [memberError, setMemberError] = useState("");
  const [loginName, setLoginName] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const userId = useShop((state) => state.userId);
  const [loginRole, setLoginRole] = useState<ShopRole>("tech");
  const [adding, setAdding] = useState(false);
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
              ? "Printed on invoices. Administrators can see financials, backups, and every login. Add more than one so that is not one person's job."
              : editor
                ? "You can edit the shop and the work. Financials and logins stay with an administrator."
                : "Only an administrator can change settings, restore a backup, or see financials."}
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
              <Field label="After hours rate" hint="Replaces the normal rate when After hours is checked on a labor line.">
                <NumberField
                  label="After hours rate"
                  value={settings.afterHoursRate ?? 200}
                  max={10000}
                  onCommit={(afterHoursRate) => updateSettings({ afterHoursRate })}
                />
              </Field>
            </div>
            <Field label="Parts tax %" hint="Checked parts only. Labor is not taxed.">
              <NumberField
                label="Tax percent"
                value={settings.taxPercent}
                max={100}
                onCommit={(taxPercent) => updateSettings({ taxPercent })}
              />
            </Field>
          </div>
          ) : null}

          {owner ? (
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-medium text-ink">Add a login</h2>
            <p className="mt-1 text-sm text-muted">You make the email and password, then tell that person. They cannot create their own. An administrator can do everything you can.</p>
            <form
              className="mt-3 grid gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                setAdding(true);
                setMemberError("");
                void useShop
                  .getState()
                  .addLogin({ name: loginName.trim(), email: loginEmail.trim(), password: loginPassword, role: loginRole })
                  .then(() => {
                    setLoginName("");
                    setLoginEmail("");
                    setLoginPassword("");
                    setLoginRole("tech");
                  })
                  .catch((err) => {
                    setMemberError(err instanceof Error ? err.message : "Could not add that login.");
                  })
                  .finally(() => setAdding(false));
              }}
            >
              <label className="block text-sm">
                <span className="mb-1 block text-ink">Name</span>
                <TextInput value={loginName} onChange={(event) => setLoginName(event.target.value)} autoComplete="off" required />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-ink">Email</span>
                <TextInput value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} type="email" autoComplete="off" required />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-ink">Password</span>
                <TextInput value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} type="text" autoComplete="new-password" required />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant={loginRole === "owner" ? "primary" : "secondary"} onClick={() => setLoginRole("owner")}>
                  Administrator
                </Button>
                <Button type="button" variant={loginRole === "dispatcher" ? "primary" : "secondary"} onClick={() => setLoginRole("dispatcher")}>
                  Dispatcher
                </Button>
                <Button type="button" variant={loginRole === "tech" ? "primary" : "secondary"} onClick={() => setLoginRole("tech")}>
                  Tech
                </Button>
              </div>
              <Button type="submit" className="w-full" disabled={adding}>
                {adding ? "Adding" : "Add login"}
              </Button>
            </form>
          </div>
          ) : null}

          {owner ? (
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-medium text-ink">People</h2>
            <p className="mt-1 text-sm text-muted">Change a role, set a new password, or remove a login. The shop always keeps one administrator. The code is the start of a work order or purchase order made offline.</p>
            <div className="mt-3 grid gap-3">
              {members.map((member) => (
                <PersonCard
                  key={member.userId}
                  member={member}
                  self={member.userId === userId}
                  onlyAdmin={member.role === "owner" && members.filter((person) => person.role === "owner").length < 2}
                  onError={setMemberError}
                />
              ))}
            </div>
            {memberError ? <p className="mt-2 text-sm text-danger">{memberError}</p> : null}
          </div>
          ) : null}

          {owner ? (
          <div className="mt-5 border-t border-line pt-4">
            <h2 className="text-sm font-medium text-ink">Backup</h2>
            <p className="mt-1 text-sm text-muted">
              Downloads the whole shop except logins. If the administrator password is lost, make a new database,
              create the shop, then restore this file. It replaces the work, companies, prices, history, and open decisions.
            </p>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => {
                void (async () => {
                  setBackupError("");
                  setBackupNote("");
                  try {
                    const backup = await useShop.getState().readBackup();
                    const day = backup.exportedAt.slice(0, 10);
                    downloadText(`bay-desk-backup-${day}.json`, JSON.stringify(backup, null, 2), "application/json");
                    setBackupNote("Backup downloaded. Save that file somewhere you can find it.");
                  } catch (err) {
                    setBackupError(err instanceof Error ? err.message : "Could not download the backup.");
                  }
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
            <div className="mt-2 flex items-center gap-2">
              <Button variant="secondary" className="min-w-0 flex-1" onClick={() => fileRef.current?.click()}>
                Choose backup file
              </Button>
              <Popover.Root>
                <Popover.Trigger asChild>
                  <button type="button" className="shrink-0 text-xs text-muted underline">
                    About restore
                  </button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    side="top"
                    align="end"
                    className="z-[60] w-72 rounded-xl border border-line bg-surface p-3 text-sm text-ink"
                  >
                    <p>Restore replaces this shop with the file.</p>
                    <p className="mt-2">
                      Work orders, companies, purchase orders, parts orders, prices, update history, and open decisions that are not in the file are deleted. That includes anything added after the backup was downloaded.
                    </p>
                    <p className="mt-2">Logins and passwords stay.</p>
                    <Popover.Arrow className="fill-surface" />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            </div>
            {backupFile ? (
              <div className="mt-3 grid gap-2">
                <p className="text-sm text-ink">
                  This deletes the work currently in this shop and replaces it with {backupFile.jobs.length} work orders,{" "}
                  {backupFile.purchaseOrders.length} purchase orders, {backupFile.companies.length} companies, and{" "}
                  {backupFile.partsOrders.length} parts orders. Anything added after that backup was downloaded is deleted. Logins stay.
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

function PersonCard({
  member,
  self,
  onlyAdmin,
  onError,
}: {
  member: ShopMember;
  self: boolean;
  onlyAdmin: boolean;
  onError: (message: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const roles: ShopRole[] = ["owner", "dispatcher", "tech"];

  async function changeRole(role: ShopRole) {
    if (member.role === role) return;
    onError("");
    setNote("");
    try {
      await useShop.getState().setMemberRole(member.userId, role);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not change that role.");
    }
  }

  async function savePassword() {
    setBusy(true);
    onError("");
    setNote("");
    try {
      await useShop.getState().setLoginPassword(member.userId, password);
      setPassword("");
      if (self) {
        setNote("Password saved. Signing out.");
        try {
          await signOut();
        } catch {
          window.location.assign("/");
        }
        return;
      }
      setNote("Password saved. The old one no longer works.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not change that password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-line p-3">
      <p className="text-sm text-ink">{member.name || member.email || "Shop login"}{self ? " (you)" : ""}</p>
      <p className="text-xs text-muted">{roleLabel(member.role)}{member.email ? ` · ${member.email}` : ""}</p>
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
            onError("");
            void useShop.getState().setMemberCode(member.userId, code).catch((err) => {
              onError(err instanceof Error ? err.message : "Could not save that code.");
            });
          }}
        />
      </label>
      {self ? (
        <p className="mt-2 text-xs text-muted">Another administrator has to change your role.</p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1">
          {roles.map((role) => (
            <Button
              key={role}
              variant={member.role === role ? "primary" : "secondary"}
              disabled={onlyAdmin && role !== "owner"}
              onClick={() => void changeRole(role)}
            >
              {roleLabel(role)}
            </Button>
          ))}
        </div>
      )}
      <label className="mt-3 block text-xs text-muted">
        New password
        <TextInput
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          type="text"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          className="mt-1"
        />
      </label>
      <Button className="mt-2 w-full" variant="secondary" disabled={busy || password.length < 8} onClick={() => void savePassword()}>
        {busy ? "Saving" : self ? "Save password and sign out" : "Save password"}
      </Button>
      {note ? <p className="mt-2 text-xs text-muted">{note}</p> : null}
      {!self && !onlyAdmin ? (
        <Button
          variant="ghost"
          className="mt-1 text-danger"
          onClick={() => {
            if (!window.confirm("Remove this login? Their password will stop working.")) return;
            onError("");
            void useShop.getState().removeMember(member.userId).catch((err) => {
              onError(err instanceof Error ? err.message : "Could not remove that person.");
            });
          }}
        >
          Remove access
        </Button>
      ) : null}
      {onlyAdmin ? <p className="mt-2 text-xs text-muted">Add another administrator before removing this one.</p> : null}
    </div>
  );
}
