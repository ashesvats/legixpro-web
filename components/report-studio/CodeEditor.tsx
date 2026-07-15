"use client"

/**
 * Report Studio — CodeMirror 6 wrapper.
 *
 * Picks a language extension from the shared `FileType` (contract.ts) so the
 * tree, tabs, and this editor all agree on classification. Image/PDF files
 * never reach this component — the tab bar renders those via a preview pane
 * instead (see `isPreviewOnly` in the contract and `ReportEditorClient`).
 *
 * Styling uses the app's CSS variable tokens (var(--background) etc.) instead
 * of a hardcoded theme so light/dark both work, following the pattern in
 * components/template/editor/editor/CodeMirrorDslEditor.tsx.
 */

import { useEffect, useRef } from "react"
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands"
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language"
import { css } from "@codemirror/lang-css"
import { html } from "@codemirror/lang-html"
import { javascript } from "@codemirror/lang-javascript"
import { closePercentBrace, jinja } from "@codemirror/lang-jinja"
import { json } from "@codemirror/lang-json"
import { EditorState, type Extension } from "@codemirror/state"
import {
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view"
import type { FileType } from "@/lib/report-studio/contract"

function languageExtension(fileType: FileType): Extension {
  switch (fileType) {
    // Nunjucks is Jinja-syntax-compatible; mix Jinja's `{% %}` / `{{ }}`
    // grammar over the HTML base so both tag languages highlight together.
    case "njk":
      return [jinja({ base: html() }), closePercentBrace]
    case "html":
      return html()
    case "css":
      return css()
    case "js":
      return javascript()
    case "json":
      return json()
    default:
      return []
  }
}

const editorTheme = EditorView.theme({
  "&": {
    height: "100%",
    backgroundColor: "var(--background)",
    color: "var(--foreground)",
    fontSize: "13px",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-mono, ui-monospace, monospace)",
    lineHeight: "20px",
  },
  ".cm-content": {
    padding: "12px 0",
  },
  ".cm-gutters": {
    backgroundColor: "var(--background)",
    borderRight: "1px solid var(--border)",
    color: "var(--muted-foreground)",
  },
  ".cm-activeLine, .cm-activeLineGutter": {
    backgroundColor: "var(--accent)",
  },
  "&.cm-focused": {
    outline: "none",
  },
})

export interface CodeEditorProps {
  /** Report-relative path; used only to key editor recreation on tab switch. */
  path: string
  value: string
  fileType: FileType
  readOnly?: boolean
  onChange: (value: string) => void
}

export function CodeEditor({ path, value, fileType, readOnly = false, onChange }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  // Recreate the editor whenever the open file changes so the language
  // extension and document reset cleanly for the new tab.
  useEffect(() => {
    if (!hostRef.current) return

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        bracketMatching(),
        foldGutter(),
        indentOnInput(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        languageExtension(fileType),
        editorTheme,
        EditorView.lineWrapping,
        EditorState.readOnly.of(readOnly),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString())
          }
        }),
      ],
    })

    const view = new EditorView({ state, parent: hostRef.current })
    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, fileType, readOnly])

  // Keep the buffer in sync if `value` changes externally (e.g. after a save
  // round-trips new content, or an external revert).
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    if (value === view.state.doc.toString()) return
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: value },
    })
  }, [value])

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden" />
}
