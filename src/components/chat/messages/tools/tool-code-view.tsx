import { unifiedMergeView } from "@codemirror/merge";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import { memo, useEffect, useState } from "react";

import { useTheme } from "@/hooks/use-theme";
import { getLanguageExtension } from "@/lib/syntax-highlighter/language-extensions";

interface ToolCodeViewProps {
  path: string;
  content: string;
  original?: string;
}

const toText = (value: unknown) =>
  typeof value === "string" ? value : (JSON.stringify(value, null, 2) ?? "");

export const ToolCodeView = memo(({ path, content, original }: ToolCodeViewProps) => {
  const { resolvedTheme } = useTheme();
  const [languageExtension, setLanguageExtension] = useState<Extension | null>(null);

  useEffect(() => {
    void getLanguageExtension(path).then(setLanguageExtension);
  }, [path]);

  return (
    <div className="border-border max-h-72 w-full overflow-auto rounded-md border">
      <CodeMirror
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        value={toText(content)}
        className="w-full"
        extensions={[
          EditorView.editable.of(false),
          EditorView.lineWrapping,
          ...(original === undefined
            ? []
            : [
                unifiedMergeView({
                  original: toText(original),
                  highlightChanges: true,
                  gutter: true,
                  mergeControls: false,
                  collapseUnchanged: { margin: 3, minSize: 4 },
                }),
              ]),
          ...(languageExtension ? [languageExtension] : []),
        ]}
        readOnly
      />
    </div>
  );
});

ToolCodeView.displayName = "ToolCodeView";
