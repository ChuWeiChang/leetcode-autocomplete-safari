# LeetCode Autocomplete for Safari

Code completion in the leetcode.com editor. It runs entirely in the page: no account, no network requests, no AI.

| Language | What you get |
| --- | --- |
| Python, C++, Java, JavaScript, TypeScript | Members based on the variable's type, standard library, names in your file, snippets |
| C, C#, Go, Rust, Kotlin, Swift, Ruby, PHP, Scala, Dart, Racket, Erlang, Elixir, SQL | Keywords, names in your file, snippets for some languages |

Types come from annotations, declarations, assignments, loops and LeetCode's own signatures. For example, `node` in `node = q.popleft()` is known to be a `TreeNode`. If a type can't be worked out, you get members of the common types, labelled with the type they belong to.

In C++, picking a member after `.` on a pointer changes the `.` to `->`.

## Install

> [!NOTE]
> With the quick install, Safari drops the extension every time it quits, because it isn't signed with an Apple certificate. To avoid this, [build a signed copy](#build-a-signed-copy). Otherwise, after reopening Safari:
> - **Homebrew:** turn on **Allow unsigned extensions** again and open the app once.
> - **From this repository:** add the `extension` folder again. Safari also removes it after 24 hours.

### Quick install

In Safari, open **Settings > Advanced** and turn on **Show features for web developers**. Then choose one of these:

**Homebrew** (macOS 26.5 or later)

```sh
brew install --cask chuweichang/tap/leetcode-autocomplete-safari
```

1. Open **LeetCodeAutocomplete** from Applications. macOS blocks it the first time: click **Done**, then go to **System Settings > Privacy & Security** and click **Open Anyway**.
2. In Safari, open **Settings > Developer** and turn on **Allow unsigned extensions**.

**From this repository**, without installing an app

1. Download or clone this repository.
2. In Safari, open **Settings > Developer**, click **Add Temporary Extension…**, and choose the `extension` folder.

Either way, finish in **Settings > Extensions**: turn on LeetCode Autocomplete, allow it on leetcode.com, and reload any open LeetCode tab.

### Build a signed copy

You need Xcode and an Apple ID. If you installed the Homebrew version, remove it first with `brew uninstall --cask leetcode-autocomplete-safari`.

The GitHub release workflow signs its app when both signing secrets are configured. When neither secret is configured, it uploads an unsigned app instead.

```sh
git clone https://github.com/ChuWeiChang/leetcode-autocomplete-safari.git
cd leetcode-autocomplete-safari
xcrun safari-web-extension-packager extension --macos-only --swift \
  --app-name LeetCodeAutocomplete \
  --bundle-identifier com.chuweichang.LeetCodeAutocomplete \
  --project-location xcode
```

The last command opens the project in Xcode. Open **Signing & Capabilities** and choose your team for both targets: the app and the extension. You only need to do this once.

Then build the app, copy it to Applications and open it, which is how Safari finds the extension:

```sh
xcodebuild -project xcode/LeetCodeAutocomplete/LeetCodeAutocomplete.xcodeproj \
  -scheme LeetCodeAutocomplete -configuration Release -derivedDataPath out build \
&& rm -rf /Applications/LeetCodeAutocomplete.app \
&& ditto out/Build/Products/Release/LeetCodeAutocomplete.app /Applications/LeetCodeAutocomplete.app \
&& open /Applications/LeetCodeAutocomplete.app
```

Finally, in Safari, open **Settings > Extensions**, turn on LeetCode Autocomplete, and allow it on leetcode.com.

To update later, run `git pull`, then the build command again.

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
