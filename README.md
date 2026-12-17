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

## Pages

- `/` (`index.html`): every template with a short preview clip, filtered by partner or friend.
- `/create?t=<template>` (`create.html`): names, genders and the message, then **Create link**.
- `/l/<id>`: the short link the recipient opens. It plays `play.html` with the card from the link store.
- `/links` (`links.html`): the links made in this browser, with how often each was opened, when, on what kind of device and from which country, and whether it was watched to the end.
- `/play#<card>`: the same player with the whole card in the `#hash`. Used for previews, and as the fallback link when the link store is not set up.

## Link store and tracking

`functions/` holds Cloudflare Pages Functions backed by one Workers KV namespace bound as `LINKS`:

- `POST /api/links` stores a card and returns a short id and a secret key. The key stays in the sender's browser (localStorage) and is what lets them see stats or delete the link.
- `GET /api/card/:id` returns the card and counts an open (not when the sender's key is sent, and not for a replay in the same visit). `POST` marks the end as reached, `DELETE` with the key removes the link.
- `POST /api/stats` returns counts for the links whose keys are sent.

Without the `LINKS` binding the site still works: Create link falls back to a full `/play#...` link that is not tracked.

Preview clips in `assets/previews/` are recorded from the player itself, frame by frame, with `window.__love.step()`.

## How it is built

- Plain HTML, CSS and JavaScript modules. No build step.
- `js/home.js`, `js/lotus.js`: the first two scenes, drawn with canvas 2D.
- `js/world.js`, `js/rose.js`, `js/heart.js`, `js/keepsakes.js`: the 3D part, with [three.js](https://threejs.org) (vendored in `vendor/three`, MIT).
- `js/glyphs.js`: the code-character pass. Each scene is drawn twice at low resolution, once as a picture and once as a material map (sky, water, leaf, rose, ...). A shader then writes the screen as a grid of monospace characters, taking colour from the picture and text from the material.
- `js/main.js`: the timeline. Everything runs off one clock, so the story can be stepped frame by frame for recording (`window.__love.step(seconds)`).

## Run locally

```
npx wrangler pages dev . --kv LINKS
# open http://localhost:8788
```

## Deploy on Cloudflare Pages

Connect this repository in Cloudflare Pages with no build command and `/` as the output directory.

For tracking: in the Cloudflare dashboard create a KV namespace (Storage & databases, KV, Create), then in the Pages project open Settings, Bindings, Add, KV namespace, name it `LINKS` and pick that namespace. Redeploy once.
