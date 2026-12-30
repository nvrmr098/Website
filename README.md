# Nevil Maru, portfolio

A portfolio you walk through by scrolling. Six small 3D worlds, one day, one loop.

## Run it

Any static host works, GitHub Pages included. Locally:

```
python3 -m http.server
```

Then open http://localhost:8000. Opening `index.html` as a file does not work, because browsers block module scripts there.

## Change the words

| What | Where |
|---|---|
| English text | `index.html` |
| German text, projects, subtitles | `js/text.js` |
| CV | `assets/Lebenslauf_Nevil_Maru_IT_Support.pdf` |
| Colours, type, layout | `css/site.css` |

Every text in `index.html` with `data-t="name"` has its German version under the same name in `js/text.js`.

## How it works

| File | Job |
|---|---|
| `js/app.js` | page, scrolling, language, subtitles, form |
| `js/director.js` | cameras and the rings between the worlds |
| `js/stage.js` | drawing: reflections, glow, sharpening, relief from height maps |
| `js/core.js` | sky, salt floor, clouds, surfaces (plaster, metal, wood, cloth, terrazzo and more), loading |
| `js/worlds/` | one file per world |
| `js/net.js` | the neural network that draws the moon |
| `js/sound.js` | the generated sound |

Models and light are made with the Blender scripts in `source/` (Blender 4.5 as a Python module, `pip install bpy`). The light is path traced once and stored in textures without the paint. The page adds colour, relief and sheen on top, live. Run a `bake_*.py` script inside `source/` (for example `python bake_s1.py land`), then `python fill.py s1_land` to write the result to `assets/`. `detail.py` draws the surface textures and `tile.py` the salt crust.

The canvas always has the full resolution of the screen. `js/app.js` measures how long the graphics card needs for a frame and draws the picture larger than the screen when there is time to spare.

Without WebGL 2 the page falls back to still pictures. With reduced motion switched on, nothing flies.

Libraries and fonts are in the repository: three.js (MIT) and Anek by Ek Type (SIL Open Font License).
