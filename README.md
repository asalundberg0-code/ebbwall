# Ebbwall

A city and war game that runs from a medieval village to the space age. You rule one of eight kingdoms.

![A castle town in 1531](pictures/1-town.jpg)

## Play it

**On a Mac with Apple silicon (macOS 13.3 or later):** download `Ebbwall-mac.zip` from [Releases](../../releases/latest), open it and move Ebbwall to Applications. The app isn't registered with Apple, so the first time macOS will stop it: open System Settings, Privacy & Security, and choose Open Anyway.

**On another computer:** download `ebbwall4.html` from the same page and open it in a browser. It works offline and needs a mouse and keyboard.

A whole game is long: the test player, a program, needed about 22 to 23 hours. This is version 5.0.

## What's in it

- Seven ages, from the Middle Ages to space. Houses modernize, and the old castle stays in the middle
- Eight kingdoms to choose from, and 140 places on one map. You see only your home region at first
- A council: check a box for each job, and they do it, ask you first, or leave it to you
- A planning page before each attack, with your chance to win. Then lead the fight, watch it, or leave it to your general
- Nobody storms a wall without your word. If the chance gets much worse on the way, your men stop and ask
- Warnings say how likely you are to hold a place, and take you to the page where you plan its defense
- Big moments get a page of their own: a capital you take, a king you capture, your first train, the start of a new age
- Fleets, blockades and landings; roads and railways; later planes, drones and robots
- A great bomb, with a price: poisoned land, angry kings and an unhappy people
- Exile and ways back when you lose everything

![Storming a castle with ladders at night](pictures/2-ladders-at-night.jpg)

![Planning an attack on a castle](pictures/8-planning.jpg)

![The world map](pictures/7-map.jpg)

## How you win

Take the capital of each kingdom, or have its ruler swear loyalty to you, and keep it calm. In the space age, build the ship. It can leave once it is finished and all eight crowns are yours.

![A captured capital, and three ways to rule it](pictures/5-capital-card.jpg)

![A steam age city in winter](pictures/3-steam-age.jpg)

![The first train](pictures/4-first-train.jpg)

![A city in the space age](pictures/6-space-age.jpg)

## Keys

| Key | What it does |
|---|---|
| 1 2 3 4 | Build, Army, Kingdom, World |
| Space, + and - | Stop the clock, faster, slower |
| W A S D, Q and E, wheel | Move, turn, zoom |
| Tab, Y, H | Next army, next place, home |
| R, X | Turn a building, remove |
| F | Help on what you point at |
| P | Hide the buttons for a picture |

The full list is in the menu.

## Known limits

- Campaigns from version 4 do not carry over. Their files are left alone.
- It has been tested on one Mac, a MacBook Air with an M4 chip and 16 GB of memory. Big cities and big battles in the late ages are the hardest on it.
- In a browser there is room for about one long game. The Mac app keeps saves as files.
- The late ages need about 2 to 3 GB of memory. The Mac app keeps that steady over a long session. A browser may use much more, so reload the page now and then after saving.
- A test program has played it through. No person has played one game from start to finish yet.

## Build it

You need Node.js, and Xcode's command line tools for the Mac app.

```bash
npm install
node build.mjs
zsh mac/make.sh
```

`build.mjs` makes `ebbwall4.html`, and `make.sh` makes `build/Ebbwall.app`.

## Credits

3D drawing by [three.js](https://threejs.org), MIT license, see `THIRD-PARTY.md`. Made with Claude Code. No license is given for the rest of the code yet, so please ask before reusing it.
