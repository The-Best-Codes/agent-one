import { EditorState, StateEffect, StateField, Transaction } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView } from "@codemirror/view";

const setPreviewRange = StateEffect.define<{ from: number; to: number } | null>();

const previewMark = Decoration.mark({ class: "opacity-70" });

const previewField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (value, transaction) => {
    const effect = transaction.effects.find((item) => item.is(setPreviewRange));
    if (!effect) return value.map(transaction.changes);
    return effect.value
      ? Decoration.set(previewMark.range(effect.value.from, effect.value.to))
      : Decoration.none;
  },
  provide: (field) => EditorView.decorations.from(field),
});

function getPreviewRange(state: EditorState) {
  const { value, from, to } = state.field(previewField).iter();
  return value && { from, to };
}

export const dictationPreview = [
  previewField,
  EditorState.changeFilter.of((transaction) => {
    const range = getPreviewRange(transaction.startState);
    const isUserEdit = transaction.annotation(Transaction.userEvent) !== undefined;
    return range && isUserEdit ? [range.from, range.to] : true;
  }),
];

function withLeadingSpace(state: EditorState, position: number, text: string) {
  const before = state.sliceDoc(position - 1, position);
  return before && !/\s/.test(before) ? ` ${text}` : text;
}

export function showDictationPreview(view: EditorView, text: string) {
  let range = getPreviewRange(view.state);
  if (!text && !range) return;
  if (!range) {
    view.dispatch(view.state.replaceSelection(""), { userEvent: "input" });
    range = view.state.selection.main;
  }
  const { from, to } = range;
  const { head } = view.state.selection.main;
  const insert = withLeadingSpace(view.state, from, text);
  const end = from + insert.length;
  view.dispatch({
    changes: { from, to, insert },
    selection: head >= from && head <= to ? { anchor: end } : undefined,
    effects: setPreviewRange.of(insert ? { from, to: end } : null),
    annotations: Transaction.addToHistory.of(false),
    scrollIntoView: true,
  });
}

export function finishDictationPreview(view: EditorView, text: string) {
  const range = getPreviewRange(view.state);
  const { head } = view.state.selection.main;
  const isCursorAtPreview = !range || (head >= range.from && head <= range.to);
  if (range) {
    view.dispatch({
      changes: range,
      effects: setPreviewRange.of(null),
      annotations: Transaction.addToHistory.of(false),
    });
  }
  if (!text) return;
  const { from, to } = range ? { from: range.from, to: range.from } : view.state.selection.main;
  const isBeforeSpace = /^\s/.test(view.state.sliceDoc(to, to + 1));
  const insert = withLeadingSpace(view.state, from, text) + (isBeforeSpace ? "" : " ");
  view.dispatch({
    changes: { from, to, insert },
    selection: isCursorAtPreview ? { anchor: from + insert.length } : undefined,
    userEvent: "input",
    scrollIntoView: true,
  });
}
