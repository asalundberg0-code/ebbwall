# Ebbwall

A medieval city and castle game. Grow a small keep into a walled city, then take the castles of seven rival lords, all on one map.

![Storming a castle](pictures/storming-a-castle.png)

## Play it

**On a Mac with Apple silicon (macOS 13 or later):** download `Ebbwall-mac.zip` from [Releases](../../releases/latest), open it and move Ebbwall to Applications. The app isn't registered with Apple, so the first time macOS will stop it: open System Settings, Privacy & Security, and choose Open Anyway.

**On another computer:** download `ebbwall4.html` from the same page and open it in a browser. It works offline and needs a mouse and keyboard. It has mainly been tested on a Mac laptop.

## What's in it

- One long campaign, with four levels of difficulty and an endless mode after you win
- Walls, towers, gates, moats and marsh that you place yourself
- A council that runs the kingdom by your ranked goals, as much or as little as you like
- Guards who hold your walls, and field armies that march out and storm castles
- Food chains, seasons, day and night, named townspeople and a ruling family
- 30 inventions, six great works, and three levels for every building

![A winter night](pictures/winter-night.png)

![The council](pictures/council.png)

## Build it

You need Node.js, and Xcode's command line tools for the Mac app.

```bash
npm install
node build.mjs
zsh mac/make.sh
```

`build.mjs` makes `ebbwall4.html`, and `make.sh` makes `build/Ebbwall.app`.

## Credits

3D drawing by [three.js](https://threejs.org), MIT licence, see `THIRD-PARTY.md`. Made with Claude Code. No licence is given for the rest of the code yet, so please ask before reusing it.
