import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorView } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import { useAtomValue } from "jotai";
import { memo } from "react";

import { createChatMentionChips } from "@/components/composer/composer-mentions";
import { useSidePanelChatId } from "@/contexts/side-panel/side-panel-hooks";
import { useTheme } from "@/hooks/use-theme";
import { settingAtoms } from "@/lib/jotai/settings-atoms";

export const PerformantMarkdown = memo(
  ({ content, maxHeight }: { content: string; maxHeight?: string }) => {
    const chatId = useSidePanelChatId();
    const { resolvedTheme } = useTheme();
    const markdownHighlighting = useAtomValue(settingAtoms.MARKDOWN_HIGHLIGHTING);
    const editorTheme = EditorView.theme({
      "&": {
        border: "none",
        backgroundColor: "transparent !important",
      },
      "&.cm-focused": {
        outline: "none",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "inherit",
      },
      ".cm-content": {
        padding: "0px",
        color: "var(--foreground);",
      },
    });

    return (
      <div className="overflow-hidden">
        <CodeMirror
          theme={resolvedTheme === "dark" ? "dark" : "light"}
          value={content || "No content detected to display"}
          maxHeight={maxHeight || "384px"}
          className="w-full bg-transparent text-sm"
          extensions={[
            ...(markdownHighlighting ? [markdown({ base: markdownLanguage })] : []),
            editorTheme,
            EditorView.lineWrapping,
            EditorView.editable.of(false),
            createChatMentionChips(chatId),
          ]}
          readOnly={true}
          basicSetup={{
            lineNumbers: false,
            foldGutter: false,
            highlightActiveLine: false,
            highlightActiveLineGutter: false,
            highlightSelectionMatches: false,
            autocompletion: false,
            searchKeymap: false,
            lintKeymap: false,
            completionKeymap: false,
          }}
        />
      </div>
    );
  },
);

PerformantMarkdown.displayName = "PerformantMarkdown";
