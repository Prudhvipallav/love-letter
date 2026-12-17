# love-letter

**Live: [love-letter-2kv.pages.dev](https://love-letter-2kv.pages.dev/)**

An animated letter you send as a link. The person who opens it sees:

1. A drone shot glides down to a willow island on a lake at sunset: two people on one swing, bouquets flying in from both sides.
2. A small "glimpse" button. Tapping it closes the scene into a circle, and a lotus opens in a new circle.
3. The camera glides over a night lake. A rose rises out of the water, blooms, and its petals turn into a rotating heart.
4. The ending depends on the kind of letter:
   - **Couple:** the heart opens like a locket, the camera goes inside, finds a ring, sweeps from the side up over the top and closes in on the diamond.
   - **Friend / anyone else:** an envelope comes out of the heart, the flap lifts and the letter rises to the camera.
5. The sender's message, line by line.

Every scene is drawn in code characters: the willow is written in `leaf(){}`, the lake in `wave=sin()`, the rose in `rose(){}`, the heart in "I love you" in several languages, the ring in `cos()=sin()+`.

## Pages

- `/` (`index.html`): every template with a short preview clip, filtered by partner or friend.
- `/create?t=<template>` (`create.html`): names, genders and the message, then **Create link**.
- `/play#<card>` (`play.html`): the player the recipient opens.

## Links

The whole card (template, names, genders, message) travels inside the link's `#hash`. Nothing is stored on a server, and browsers never send the `#hash` part to one. The card is compressed (deflate) and scrambled with a salted keystream before base64url, so names and message are not readable in the link and two links for the same names look different. This hides them from a glance; it is not encryption, since the page has to read it back. Older plain base64 links still open.

Preview clips in `assets/previews/` are recorded from the player itself, frame by frame, with `window.__love.step()`.

## How it is built

- Plain HTML, CSS and JavaScript modules. No build step.
- `js/home.js`, `js/lotus.js`: the first two scenes, drawn with canvas 2D.
- `js/world.js`, `js/rose.js`, `js/heart.js`, `js/keepsakes.js`: the 3D part, with [three.js](https://threejs.org) (vendored in `vendor/three`, MIT).
- `js/glyphs.js`: the code-character pass. Each scene is drawn twice at low resolution, once as a picture and once as a material map (sky, water, leaf, rose, ...). A shader then writes the screen as a grid of monospace characters, taking colour from the picture and text from the material.
- `js/main.js`: the timeline. Everything runs off one clock, so the story can be stepped frame by frame for recording (`window.__love.step(seconds)`).

## Run locally

```
npx wrangler pages dev .
# open http://localhost:8788
```

## Deploy on Cloudflare Pages

Connect this repository in Cloudflare Pages with no build command and `/` as the output directory.

## Credits

The scene ideas and the code-character look come from pygame sketches by [Halil Colak](https://halilcolak.vercel.app/): a willow with a swing over a lake, a diamond ring, a lily and rose bouquet, a lotus on a moonlit lake, and a heart written in "I love you". This site rebuilds those ideas for the web; the sketches themselves are his work.

## License

[CC BY-NC 4.0](LICENSE). You may copy, remix and rebuild this for non-commercial use, as long as you credit the author and Halil Colak, link back here, and do not present it as your own. Selling it, or selling letters made with it, is not allowed. three.js in `vendor/three` keeps its MIT license.
