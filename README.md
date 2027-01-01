# Dot Matrix Timer

A visual countdown timer that displays the remaining time in the current year using an interactive dot matrix display.

## Views

Switch with the buttons at the top. The page opens on Number the first time, then remembers your last view.

- **Number**: The year's dots spell the full days left while progress fills in behind them. Tap the panel to switch between days left, days gone and percent. Minutes and seconds spell their own numbers below.
- **Calendar**: One row of dots per month, with smaller dots for weekends. Slide a finger or the mouse along the dots to read any day. Hours, minutes and seconds sit below.
- **Zoom**: One grid at a time. Tap a dot to open the month, day, hour or minute inside it, and tap a name in the trail to zoom back out.

In every view, lit dots have passed and the pulsing dot is now.

## Features

- **Time left or gone**: Tap the countdown at the top right to flip it
- **Themes and fonts**: Twelve neon themes and six fonts, remembered between visits
- **Automatic Year**: Follows your device's clock and rolls over at midnight on New Year's, leap years included
- **Responsive Design**: Each view fits on one phone screen

## How to Use

Open `index.html` in a modern web browser.

- **Left/Right arrows**: Switch color theme (or move between days when the calendar is focused)
- **Spacebar**: Toggle minimal mode, which shows only the dots and clock
- **Double-click** an empty area: Enter/exit fullscreen
- **R key**: Reload

## Color Scheme

- **Background**: Near-black (#0a0a0a)
- **Active Dots**: The theme color, bright green (#00ff41) by default
- **Current Dot**: Orange (#ff7a3d), or a contrasting color in warm themes
- **Inactive Dots**: Dark gray (#3d3d3d)
- **Text**: White (#ffffff)

## Browser Compatibility

Works in all modern browsers that support:
- CSS Grid
- CSS animations and `color-mix()`
- ES6 JavaScript
- Fullscreen API

## File Structure

```
dot-matrix-timer/
├── index.html      # Main HTML structure
├── style.css       # Styling and animations
├── script.js       # Timer logic and interactions
└── fonts/          # Pixel fonts
```