# Operation Vandalur: Tiger Escape 🐅

![Operation Vandalur: Tiger Escape](assets/social-preview.jpg)

A top-down browser game set in Tamil Nadu. A tiger has escaped from Vandalur Zoo. You play the Forest Department officer who must track it at night, keep villagers safe, and bring it back **alive**.

**▶ Play:** https://vijayramesh26.github.io/Operation-Vandalur/

It runs in any modern browser on desktop and mobile and needs no install. On Android the game goes fullscreen and switches to landscape on your first tap. On iPhone, Safari does not allow web pages to go fullscreen, so tap **Share → Add to Home Screen** and open the game from that icon.

---

## How to play

Enter your name when you start: you play as **Forest Officer *your name***, and the CM, the news and the medal ceremony will use it. Change it any time on the title screen (tap your name, or press **O**).

1. **Track:** follow the pugmarks. Your heartbeat speeds up when the tiger is near. Use the drone to scan.
2. **Protect:** send villagers to the yellow evacuation bus. If panic reaches 100%, the mission fails.
3. **Contain:** place police barricades to block the tiger and stop traffic.
4. **Sedate:** choose a dart dose (Low / Med / High) and fire. Too much causes an overdose!
5. **Capture:** reach the sleeping tiger before it wakes up.

> ⚠️ A cornered tiger charges. Don't trap it against water, walls or barricades while you stand close.

### Gear
| Item | Effect |
|---|---|
| Net | Holds the tiger for 5 seconds |
| Bait | Lures the tiger to one spot |
| Flare | Lights up an area and keeps the tiger away |
| Dogs | Track the tiger and show it on the map for 16 seconds |

---

## Controls

### Keyboard and mouse
| Key | Action |
|---|---|
| W A S D / Arrows | Move |
| Shift | Run (scares the tiger) |
| Mouse / Left click | Aim / fire a tranquilizer dart |
| 1 / 2 / 3 | Dart dose: Low / Med / High |
| E | Evacuate villager / capture tiger |
| B | Police barricade |
| Q | Drone scan |
| C / F | Change gear / use gear |
| P / Esc | Pause menu |
| H | Help |
| M / N | Sound on/off / music on/off |
| Drag the minimap | Move it anywhere on screen |

### Touch
| Control | Action |
|---|---|
| Left side | Drag your thumb to move (push far to run) |
| Touch right side | Turn and aim (hold and drag to look around) — it does not fire |
| FIRE / DOSE / ACT | Fire toward your aim / change dose / evacuate or capture |
| BAR / DRONE | Barricade / drone scan |
| GEAR / ⇄ | Use gear / change gear |
| II / ? / SND | Pause / help / sound |

---

## Features

- **9 missions across Tamil Nadu:** Vandalur Forest, Kelambakkam Road, Guduvanchery Village, GST Road Railway Line, Lake & Marsh, Mudumalai Tiger Reserve, Ooty Tea Estate, OMR IT Corridor and Marina Beach (final).
- **Star ratings:** up to 3 stars per mission for speed, darts used and keeping panic low.
- **Endless mode:** random, harder rounds with a score and a saved high score.
- **Weather and time:** monsoon rain with lightning, and a night-to-dawn cycle that brings more villagers out.
- **Story scenes:** a prologue about T37 "Veeran", the tiger you must save; a press meet before each mission, TV news bulletins between missions, and an ending cutscene.
- **English and Tamil** text throughout.
- **Sound:** all music and sound effects are generated in the browser with the Web Audio API.
- **Touch support:** on-screen joystick and buttons for phones and tablets.
- **Progress saving:** unlocked missions, stars and high scores are saved in your browser.

---

## Run locally

No build step and no dependencies. It is plain HTML5 Canvas and JavaScript.

```bash
git clone https://github.com/vijayramesh26/Operation-Vandalur.git
cd Operation-Vandalur
# open index.html in a browser, or serve the folder:
python3 -m http.server 8000
# then visit http://localhost:8000
```

### Files
```
index.html   page and canvas
game.js      the whole game (rendering, levels, audio, input)
assets/      icons, social preview, photos/ (tiger photos), optional CM photo
```

---

## Credits

Tiger photos are from Wikimedia Commons and released under **CC0 (public domain)**:

- App icon, social preview and title screen: ["Tiger-ga7c0f1b70 1280.jpg"](https://commons.wikimedia.org/wiki/File:Tiger-ga7c0f1b70_1280.jpg)
- Capture news and mission success: ["Sleeping tiger up close (Unsplash).jpg"](https://commons.wikimedia.org/wiki/File:Sleeping_tiger_up_close_(Unsplash).jpg)
- CCTV news and mission failed: ["Tiger fangs (Unsplash).jpg"](https://commons.wikimedia.org/wiki/File:Tiger_fangs_(Unsplash).jpg)
- Prologue (cub): ["Tiger baby kanha NP.jpg"](https://commons.wikimedia.org/wiki/File:Tiger_baby_kanha_NP.jpg)
- Zoo release and final news: ["Tiger in a zoo (Unsplash).jpg"](https://commons.wikimedia.org/wiki/File:Tiger_in_a_zoo_(Unsplash).jpg)

---

## Disclaimer

This is a fan-made game and a work of fiction. All events, news channels and news stories in it are made up. It is not affiliated with or endorsed by the Government of Tamil Nadu, the Forest Department, Arignar Anna Zoological Park (Vandalur Zoo), or any person or organisation named in it.

No real animals were harmed. If you ever see a wild animal outside its habitat, keep your distance and call the Forest Department helpline.
