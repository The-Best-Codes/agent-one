import {
  IconDotsVertical,
  IconEdit,
  IconFolder,
  IconFolderOpen,
  IconPlus,
  IconTrash,
} from "@tabler/icons-react";
import { memo, useState } from "react";
import { Link } from "react-router";

import {
  AdaptiveTooltip,
  AdaptiveTooltipContent,
  AdaptiveTooltipTrigger,
} from "@/components/ui/adaptive-tooltip";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePersistence } from "@/contexts/persistence/persistence-hooks";
import { getLogger } from "@/lib/logger";
import { moveProject, type Project } from "@/lib/projects";
import { cn } from "@/lib/utils";

import { DeleteProjectDialog, ProjectDialog } from "./dialogs";

const logger = getLogger(import.meta.url);

const CHAT_DRAG_TYPE = "application/agent-one-chat";
const PROJECT_DRAG_TYPE = "application/agent-one-project";

let draggingProjectId: string | null = null;

interface ProjectItemProps {
  project: Project;
  collapsed: boolean;
  onToggle: (projectId: string) => void;
  onNewChat?: () => void;
  selectionMode?: boolean;
  chatCount: number;
  selectedCount: number;
  onSelectionToggle: (projectId: string) => void;
}

export const ProjectItem = memo(
  ({
    project,
    collapsed,
    onToggle,
    onNewChat,
    selectionMode,
    chatCount,
    selectedCount,
    onSelectionToggle,
  }: ProjectItemProps) => {
    const { setChatsProject } = usePersistence();
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isDragOver, setIsDragOver] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [dropPosition, setDropPosition] = useState<"before" | "after" | null>(null);

    return (
      <>
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <Button
              asChild
              variant="ghost"
              className={cn(
                "group/project-item relative mt-0.5 w-full justify-start pr-1 pl-2 transition-none",
                isDragOver && "bg-muted ring-ring ring-1",
                isDragging && "opacity-50",
              )}
            >
              <div
                draggable
                onDragStart={(e) => {
                  if (e.target !== e.currentTarget) return;
                  draggingProjectId = project.id;
                  e.dataTransfer.setData(PROJECT_DRAG_TYPE, project.id);
                  e.dataTransfer.effectAllowed = "move";
                  setIsDragging(true);
                }}
                onDragEnd={() => {
                  draggingProjectId = null;
                  setIsDragging(false);
                }}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes(PROJECT_DRAG_TYPE)) {
                    if (!draggingProjectId || draggingProjectId === project.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    const rect = e.currentTarget.getBoundingClientRect();
                    setDropPosition(e.clientY < rect.top + rect.height / 2 ? "before" : "after");
                    return;
                  }
                  if (!e.dataTransfer.types.includes(CHAT_DRAG_TYPE)) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "copy";
                  setIsDragOver(true);
                }}
                onDragLeave={() => {
                  setIsDragOver(false);
                  setDropPosition(null);
                }}
                onDrop={(e) => {
                  setIsDragOver(false);
                  setDropPosition(null);
                  const projectId = e.dataTransfer.getData(PROJECT_DRAG_TYPE);
                  if (projectId) {
                    e.preventDefault();
                    if (dropPosition) moveProject(projectId, project.id, dropPosition);
                    return;
                  }
                  const data = e.dataTransfer.getData(CHAT_DRAG_TYPE);
                  if (!data) return;
                  e.preventDefault();
                  try {
                    const { chatId } = JSON.parse(data) as { chatId: string };
                    setChatsProject([chatId], project.id);
                  } catch (error) {
                    logger.error("Failed to move dropped chat into project", error);
                  }
                }}
              >
                {dropPosition && (
                  <span
                    className={cn(
                      "bg-primary pointer-events-none absolute inset-x-1 h-0.5 rounded-full",
                      dropPosition === "before" ? "-top-0.5" : "-bottom-0.5",
                    )}
                  />
                )}
                <button
                  type="button"
                  className={cn(
                    "flex h-full min-w-0 flex-1 items-center gap-2 text-left",
                    !selectionMode &&
                      "group-hover/project-item:pr-14 group-has-focus-visible/project-item:pr-14 pointer-coarse:pr-14",
                    !selectionMode && isDropdownOpen && "pr-14",
                  )}
                  onClick={() => onToggle(project.id)}
                  aria-expanded={!collapsed}
                >
                  {collapsed ? (
                    <IconFolder className="text-muted-foreground size-4 shrink-0" />
                  ) : (
                    <IconFolderOpen className="text-muted-foreground size-4 shrink-0" />
                  )}
                  <span className="truncate">{project.name}</span>
                </button>
                {selectionMode && (
                  <>
                    {collapsed && selectedCount > 0 && (
                      <span className="text-muted-foreground shrink-0 text-xs font-normal">
                        {`${selectedCount} selected`}
                      </span>
                    )}
                    <Checkbox
                      checked={
                        selectedCount === 0 ? false : selectedCount === chatCount || "indeterminate"
                      }
                      disabled={chatCount === 0}
                      onCheckedChange={() => onSelectionToggle(project.id)}
                      aria-label={`Select all chats in ${project.name}`}
                      className="mr-0.5"
                    />
                  </>
                )}
                <ButtonGroup
                  className={cn(
                    "absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity duration-200 will-change-[opacity] group-hover/project-item:opacity-100 has-focus-visible:opacity-100 pointer-coarse:opacity-100",
                    isDropdownOpen && "opacity-100",
                    selectionMode && "hidden",
                  )}
                >
                  <AdaptiveTooltip>
                    <AdaptiveTooltipTrigger asChild>
                      <Button size="icon-xs" variant="secondary" asChild>
                        <Link
                          to={`/chat?project=${project.id}`}
                          onClick={onNewChat}
                          aria-label={`New chat in ${project.name}`}
                        >
                          <IconPlus />
                        </Link>
                      </Button>
                    </AdaptiveTooltipTrigger>
                    <AdaptiveTooltipContent>New chat in this project</AdaptiveTooltipContent>
                  </AdaptiveTooltip>
                  <DropdownMenu onOpenChange={setIsDropdownOpen}>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-xs" variant="secondary" aria-label="Project options">
                        <IconDotsVertical />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-auto min-w-max">
                      <DropdownMenuGroup>
                        <DropdownMenuItem onSelect={() => setShowEditDialog(true)}>
                          <IconEdit />
                          Edit Project
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setShowDeleteDialog(true)}
                        >
                          <IconTrash />
                          Delete Project
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ButtonGroup>
              </div>
            </Button>
          </ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuGroup>
              <ContextMenuItem asChild>
                <Link to={`/chat?project=${project.id}`} onClick={onNewChat}>
                  <IconPlus />
                  New Chat
                </Link>
              </ContextMenuItem>
              <ContextMenuItem onClick={() => setShowEditDialog(true)}>
                <IconEdit />
                Edit Project
              </ContextMenuItem>
              <ContextMenuItem variant="destructive" onClick={() => setShowDeleteDialog(true)}>
                <IconTrash />
                Delete Project
              </ContextMenuItem>
            </ContextMenuGroup>
          </ContextMenuContent>
        </ContextMenu>

        <ProjectDialog
          isOpen={showEditDialog}
          onClose={() => setShowEditDialog(false)}
          project={project}
        />

        <DeleteProjectDialog
          isOpen={showDeleteDialog}
          onClose={() => setShowDeleteDialog(false)}
          project={project}
        />
      </>
    );
  },
);

ProjectItem.displayName = "ProjectItem";
