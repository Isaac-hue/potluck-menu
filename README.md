# POTLUCK — Isaac & Alex's Live Menu & Plate Queue

A playful retro-collage potluck menu and live plate-ordering web app built for **Isaac & Alex's Potluck** (Svetozara Markovića 84 · Sunday, December 20th at 7 p.m.).

## Features

- **Retro-Collage Zine Design**: Paper-textured theme matching the original potluck flyer, with a button to view the full invitation.
- **Guest Menu & Plate Builder (Zero Login)**:
  - Real-time food menu filterable by category (`Mains`, `Sides & Salads`, `Snacks`, `Desserts`, `Drinks`) and dietary tags (`Vegan`, `Vegetarian`, `Gluten-Free`, `Spicy`, `Nut-Free`, `Dairy-Free`).
  - Build a plate with quantities and an optional kitchen note, enter your name, and submit.
  - Track your active plates live (`Queued → Plating → Served`), cancel while queued, and order seconds anytime.
- **Host Dashboard (Google Sign-In)**:
  - **Serving Queue**: Live incoming plate queue sorted in order with 1-tap `Start Plating` and `Mark Served` actions.
  - **Menu Manager**: Fast dish logging form with instant `Available / Low / Out` toggles.
  - **Kitchen Open / Paused Toggle**: Control when orders are accepted with a custom pause banner message.

## Local Development

```bash
bun install
bun run build
npm start
```
