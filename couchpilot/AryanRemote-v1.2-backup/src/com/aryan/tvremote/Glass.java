package com.aryan.tvremote;

import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;

/** The glass look: a glowing gradient backdrop and translucent panes with a light rim. */
final class Glass {
    static final int TOP = 0xFF171338, BOTTOM = 0xFF07111F, VIOLET = 0xFF9D7BFF, CYAN = 0xFF4FD8EB;

    static RippleDrawable pane(float radius, float density) {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{0x30FFFFFF, 0x0CFFFFFF});
        g.setCornerRadius(radius);
        g.setStroke(Math.max(1, Math.round(density)), 0x38FFFFFF);
        return ripple(g);
    }

    static RippleDrawable accent(float radius) {
        GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{VIOLET, CYAN});
        g.setCornerRadius(radius);
        return ripple(g);
    }

    private static RippleDrawable ripple(GradientDrawable g) {
        return new RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), g, null);
    }

    static final class Backdrop extends Drawable {
        private final Paint base = new Paint();
        private final Paint[] glows = {new Paint(1), new Paint(1), new Paint(1)};
        private final float[][] spots = new float[3][3];

        @Override protected void onBoundsChange(Rect b) {
            float w = b.width(), h = b.height();
            base.setShader(new LinearGradient(0, 0, 0, h, TOP, BOTTOM, Shader.TileMode.CLAMP));
            float[][] at = {{0.95f, 0.08f, 0.85f}, {0.0f, 0.48f, 0.95f}, {0.85f, 0.92f, 0.8f}};
            int[] colours = {0x886D4AFF, 0x6600B8D4, 0x66E0408F};
            for (int i = 0; i < 3; i++) {
                spots[i][0] = at[i][0] * w;
                spots[i][1] = at[i][1] * h;
                spots[i][2] = Math.max(1, at[i][2] * w);
                glows[i].setShader(new RadialGradient(spots[i][0], spots[i][1], spots[i][2],
                        colours[i], colours[i] & 0x00FFFFFF, Shader.TileMode.CLAMP));
            }
        }

        @Override public void draw(Canvas c) {
            c.drawRect(getBounds(), base);
            for (int i = 0; i < 3; i++) c.drawCircle(spots[i][0], spots[i][1], spots[i][2], glows[i]);
        }

        @Override public void setAlpha(int alpha) { }
        @Override public void setColorFilter(ColorFilter filter) { }
        @Override public int getOpacity() { return PixelFormat.OPAQUE; }
    }
}
