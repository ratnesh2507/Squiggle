import { useEffect, useLayoutEffect, useRef } from "react";
import { TEXT_LINE_HEIGHT } from "../constants";
import { commitTextEditing, updateEditingText } from "../store/textEditing";
import { useStore } from "../store/useStore";

export function TextEditor() {
  const editing = useStore((s) => s.editingText);
  const scrollX = useStore((s) => s.scrollX);
  const scrollY = useStore((s) => s.scrollY);
  const zoom = useStore((s) => s.zoom);
  const ref = useRef<HTMLTextAreaElement>(null);

  const editingId = editing?.element.id;

  // Focus after the click's own focus handling is finished (hence the timeout).
  useEffect(() => {
    if (!editingId) return;
    const id = setTimeout(() => {
      const ta = ref.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, 0);
    return () => clearTimeout(id);
  }, [editingId]);

  // grow the box with its content
  useLayoutEffect(() => {
    const ta = ref.current;
    if (!ta) return;
    ta.style.width = "0px";
    ta.style.width = `${ta.scrollWidth + 4}px`;
    ta.style.height = "0px";
    ta.style.height = `${ta.scrollHeight}px`;
  }, [editing?.text, zoom, editingId]);

  if (!editing) return null;
  const { element } = editing;

  return (
    <textarea
      ref={ref}
      value={editing.text}
      onChange={(e) => updateEditingText(e.target.value)}
      onBlur={commitTextEditing}
      onKeyDown={(e) => {
        if (
          e.key === "Escape" ||
          (e.key === "Enter" && (e.ctrlKey || e.metaKey))
        ) {
          e.preventDefault();
          commitTextEditing();
        }
      }}
      wrap="off"
      spellCheck={false}
      style={{
        position: "fixed",
        left: element.x * zoom + scrollX,
        top: element.y * zoom + scrollY,
        font: `${element.fontSize * zoom}px ${element.fontFamily}`,
        lineHeight: TEXT_LINE_HEIGHT,
        color: element.strokeColor,
        caretColor: element.strokeColor,
        transform: `rotate(${element.angle}rad)`,
        // pivot where the canvas pivots: the center of the committed text box
        transformOrigin: `${(element.width * zoom) / 2}px ${(element.height * zoom) / 2}px`,
        zIndex: 20,
        margin: 0,
        padding: 0,
        border: 0,
        outline: "1px dashed #818cf8",
        outlineOffset: 4,
        background: "transparent",
        resize: "none",
        overflow: "hidden",
        whiteSpace: "pre",
      }}
    />
  );
}
