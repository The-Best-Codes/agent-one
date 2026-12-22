import { IconPuzzle } from "@tabler/icons-react";
import { platform } from "@tauri-apps/plugin-os";
import { useAtomValue } from "jotai";
import { Fragment, useState } from "react";
import { Link, useLocation } from "react-router";

import { ComputerUsePermissionRows } from "@/components/settings/permissions";
import { SettingsTarget } from "@/components/settings/settings-target";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "@/components/ui/item";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isComputerUseSupported } from "@/lib/computer-use";
import { settingAtoms } from "@/lib/jotai/settings-atoms";
import { getMergedEnabledTools } from "@/lib/settings/tools";

import { ToolAccessSwitch, ToolModeSelect } from "./tool-controls";
import { ToolLimits } from "./tool-limits";
import { BUILT_IN_TOOL_GROUPS, type BuiltInTool, TOOL_SETS } from "./tools-metadata";

function getVisibleGroups() {
  const computerUseSupported = isComputerUseSupported();
  return BUILT_IN_TOOL_GROUPS.map((group) => ({
    ...group,
    tools: group.tools.filter((tool) => tool.id !== "computer-use" || computerUseSupported),
  }));
}

function ToolRow({ tool }: { tool: BuiltInTool }) {
  const id = `built-in-tool-${tool.id}`;

  return (
    <SettingsTarget id={`setting-tool-${tool.id}`} className="rounded-none">
      <Item size="xs">
        <ItemContent>
          <ItemTitle>
            <label htmlFor={id}>{tool.label}</label>
          </ItemTitle>
          <ItemDescription className="line-clamp-3">
            {tool.description}
            {tool.page ? (
              <>
                {" "}
                {/* Wrapped so Item's blue link hover doesn't apply; matches links elsewhere. */}
                <span>
                  Manage them on the{" "}
                  <Link
                    to={tool.page.to}
                    className="hover:text-foreground underline underline-offset-3"
                  >
                    {tool.page.label}
                  </Link>{" "}
                  page.
                </span>
              </>
            ) : null}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          {tool.control ? (
            <tool.control id={id} label={tool.label} />
          ) : tool.approval ? (
            <ToolModeSelect
              id={id}
              toolIds={tool.access}
              approvalToolIds={tool.approval}
              label={tool.label}
              disableWarning={tool.disableWarning}
            />
          ) : (
            <ToolAccessSwitch
              id={id}
              toolIds={tool.access}
              label={tool.label}
              disableWarning={tool.disableWarning}
            />
          )}
        </ItemActions>
      </Item>
    </SettingsTarget>
  );
}

function ComputerUsePermissionsIfOn() {
  const enabledTools = getMergedEnabledTools(useAtomValue(settingAtoms.ENABLED_TOOLS));
  const enabled = TOOL_SETS.computerUse.every((toolId) => enabledTools[toolId]);
  if (!enabled || platform() !== "macos") return null;
  return <ComputerUsePermissionRows />;
}

function ToolList() {
  return getVisibleGroups().map((group) => (
    <section key={group.title} className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-xs font-medium">{group.title}</h3>
      <div className="rounded-lg border">
        {group.tools.map((tool, index) => (
          <Fragment key={tool.id}>
            {index > 0 ? <Separator /> : null}
            <ToolRow tool={tool} />
            {tool.id === "computer-use" ? <ComputerUsePermissionsIfOn /> : null}
          </Fragment>
        ))}
      </div>
    </section>
  ));
}

export function ToolsSettings() {
  const location = useLocation();
  const [tab, setTab] = useState("tools");
  const [seenTarget, setSeenTarget] = useState(location.key);

  // Search results for a tool row should land on the Tools tab even if Limits is open.
  if (seenTarget !== location.key) {
    setSeenTarget(location.key);
    if (location.hash.startsWith("#setting-tool-")) setTab("tools");
  }
  const [confirmLimits, setConfirmLimits] = useState(false);
  const [limitsConfirmed, setLimitsConfirmed] = useState(false);

  return (
    <>
      <Tabs
        value={tab}
        onValueChange={(next) => {
          if (next === "limits" && !limitsConfirmed) setConfirmLimits(true);
          else setTab(next);
        }}
        className="gap-4"
      >
        <TabsList variant="line" className="w-full justify-start border-b">
          <TabsTrigger value="tools" className="flex-none px-2">
            Tools
          </TabsTrigger>
          <TabsTrigger value="limits" className="flex-none px-2">
            Limits
          </TabsTrigger>
        </TabsList>
        {/* Kept mounted so settings search can find tool rows while Limits is open. */}
        <TabsContent
          value="tools"
          forceMount
          className="flex flex-col gap-4 data-[state=inactive]:hidden"
        >
          <ToolList />
        </TabsContent>
        <TabsContent value="limits" className="flex flex-col gap-4">
          <ToolLimits />
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirmLimits} onOpenChange={setConfirmLimits}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Change tool limits?</AlertDialogTitle>
            <AlertDialogDescription>
              We recommend keeping the defaults. Changing these can make replies worse, slower, or
              more expensive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setLimitsConfirmed(true);
                setTab("limits");
              }}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SettingsTarget id="setting-tools-extensions">
        <Alert>
          <IconPuzzle />
          <AlertTitle>Add more tools</AlertTitle>
          <AlertDescription>
            <p>
              Browse <Link to="/extensions">Extensions</Link> to add more tools and capabilities.
            </p>
          </AlertDescription>
        </Alert>
      </SettingsTarget>
    </>
  );
}
