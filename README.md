# LeetCode Autocomplete for Safari

Code completion in the leetcode.com editor. It runs entirely in the page: no account, no network requests, no AI.

| Language | What you get |
| --- | --- |
| Python, C++, Java, JavaScript, TypeScript | Members based on the variable's type, standard library, names in your file, snippets |
| C, C#, Go, Rust, Kotlin, Swift, Ruby, PHP, Scala, Dart, Racket, Erlang, Elixir, SQL | Keywords, names in your file, snippets for some languages |

Types come from annotations, declarations, assignments, loops and LeetCode's own signatures. For example, `node` in `node = q.popleft()` is known to be a `TreeNode`. If a type can't be worked out, you get members of the common types, labelled with the type they belong to.

In C++, picking a member after `.` on a pointer changes the `.` to `->`.

## Install

Requires macOS 26.5 or later.

```sh
brew install --cask chuweichang/tap/leetcode-autocomplete-safari
```

1. Open **LeetCodeAutocomplete** from Applications once, so Safari finds the extension.
2. In Safari, open **Settings > Extensions**, turn on LeetCode Autocomplete, and allow it on leetcode.com.
3. Reload any open LeetCode tab.

To update, run `brew upgrade --cask leetcode-autocomplete-safari`.

### Run from source

To try changes to the code, load the `extension` folder directly:

1. In Safari, open **Settings > Advanced** and turn on **Show features for web developers**.
2. Open **Settings > Developer**, click **Add Temporary Extension…**, and choose the `extension` folder.

Safari removes temporary extensions when it quits, or after 24 hours.

## Keys

| Key | Action |
| --- | --- |
| Enter or Tab | Accept |
| Tab | Next field in a snippet |
| Esc | Close the list |
| Control-Space | Open the list |

Snippets: `fori`, `forr`, `foreach`, `forin`, `forof`, `ifelse`, `grid`, `minheap` and more, depending on the language. They're defined in `extension/src/data.js`.

## License

Copyright © 2026 ChuWeiChang

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for the full text.
