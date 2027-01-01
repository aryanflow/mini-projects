package com.aryan.tvremote;

import android.content.res.ColorStateList;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;

/** Every colour and surface in one place, in a light and a dark version. */
final class Theme {
    static final int ACCENT = 0xFF6253F5, ACCENT_2 = 0xFF8A5CF6;

    final boolean dark;
    final int bg, surface, line, text, dim, press;
    private final float density;

    Theme(boolean dark, float density) {
        this.dark = dark;
        this.density = density;
        bg = dark ? 0xFF0D0E13 : 0xFFF1F2F7;
        surface = dark ? 0xFF1B1D26 : 0xFFFFFFFF;
        line = dark ? 0x1FFFFFFF : 0x0F14151A;
        text = dark ? 0xFFF4F5F9 : 0xFF15161C;
        dim = dark ? 0xFF9CA0B2 : 0xFF666A7B;
        press = dark ? 0x336253F5 : 0x226253F5;
    }

    Drawable backdrop() {
        return new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{dark ? 0xFF171532 : 0xFFE6E4FB, bg, bg});
    }

    RippleDrawable surface(int radius) {
        GradientDrawable g = shape(radius);
        g.setColor(surface);
        g.setStroke(Math.max(1, Math.round(density)), line);
        return ripple(g, null);
    }

    RippleDrawable accent(int radius) {
        GradientDrawable g = shape(radius);
        g.setOrientation(GradientDrawable.Orientation.LEFT_RIGHT);
        g.setColors(new int[]{ACCENT, ACCENT_2});
        return ripple(g, null);
    }

    RippleDrawable clear(int radius) {
        GradientDrawable mask = shape(radius);
        mask.setColor(0xFFFFFFFF);
        return ripple(null, mask);
    }

    private GradientDrawable shape(int radius) {
        GradientDrawable g = new GradientDrawable();
        g.setCornerRadius(radius * density);
        return g;
    }

    private RippleDrawable ripple(Drawable content, Drawable mask) {
        return new RippleDrawable(ColorStateList.valueOf(press), content, mask);
    }
}
