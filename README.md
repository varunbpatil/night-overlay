# Night Overlay GNOME Shell Extension

Translucent overlay for night and low-light conditions to reduce eye strain. Tested on GNOME 48 and 49.

## Features

- **Adjustable Opacity** - Control overlay darkness with a slider (10% to 90%)
- **Status Area Integration** - Toggle overlay on/off directly from the top panel
- **Works with Fullscreen Apps** - Overlay appears above all windows, including fullscreen video
- **Smooth Animations** - Polished fade-in/fade-out transitions
- **Non-Interactive Overlay** - Clicks pass through to applications underneath
- **Safety Features** - Prevents fully opaque overlay to ensure usability

## Installation

```bash
git clone https://github.com/varunbpatil/night-overlay.git ~/.local/share/gnome-shell/extensions/night-overlay@varunbpatil
cd ~/.local/share/gnome-shell/extensions/night-overlay@varunbpatil
glib-compile-schemas schemas/
```

## Enabling the Extension

1. Restart GNOME Shell:
   - **Wayland**: Log out and log back in
   - **X11**: Press `Alt+F2`, type `r`, and press Enter
2. Enable the extension:
   - Using GNOME Extensions app, or
   - Command line: `gnome-extensions enable night-overlay@varunbpatil`

## Usage

1. Click on the night light icon in the top panel
2. Toggle "Enable Overlay" to show/hide the overlay
3. Adjust the opacity slider to your preferred darkness level
4. The overlay will remain active until you disable it

## Requirements

- GNOME 48/49
- `glib-compile-schemas` (usually included with GNOME)
