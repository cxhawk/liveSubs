# Live Subtitles and Lower Third

Wanna add subtitles and lower third easily in your live stream? This tool is great to be used with a video switcher like the ATEM Minis. Make sure this source is configured to be chroma keyed with the background color in settings.

Download binaries from the [release pages](https://github.com/cxhawk/liveSubs/releases) or watch a [demo video](https://www.youtube.com/watch?v=VRKMu4GUEhE).

## Features
- Import subtitles by lines in a batch and go through them one by one
- Design multiple lower third templates with background image and text format.
- Put any picture or video on screen with the positions and sizes of your choice.
- Use keyboard shortcut keys to control the display content.
- Available on Apple Silicon Macs, 64-bit Windows, and 64-bit Raspberry Pi OS.

## Tutorial
1. Launch app on your computer and then press Ctrl/Command + O to open the projection window (green screen)
2. If you have a second display with FHD resolution it should automatically went fullscreen on it. If not, you have to drag the projection window on to the target area and then double click the content area to go fullscreen. 
3. To show subtitles: in the main window, click on the + button in the subtitle section to add an episode (song/program/piece).
4. To show lower third, click on the + button in the lower third section to add an template. It will give you a default look, but you can customize it in the settings in it.
5. Click on an item in the table to show it, press Ctrl/Command + 1 or 2 to clear lower third or subtitles. If you want to temporarily hide everything, you can press Ctrl/Command + 0 to toggle the mute state.

## Syphon output on Apple Silicon

Enable **Preferences → General → Syphon Output** and select **Live Subs** in your Syphon receiver. The feed has a transparent background and carries subtitles, lower thirds, and media. Set **Syphon Resolution** to match your composition. Choose 1280 × 720 for a 720p Resolume composition or 1920 × 1080 for 1080p. The feed runs while Live Subs is open, even when the projection window is closed. The Mute control blanks both outputs.

## Screenshots

Create and design multiple lower third template
<img width="1136" alt="Screen Shot 2021-09-19 at 4 02 46 PM" src="https://user-images.githubusercontent.com/14524765/133945727-2f82b4d8-8363-4694-930f-50eac09ca27d.png">

Import subtitle lines in a batch and show them one by one by pressing the space bar
<img width="1136" alt="Screen Shot 2021-09-19 at 4 03 35 PM" src="https://user-images.githubusercontent.com/14524765/133945744-b81d132f-bf54-449e-9d75-276b3b59d6c0.png">

Image and video overlay
<img width="1136" alt="Screen Shot 2022-01-04 at 5 10 51 PM" src="https://user-images.githubusercontent.com/14524765/148147918-0de89834-d95f-4a32-83de-6a23cf5208e1.png">

subtitle on projection window
<img width="2048" alt="Screen Shot 2021-09-17 at 3 04 57 PM" src="https://user-images.githubusercontent.com/14524765/133858578-d05cd3f0-98b7-41bd-b8da-e0263132f38b.png">

default lower third on projection window
<img width="2048" alt="Screen Shot 2021-09-17 at 3 05 15 PM" src="https://user-images.githubusercontent.com/14524765/133858584-5293eb18-251a-48b0-8139-6a3eba07430c.png">

## Build from source

Live Subs uses Electron, Vue 3, Vite, Element Plus, and PixiJS. Install Node.js 24 LTS with nvm, then install the locked dependencies.

```sh
nvm use
npm ci
```

Start both the Vite development server and the Electron app.

```sh
npm run electron:serve
```

Check the source and build a local desktop package. The macOS build produces an Apple Silicon ZIP in `dist_electron` and requires macOS 13 or later. The Linux AppImage targets ARM64, which requires 64-bit Raspberry Pi OS on Raspberry Pi hardware.

```sh
npm run lint
npm run electron:build -- --publish never
```

For signed and notarized macOS builds, configure a Developer ID Application identity and [electron-builder's notarization credentials](https://www.electron.build/docs/features/code-signing/notarization/).
