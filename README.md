# LeetCode Autocomplete for Safari

Code completion in the leetcode.com editor. It runs entirely in the page: no account, no network requests, no AI.

| Language | What you get |
| --- | --- |
| Python, C++, Java, JavaScript, TypeScript | Members based on the variable's type, standard library, names in your file, snippets |
| C, C#, Go, Rust, Kotlin, Swift, Ruby, PHP, Scala, Dart, Racket, Erlang, Elixir, SQL | Keywords, names in your file, snippets for some languages |

Types come from annotations, declarations, assignments, loops and LeetCode's own signatures. For example, `node` in `node = q.popleft()` is known to be a `TreeNode`. If a type can't be worked out, you get members of the common types, labelled with the type they belong to.

In C++, picking a member after `.` on a pointer changes the `.` to `->`.

## Install

1. In Safari, open **Settings > Advanced** and turn on **Show features for web developers**.
2. Open **Settings > Developer**, click **Add Temporary Extension…**, and choose the `extension` folder.
3. In **Settings > Extensions**, make sure LeetCode Autocomplete is on, and allow it on leetcode.com.
4. Reload any open LeetCode tab.

Safari removes temporary extensions when it quits, or after 24 hours, so you then repeat step 2.

### Keeping it installed

This needs Xcode, which wraps the extension in a small Mac app:

```sh
xcrun safari-web-extension-packager extension --macos-only
```

Choose your team under **Signing & Capabilities** for both targets, then press Run. Without signing, Safari turns the extension off each time it quits.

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
