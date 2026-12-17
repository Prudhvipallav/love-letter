# love-letter

An animated letter you send as a link. The person who opens it sees:

1. A willow on a lakeshore at sunset, two people on one swing, bouquets flying in from both sides.
2. A small "glimpse" button. Tapping it closes the scene into a circle, and a lotus opens in a new circle.
3. The camera glides over a night lake. A rose rises out of the water, blooms, and its petals turn into a rotating heart.
4. The ending depends on the kind of letter:
   - **Couple:** the heart opens like a locket, the camera goes inside, finds a ring, sweeps from the side up over the top and closes in on the diamond.
   - **Friend / anyone else:** an envelope comes out of the heart, the flap lifts and the letter rises to the camera.
5. The sender's message, line by line.

Every scene is drawn in code characters: the willow is written in `leaf(){}`, the lake in `wave=sin()`, the rose in `rose(){}`, the heart in "I love you" in several languages, the ring in `cos()=sin()+`.

## Making a link

Open `create.html`, pick partner or friend, a template, both names and genders, edit the message, and copy the link.
The whole card is stored in the link's `#hash` (base64url JSON), so there is no server, database or login, and the message never reaches server logs.

## How it is built

- Plain HTML, CSS and JavaScript modules. No build step.
- `js/home.js`, `js/lotus.js`: the first two scenes, drawn with canvas 2D.
- `js/world.js`, `js/rose.js`, `js/heart.js`, `js/keepsakes.js`: the 3D part, with [three.js](https://threejs.org) (vendored in `vendor/three`, MIT).
- `js/glyphs.js`: the code-character pass. Each scene is drawn twice at low resolution, once as a picture and once as a material map (sky, water, leaf, rose, ...). A shader then writes the screen as a grid of monospace characters, taking colour from the picture and text from the material.
- `js/main.js`: the timeline. Everything runs off one clock, so the story can be stepped frame by frame for recording (`window.__love.step(seconds)`).

## Run locally

```
python3 -m http.server 8000
# open http://localhost:8000/create.html
```

## Deploy on Cloudflare Pages

Connect this repository in Cloudflare Pages with no build command and `/` as the output directory. `create.html` is then served at `/create`.
