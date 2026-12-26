# AgentOne

## Prerequisites

- Node.js
- npm
- Bun https://bun.com/
- Rust & Tauri https://tauri.app/start/prerequisites/

## Installation

Clone the repository using the following command:

```bash
git clone https://github.com/The-Best-Codes/agent-one.git
```

Install dependencies:

```bash
cd agent-one
bun install
```

Run the application:

```bash
bun run tauri dev
```

## Linting with OXLint (unstable)

Install `oxlint-tsgolint` without saving it to the package.json:

```bash
bun install --no-save oxlint-tsgolint
```

Run the linter:

```bash
bunx oxlint --type-aware
```

Or without types:

```bash
bunx oxlint
```

## Running react-doctor

Run the react-doctor linter:

```bash
bunx -y react-doctor@latest .
```

## Build

To build the application for production, run the following command:

```bash
bun run tauri build
```

You will need the [Tauri Prerequisites](https://tauri.app/start/prerequisites/) to build the application. On Windows, in addition to the prerequisites, you will need to install CMake, LLVM, and NASM as well.

- https://cmake.org/download/
- `winget install LLVM.LLVM`
- `winget install NASM.NASM`
- Also, make sure `git` is installed

On macOS, you will also need to install cmake. You can install brew and run `brew install cmake`.

### Android Build

Follow the steps in https://v2.tauri.app/start/prerequisites/#android. At the time of writing, that means running this after performing all SDK installations in Android Studio (yay -S android-studio on Arch):

```bash
export JAVA_HOME=/opt/android-studio/jbr
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk)"
```

When it says `export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk)"`, run that as-is, then run it with `ANDROID_NDK_HOME` in place of `NDK_HOME`.

Before running `bun run tauri android dev`, run `export BINDGEN_EXTRA_CLANG_ARGS="-target x86_64-linux-android24"` to set the target SDK version. (While we target 24 as the minimum SDK version currently, this may change in the future. If so, this should be updated.)

For my current Arch Linux setup, this amounts to:

```bash
export JAVA_HOME=/opt/android-studio/jbr
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk)"
export ANDROID_NDK_HOME="$NDK_HOME"
export BINDGEN_EXTRA_CLANG_ARGS="-target x86_64-linux-android24"
```

### Signing Updates

See https://tauri.app/plugin/updater/.

### Snapcraft

Snapcraft updates should happen automatically. If the token expires, log in to snapcraft and run this command to get a new secret:

```bash
snapcraft export-login --snaps=agent-one --channels=stable -
```

## Releasing

Every new version needs a matching update deployed to the website (www.agent-one.dev) before the release goes out, or AgentOne models will stop working for people on that version. Ask before publishing a release if you aren't sure the website is ready.

Releases are triggered by a `Release` [Git trailer](https://git-scm.com/docs/git-interpret-trailers) on the last commit of a push to `main`:

```bash
git commit -s -m "chore: bump version (1.4.0)" --trailer "Release: stable"
git commit -s -m "chore: bump version (1.4.0-1)" --trailer "Release: prerelease"
```

- Both build a draft release. Nothing ships until the draft is published on GitHub.
- Prerelease versions must look like `1.4.0-1`, since the Windows MSI bundler only accepts numeric prerelease identifiers.
- Published prereleases are mirrored to the public repo, but they aren't marked as latest (so the updater ignores them) and aren't sent to the Microsoft Store, AUR, or Snap Store.
- To release without a commit, run the `release` workflow manually on `main`.

## Updating Dependencies

- `bun update` and `cargo update` to update dependencies (safe)
- `cargo upgrade` to upgrade dependencies to the latest version (unsafe, test for breaking changes)
- `bunx npm-check-updates -u` to update dependencies to the latest version (unsafe, test for breaking changes)
- `bunx actions-up` to update actions in workflows (test manually in a PR)
- `bunx --bun shadcn@latest diff` to check for updates to UI components

## CI

- Rust checks will only run if `src-tauri/` or `.github/workflows/ci.yml` has changed. They run on PRs and on pushes to `main`.
- The other checks only run on PRs.
