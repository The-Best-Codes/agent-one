export function SubagentTask({ task }: { task: string }) {
  return (
    <div role="group" aria-label="Task" className="bg-secondary rounded-md px-2 py-1.5 text-base">
      <div className="scroll-fade-y max-h-32 overflow-y-auto wrap-anywhere whitespace-pre-wrap [--scroll-fade-reveal:--spacing(4)]">
        {task}
      </div>
    </div>
  );
}
