import {
  IconBrain,
  IconCreditCard,
  IconExternalLink,
  IconInfoCircle,
  IconLogout,
  IconRocket,
} from "@tabler/icons-react";
import { useAtom, useAtomValue } from "jotai";
import { useEffect, useMemo, useState } from "react";

import { AuthStatusDisplay } from "@/components/account/auth-status-display";
import { PathListEditor } from "@/components/common/path-list-editor";
import { ChatSyncDialog } from "@/components/sync/chat-sync-dialog";
import { EnableSyncDialog } from "@/components/sync/enable-sync-dialog";
import { EncryptedSyncDialog } from "@/components/sync/encrypted-sync-dialog";
import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  getActivePaidSubscription,
  getBillingUsageSummary,
  getCreditsSubscription,
  getPlanNameForSubscription,
  isAgentOneAccountProvisioning,
} from "@/contexts/web-auth/web-auth-context";
import { useWebAuth } from "@/contexts/web-auth/web-auth-hooks";
import { useCanSyncChats } from "@/hooks/use-can-sync-chats";
import {
  AGENT_ONE_BILLING_URL,
  AGENT_ONE_DASHBOARD_URL,
  AGENT_ONE_UPGRADE_URL,
} from "@/lib/constants";
import { formatNumber, formatPercent } from "@/lib/intl";
import { globalAgentsFilesAtom, globalSkillsFoldersAtom } from "@/lib/jotai/device-atoms";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import {
  type ChatSyncMode,
  chatSyncModeAtom,
  defaultDeviceNameAtom,
  deviceNameAtom,
  encryptedSyncStatusAtom,
  syncEnabledAtom,
} from "@/lib/jotai/sync-atoms";
import { MAX_MEMORY_CHARS, memoryToText, textToMemory } from "@/lib/memory";
import { encryptedSyncManager } from "@/lib/sync/encrypted-sync-manager";
import { settingsSyncManager } from "@/lib/sync/settings-sync-manager";

import { SettingsTarget } from "./settings-target";
import { ToolAccessSwitch } from "./tools/tool-controls";
import { TOOL_SETS } from "./tools/tools-metadata";

function formatDate(date: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(date));
}

export function AccountStatus() {
  const {
    user,
    isLoading: isAuthLoading,
    isSigningOut,
    signOut,
    customerState,
    billingLoading,
    billingError,
    refreshBilling,
  } = useWebAuth();

  useEffect(() => {
    refreshBilling();
  }, [refreshBilling]);

  const activeSubscription = useMemo(
    () => getActivePaidSubscription(customerState),
    [customerState],
  );

  const currentPlanName = activeSubscription
    ? getPlanNameForSubscription(activeSubscription)
    : "Free";

  const planStatus = useMemo(() => {
    if (!activeSubscription) {
      return "Upgrade to Pro for higher limits and premium features.";
    }
    if (activeSubscription.cancel_at_period_end) {
      return `Ends ${formatDate(activeSubscription.ends_at ?? activeSubscription.current_period_end)}.`;
    }
    if (String(activeSubscription.status) === "trialing" && activeSubscription.trial_end) {
      return `Trial ends ${formatDate(activeSubscription.trial_end)}.`;
    }
    return `Renews ${formatDate(activeSubscription.current_period_end)}.`;
  }, [activeSubscription]);

  const creditsResetDate = useMemo(() => {
    const periodEnd = getCreditsSubscription(customerState)?.current_period_end;
    return periodEnd ? formatDate(periodEnd) : null;
  }, [customerState]);

  const usageSummary = useMemo(() => {
    return getBillingUsageSummary(customerState);
  }, [customerState]);

  const isAccountProvisioning =
    Boolean(user) &&
    !billingLoading &&
    !billingError &&
    isAgentOneAccountProvisioning(usageSummary);

  return (
    <div className="flex flex-col gap-6">
      {isAuthLoading ? (
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-52" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
      ) : (
        <AuthStatusDisplay
          signedInAction={
            user ? (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={AGENT_ONE_DASHBOARD_URL} target="_blank" rel="noopener noreferrer">
                    <IconExternalLink data-icon="inline-start" />
                    <span>Account</span>
                    <span className="sr-only lg:not-sr-only">{" Dashboard"}</span>
                  </a>
                </Button>
                <Button variant="destructive" size="sm" onClick={signOut} disabled={isSigningOut}>
                  {isSigningOut ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <IconLogout data-icon="inline-start" />
                  )}
                  <span>Sign out</span>
                </Button>
              </div>
            ) : undefined
          }
        />
      )}
      {(user || isAuthLoading) && (
        <SettingsTarget id="setting-credits-used" className="flex flex-col gap-4">
          {isAuthLoading || billingLoading || (user && !customerState) ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Skeleton className="h-6 w-44" />
                  <Skeleton className="h-5 w-36" />
                </div>
                <Skeleton className="h-8 w-28 shrink-0" />
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-8" />
                </div>
                <Skeleton className="h-1 w-full" />
                <Skeleton className="h-4 w-40" />
              </div>
            </div>
          ) : billingError ? (
            <p className="text-muted-foreground text-sm">{billingError}</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <p className="font-medium">{`You're on the ${currentPlanName} Plan`}</p>
                  <p className="text-muted-foreground text-sm">{planStatus}</p>
                </div>
                <Button size="sm" asChild>
                  <a
                    href={activeSubscription ? AGENT_ONE_BILLING_URL : AGENT_ONE_UPGRADE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {activeSubscription ? (
                      <IconCreditCard data-icon="inline-start" />
                    ) : (
                      <IconRocket data-icon="inline-start" />
                    )}
                    <span>{activeSubscription ? "Manage Billing" : "Upgrade"}</span>
                  </a>
                </Button>
              </div>
              {isAccountProvisioning ? (
                <Alert>
                  <IconInfoCircle />
                  <AlertTitle>Account setup in progress</AlertTitle>
                  <AlertDescription>
                    Your account will be ready in a few minutes. AgentOne billing is still finishing
                    setup, so your credits have not appeared yet.
                  </AlertDescription>
                </Alert>
              ) : usageSummary ? (
                <Field>
                  <FieldLabel htmlFor="credits-used">
                    <span>Monthly credits used</span>
                    <span className="text-muted-foreground ml-auto">
                      {usageSummary.credited > 0
                        ? formatPercent(usageSummary.consumed / usageSummary.credited)
                        : formatPercent(0)}
                    </span>
                  </FieldLabel>
                  <Progress
                    id="credits-used"
                    value={
                      usageSummary.credited > 0
                        ? Math.min((usageSummary.consumed / usageSummary.credited) * 100, 100)
                        : 0
                    }
                  />

                  <FieldDescription>
                    {creditsResetDate
                      ? `${formatNumber(usageSummary.remaining)} credits remaining. Resets ${creditsResetDate}.`
                      : `${formatNumber(usageSummary.remaining)} credits remaining this month.`}
                  </FieldDescription>
                </Field>
              ) : (
                <p className="text-muted-foreground text-sm">No active usage meters.</p>
              )}
            </>
          )}
        </SettingsTarget>
      )}
    </div>
  );
}

function AccountSwitch({
  checked,
  onCheckedChange,
  signedOutHint,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  signedOutHint: string;
  label: string;
}) {
  const { user } = useWebAuth();

  return (
    <AdaptiveTooltip>
      <AdaptiveTooltipTrigger asChild>
        <span className="flex">
          <Switch
            checked={checked}
            onCheckedChange={onCheckedChange}
            disabled={!user}
            aria-label={label}
          />
        </span>
      </AdaptiveTooltipTrigger>
      {!user && <AdaptiveTooltipContent>{signedOutHint}</AdaptiveTooltipContent>}
    </AdaptiveTooltip>
  );
}

export function SyncControl() {
  const [syncEnabled, setSyncEnabled] = useAtom(syncEnabledAtom);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <>
      <AccountSwitch
        label="Synchronize my settings"
        checked={syncEnabled}
        onCheckedChange={(checked) => {
          if (checked) setDialogOpen(true);
          else setSyncEnabled(false);
        }}
        signedOutHint="Sign in to enable sync"
      />
      <EnableSyncDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onConfirm={(overwriteRemote) => settingsSyncManager.enable({ overwriteRemote })}
      />
    </>
  );
}

export function EncryptedSyncControl() {
  const status = useAtomValue(encryptedSyncStatusAtom);
  const { user } = useWebAuth();
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      {status === "locked" && user && (
        <Button variant="outline" size="xs" onClick={() => setDialogOpen(true)}>
          Unlock
        </Button>
      )}
      <AccountSwitch
        label="Sync keys and providers"
        checked={status !== "off"}
        onCheckedChange={(checked) => {
          if (checked) setDialogOpen(true);
          else void encryptedSyncManager.disable();
        }}
        signedOutHint="Sign in to use encrypted sync"
      />
      <EncryptedSyncDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}

const CHAT_SYNC_MODES: [ChatSyncMode, string][] = [
  ["off", "Off"],
  ["all", "All chats"],
  ["selected", "Only chats I choose"],
];

export function ChatSyncControl() {
  const { user } = useWebAuth();
  const [mode, setMode] = useAtom(chatSyncModeAtom);
  const canSyncChats = useCanSyncChats();
  const [pendingMode, setPendingMode] = useState<ChatSyncMode | null>(null);
  const value = canSyncChats ? mode : "off";

  return (
    <>
      <AdaptiveTooltip>
        <AdaptiveTooltipTrigger asChild>
          <span>
            <Select
              value={value}
              onValueChange={(next) => {
                const nextMode = next as ChatSyncMode;
                if (nextMode === "off" || value !== "off") setMode(nextMode);
                else setPendingMode(nextMode);
              }}
              disabled={!user}
            >
              <SelectTrigger className="w-full md:w-fit" aria-label="Sync chats">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CHAT_SYNC_MODES.map(([option, label]) => (
                    <SelectItem key={option} value={option}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </span>
        </AdaptiveTooltipTrigger>
        {!user && <AdaptiveTooltipContent>Sign in to sync chats</AdaptiveTooltipContent>}
      </AdaptiveTooltip>
      <ChatSyncDialog mode={pendingMode} onClose={() => setPendingMode(null)} />
    </>
  );
}

export function DeviceNameControl() {
  const [deviceName, setDeviceName] = useAtom(deviceNameAtom);
  const defaultDeviceName = useAtomValue(defaultDeviceNameAtom);

  return (
    <Input
      value={deviceName}
      onChange={(e) => setDeviceName(e.target.value)}
      placeholder={defaultDeviceName}
      maxLength={64}
      aria-label="Device name"
      className="w-full md:w-64"
    />
  );
}

export function GlobalAgentsFilesControl() {
  const [files, setFiles] = useAtom(globalAgentsFilesAtom);
  return <PathListEditor files={files} setFiles={setFiles} />;
}

export function GlobalSkillsFoldersControl() {
  const [folders, setFolders] = useAtom(globalSkillsFoldersAtom);
  return <PathListEditor files={folders} setFiles={setFolders} directory />;
}

export function MemoryControl() {
  const [memory, setMemory] = useAtom(settingAtoms.MEMORY);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ memory: string[]; basedOn: string }>();
  const savedText = memoryToText(memory);
  const changedWhileEditing = draft !== undefined && draft.basedOn !== savedText;

  const close = () => {
    setOpen(false);
    setDraft(undefined);
  };

  const save = () => {
    if (draft) setMemory(textToMemory(memoryToText(draft.memory).trim()));
    close();
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <IconBrain data-icon="inline-start" />
        Memory
      </Button>
      <ToolAccessSwitch toolIds={TOOL_SETS.memory} label="Allow AgentOne to store memories" />
      <Dialog open={open} onOpenChange={(nextOpen) => (nextOpen ? setOpen(true) : close())}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Memory</DialogTitle>
            <DialogDescription>
              Things AgentOne remembers about you across chats, like your preferences, goals, or
              ongoing projects.
            </DialogDescription>
          </DialogHeader>
          <MemoryEditor
            id="memory-control"
            memory={draft?.memory ?? memory}
            setMemory={(nextMemory) =>
              setDraft((prev) => ({ memory: nextMemory, basedOn: prev?.basedOn ?? savedText }))
            }
          />
          {changedWhileEditing && (
            <Alert>
              <AlertTitle>Memory changed as you edited</AlertTitle>
              <AlertDescription>
                Saving replaces that change with your version. Loading the latest discards your
                edits.
              </AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            {changedWhileEditing && (
              <Button variant="outline" className="sm:mr-auto" onClick={() => setDraft(undefined)}>
                Load Latest
              </Button>
            )}
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!draft}>
              {changedWhileEditing ? "Save Anyway" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MemoryEditor({
  id,
  memory,
  setMemory,
}: {
  id: string;
  memory: string[];
  setMemory: (memory: string[]) => void;
}) {
  const text = memoryToText(memory);
  const isOverLimit = text.length > MAX_MEMORY_CHARS;

  return (
    <div className="flex flex-col gap-2">
      <Textarea
        id={id}
        value={text}
        onChange={(event) => setMemory(textToMemory(event.target.value))}
        placeholder="Nothing saved yet. AgentOne adds key facts here as you chat, and you can write your own."
        maxLength={MAX_MEMORY_CHARS}
        aria-describedby={isOverLimit ? `${id}-description` : undefined}
        className="field-sizing-fixed h-72 max-h-[50svh] resize-y"
      />
      <div className="flex items-start justify-between gap-4">
        {isOverLimit && (
          <FieldDescription id={`${id}-description`}>
            This is over the limit. Nothing is lost, but it needs to be shortened before more can be
            added.
          </FieldDescription>
        )}
        <span className="text-muted-foreground ml-auto shrink-0 text-xs tabular-nums">
          {formatNumber(text.length)} / {formatNumber(MAX_MEMORY_CHARS)}
        </span>
      </div>
    </div>
  );
}
