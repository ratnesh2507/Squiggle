import { measureText } from "../elements/text";
import type { TextElement } from "../types";
import { commitHistory } from "./history";
import { useStore } from "./useStore";

export function startTextEditing(element: TextElement, isNew: boolean) {
  const s = useStore.getState();
  s.setSelected({});
  s.setEditingText({ element, isNew, text: element.text });
}

export function updateEditingText(text: string) {
  const s = useStore.getState();
  if (!s.editingText) return;
  s.setEditingText({ ...s.editingText, text });
}

// Safe to call more than once (blur + Escape can both fire).
export function commitTextEditing() {
  const s = useStore.getState();
  const editing = s.editingText;
  if (!editing) return;
  s.setEditingText(null); // clear first, so a second call is a no-op

  const { element, isNew } = editing;
  const text = editing.text.trimEnd();

  // empty: discard a new text, delete an existing one
  if (text.trim() === "") {
    if (!isNew) {
      s.deleteByIds({ [element.id]: true });
      commitHistory();
    }
    return;
  }

  const size = measureText(text, element.fontSize, element.fontFamily);

  if (isNew) {
    s.addElement({ ...element, text, ...size });
  } else if (text !== element.text) {
    s.updateElement(element.id, { text, ...size });
  }
  commitHistory(); // no-op if nothing changed

  s.setSelected({ [element.id]: true });
  s.setTool("select");
}
