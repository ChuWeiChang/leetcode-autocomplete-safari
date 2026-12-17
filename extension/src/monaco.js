// Connects the engine to LeetCode's Monaco editor. Runs in the page's own
// JavaScript world, because that's where window.monaco lives.
(function () {
  'use strict';

  const { complete, languageFor, languages } = globalThis.__lcAutocomplete;

  const KINDS = {
    method: 'Method', function: 'Function', field: 'Field', variable: 'Variable', constant: 'Constant',
    class: 'Class', module: 'Module', keyword: 'Keyword', snippet: 'Snippet', text: 'Text',
  };

  const OPTIONS = {
    quickSuggestions: { other: true, comments: false, strings: false },
    suggestOnTriggerCharacters: true,
    // Enter still makes a new line when the suggestion wouldn't change anything.
    acceptSuggestionOnEnter: 'smart',
    // The engine already offers the words in the file.
    wordBasedSuggestions: 'off',
    // Typing ")" at the end of an inserted call steps over the one already there.
    autoClosingOvertype: 'always',
  };

  let current = null;

  // LeetCode loads Monaco late, and only on pages with an editor. It's a
  // single-page app, so keep looking.
  setInterval(() => {
    const { monaco } = window;
    if (monaco === current || !monaco?.editor?.onDidCreateEditor || !monaco.languages) return;
    current = monaco;
    connect(monaco);
  }, 500);

  function connect(monaco) {
    const registered = new Set();

    const refresh = (editor) => {
      const id = editor.getModel?.()?.getLanguageId();
      const lang = id && languageFor(id);
      if (!lang) return; // the test case box, for example
      if (!registered.has(id)) {
        registered.add(id);
        monaco.languages.registerCompletionItemProvider(id, provider(monaco, lang));
      }
      if (!suggestsWhileTyping(monaco, editor)) editor.updateOptions(OPTIONS);
    };

    const watch = (editor) => {
      if (!editor.onDidChangeModelLanguage) return;
      if (languageFor(editor.getModel?.()?.getLanguageId())) editor.updateOptions(OPTIONS);
      refresh(editor);
      editor.onDidChangeModel(() => refresh(editor));
      editor.onDidChangeModelLanguage(() => refresh(editor));
      // The page can turn suggestions back off when it re-renders.
      editor.onDidChangeConfiguration(() => refresh(editor));
    };

    monaco.editor.getEditors?.().forEach(watch);
    monaco.editor.onDidCreateEditor(watch);
  }

  function suggestsWhileTyping(monaco, editor) {
    const { EditorOption } = monaco.editor;
    const quick = editor.getOption(EditorOption.quickSuggestions);
    const other = typeof quick === 'object' ? quick.other : quick;
    return (other === true || other === 'on') && editor.getOption(EditorOption.suggestOnTriggerCharacters);
  }

  function provider(monaco, lang) {
    const { CompletionItemKind, CompletionItemInsertTextRule, CompletionTriggerKind } = monaco.languages;
    const hasPaths = lang === languages.cpp || lang === languages.rust || lang === languages.php;

    return {
      triggerCharacters: ['.', ...(lang.arrows ? ['>'] : []), ...(hasPaths ? [':'] : [])],

      async provideCompletionItems(model, position, context) {
        const result = complete(model.getLanguageId(), model.getValue(), model.getOffsetAt(position));
        // ">" and ":" are usually not member access.
        const stray = context.triggerKind === CompletionTriggerKind.TriggerCharacter && !result.member;
        if (stray || !result.items.length) return { suggestions: [] };

        const builtin = lang.family === 'js' ? await builtinNames(monaco, model, position) : null;
        const from = model.getPositionAt(result.start);
        const range = {
          startLineNumber: position.lineNumber, startColumn: from.column,
          endLineNumber: position.lineNumber, endColumn: model.getWordAtPosition(position)?.endColumn ?? position.column,
        };
        const arrow = result.arrow && [{
          range: { ...range, startColumn: from.column - 1, endColumn: from.column },
          text: '->',
        }];
        return {
          suggestions: result.items.filter((item) => !builtin?.has(item.label)).map((item, i) => ({
            label: item.label,
            kind: CompletionItemKind[KINDS[item.kind]],
            detail: item.detail,
            insertText: item.insert,
            insertTextRules: item.snippet ? CompletionItemInsertTextRule.InsertAsSnippet : undefined,
            // Members keep the data's order, which puts the common ones first.
            sortText: `${item.rank}${result.member ? String(i).padStart(4, '0') : item.label}`,
            range,
            additionalTextEdits: arrow || undefined,
          })),
        };
      },
    };
  }

  let builtinGaveUp = false;

  /**
   * Monaco can have its own JavaScript/TypeScript completions, and it merges
   * ours with them. Returns the names it already offers, to avoid listing them
   * twice, or null when that service isn't there.
   */
  async function builtinNames(monaco, model, position) {
    const ts = monaco.languages.typescript || monaco.typescript;
    const isJS = model.getLanguageId() === 'javascript';
    const defaults = isJS ? ts?.javascriptDefaults : ts?.typescriptDefaults;
    if (builtinGaveUp || !defaults || defaults.modeConfiguration?.completionItems === false) return null;
    const ask = async () => {
      const worker = await (isJS ? ts.getJavaScriptWorker() : ts.getTypeScriptWorker());
      const client = await worker(model.uri);
      const info = await client.getCompletionsAtPosition(model.uri.toString(), model.getOffsetAt(position));
      return new Set((info?.entries || []).map((e) => e.name));
    };
    const timeout = new Promise((resolve) => setTimeout(resolve, 3000, null));
    try {
      const names = await Promise.race([ask(), timeout]);
      builtinGaveUp = names === null;
      return names;
    } catch {
      return null;
    }
  }
})();
