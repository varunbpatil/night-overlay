import GObject from "gi://GObject";
import St from "gi://St";
import Clutter from "gi://Clutter";
import Gio from "gi://Gio";

import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as PanelMenu from "resource:///org/gnome/shell/ui/panelMenu.js";
import * as PopupMenu from "resource:///org/gnome/shell/ui/popupMenu.js";
import * as Slider from "resource:///org/gnome/shell/ui/slider.js";

import {
  Extension,
  gettext as _,
} from "resource:///org/gnome/shell/extensions/extension.js";

const NightOverlayIndicator = GObject.registerClass(
  class NightOverlayIndicator extends PanelMenu.Button {
    _init(extension) {
      super._init(0.0, "Night Overlay");

      this._extension = extension;
      this._settings = extension.getSettings();

      // UI elements
      this._overlay = null;
      this._unredirectDisabled = false;

      // Create status area icon
      this._icon = new St.Icon({
        icon_name: "night-light-symbolic",
        style_class: "system-status-icon",
      });
      this.add_child(this._icon);

      // Set up menu
      this._createMenu();

      // Initialize overlay state from settings
      this._enabled = this._settings.get_boolean("enabled");
      this._opacity = this._settings.get_double("opacity");
      this._toggleItem.setToggleState(this._enabled);
      this._updateIconState();

      // Create or destroy overlay based on initial state
      if (this._enabled) {
        this._createOverlay();
      }
    }

    _createMenu() {
      // Create toggle switch for enabling/disabling the overlay
      this._toggleItem = new PopupMenu.PopupSwitchMenuItem(_("Enable Overlay"), false);

      // Update settings when toggle is changed
      this._toggleItem.connect("toggled", (item) => {
        this._settings.set_boolean("enabled", item.state);
      });

      // Override activate to prevent menu from closing when toggled
      this._toggleItem.activate = function (event) {
        this.toggle();
      };

      this.menu.addMenuItem(this._toggleItem);
      this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

      // Create opacity slider
      const opacityBox = new PopupMenu.PopupBaseMenuItem({
        activate: false,
        can_focus: false,
      });

      const opacityLabel = new St.Label({
        text: _("Opacity"),
        y_align: Clutter.ActorAlign.CENTER,
      });

      this._opacitySlider = new Slider.Slider(0);
      // Convert from 0.0-1.0 range to 0.1-0.9 range (preventing fully transparent or opaque)
      const currentOpacity = this._settings.get_double("opacity");
      this._opacitySlider.value = (currentOpacity - 0.1) / 0.8;

      this._opacitySlider.connect("notify::value", (slider) => {
        // Map slider value (0-1) to opacity range (0.1-0.9)
        const opacity = 0.1 + slider.value * 0.8;
        this._settings.set_double("opacity", opacity);
      });

      const opacitySliderBin = new St.Bin({
        child: this._opacitySlider,
        x_expand: true,
      });

      opacityBox.add_child(opacityLabel);
      opacityBox.add_child(opacitySliderBin);

      this.menu.addMenuItem(opacityBox);

      // Listen for settings changes and update state accordingly
      this._settings.connect("changed::enabled", () => {
        this._enabled = this._settings.get_boolean("enabled");
        this._toggleItem.setToggleState(this._enabled);
        this._updateIconState();

        if (this._enabled) {
          this._createOverlay();
        } else {
          this._destroyOverlay();
        }
      });

      this._settings.connect("changed::opacity", () => {
        this._opacity = this._settings.get_double("opacity");
        this._updateOverlayOpacity();
      });
    }

    _updateIconState() {
      // Visual feedback: full opacity when enabled, dimmed when disabled
      if (this._enabled) {
        this._icon.set_opacity(255);
      } else {
        this._icon.set_opacity(128);
      }
    }

    _createOverlay() {
      // Don't create overlay if already exists
      if (this._overlay) return;

      // Create full-screen overlay widget
      this._overlay = new St.Widget({
        style_class: "night-overlay",
        reactive: false,
        can_focus: false,
        track_hover: false,
      });

      // Prevent layout manager errors when added to top_window_group
      this._overlay.meta_window = null;

      // Add to top window group to ensure it's above all windows
      global.top_window_group.add_child(this._overlay);
      this._overlay.set_position(0, 0);
      this._overlay.set_size(global.screen_width, global.screen_height);

      // Disable unredirection to ensure overlay appears over fullscreen apps
      global.compositor.disable_unredirect();
      this._unredirectDisabled = true;

      // Ensure overlay is at the very top of the stacking order
      global.top_window_group.set_child_above_sibling(this._overlay, null);

      // Set initial opacity based on settings
      this._updateOverlayOpacity();

      // Fade in smoothly
      this._overlay.set_opacity(0);
      this._overlay.ease({
        opacity: Math.round(this._opacity * 255),
        duration: 500,
        mode: Clutter.AnimationMode.EASE_OUT_QUAD,
      });

      // Make overlay non-interactive so clicks pass through
      this._overlay.set_reactive(false);
    }

    _updateOverlayOpacity() {
      if (!this._overlay) return;

      // Update overlay opacity with smooth transition
      const targetOpacity = Math.round(this._opacity * 255);
      this._overlay.ease({
        opacity: targetOpacity,
        duration: 300,
        mode: Clutter.AnimationMode.EASE_OUT_QUAD,
      });
    }

    _destroyOverlay() {
      if (!this._overlay) return;

      // Fade out smoothly before destroying
      this._overlay.ease({
        opacity: 0,
        duration: 300,
        mode: Clutter.AnimationMode.EASE_IN_QUAD,
        onComplete: () => {
          // Re-enable unredirection for performance
          if (this._unredirectDisabled) {
            global.compositor.enable_unredirect();
            this._unredirectDisabled = false;
          }

          // Remove and destroy overlay widget
          if (this._overlay) {
            global.top_window_group.remove_child(this._overlay);
            this._overlay.destroy();
            this._overlay = null;
          }
        },
      });
    }

    destroy() {
      // Ensure unredirection is re-enabled on cleanup
      if (this._unredirectDisabled) {
        global.compositor.enable_unredirect();
        this._unredirectDisabled = false;
      }

      // Clean up overlay
      if (this._overlay) {
        global.top_window_group.remove_child(this._overlay);
        this._overlay.destroy();
        this._overlay = null;
      }

      super.destroy();
    }
  }
);

export default class NightOverlayExtension extends Extension {
  enable() {
    // Load theme for styling
    Main.loadTheme();

    // Set up GSettings schema for configuration
    const schemaSource = Gio.SettingsSchemaSource.new_from_directory(
      this.dir.get_child("schemas").get_path(),
      Gio.SettingsSchemaSource.get_default(),
      false
    );

    const schemaObj = schemaSource.lookup(
      "org.gnome.shell.extensions.night-overlay",
      true
    );

    if (!schemaObj) {
      throw new Error(
        `Schema org.gnome.shell.extensions.night-overlay could not be found for extension ${this.metadata.uuid}`
      );
    }

    this._settings = new Gio.Settings({
      settings_schema: schemaObj,
    });

    // Create and add the indicator to the status area
    this._indicator = new NightOverlayIndicator(this);
    Main.panel.addToStatusArea(this.uuid, this._indicator);
  }

  disable() {
    // Clean up indicator when extension is disabled
    if (this._indicator) {
      this._indicator.destroy();
      this._indicator = null;
    }

    this._settings = null;
  }

  getSettings() {
    return this._settings;
  }
}
