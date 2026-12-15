# electron-syphon

This archive packages [kyeshmz/electron-syphon at 0032390](https://github.com/kyeshmz/electron-syphon/tree/003239002416999d54e9a45ebf170b1cb002fca6). The named npm package was unavailable at integration time. Live Subs installs the local archive as an optional dependency on Apple Silicon.

The archive uses the upstream ARM64 prebuilt addon and framework. Its JavaScript and declarations were compiled from the unmodified TypeScript sources with TypeScript 5.9.3 before running `npm pack --ignore-scripts`. The local package omits `binding.gyp` and the install script so packaging uses the shipped N-API binary. The upstream readme identifies the addon as MIT. The Syphon framework headers carry the Syphon BSD notice.
