package com.aryan.tvremote;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import java.util.function.IntConsumer;

/** Circular direction pad with OK in the middle. Holding a direction repeats it. */
final class DPadView extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final IntConsumer onKey;
    private int pressed;
    private float cx, cy, r;
    private final Runnable repeat = new Runnable() {
        @Override public void run() {
            fire(pressed);
            postDelayed(this, 130);
        }
    };

    private final Theme theme;

    DPadView(Context context, Theme theme, IntConsumer onKey) {
        super(context);
        this.theme = theme;
        setLayerType(LAYER_TYPE_SOFTWARE, null); // shadows on older Android
        this.onKey = onKey;
        setContentDescription("Direction pad");
    }

    @Override protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        cx = w / 2f;
        cy = h / 2f;
        r = Math.min(w, h) / 2f * 0.94f;
    }

    @Override protected void onDraw(Canvas c) {
        float inner = r * 0.44f;
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(theme.surface);
        paint.setShadowLayer(r * 0.07f, 0, r * 0.03f, theme.dark ? 0x66000000 : 0x22303050);
        c.drawCircle(cx, cy, r, paint);
        paint.clearShadowLayer();
        if (pressed != 0 && pressed != Protocol.OK) {
            float start = pressed == Protocol.RIGHT ? -45 : pressed == Protocol.DOWN ? 45 : pressed == Protocol.LEFT ? 135 : 225;
            paint.setColor(theme.press);
            c.drawArc(new RectF(cx - r, cy - r, cx + r, cy + r), start, 90, true, paint);
        }
        paint.setColor(0xFFFFFFFF);
        paint.setShader(new LinearGradient(cx - inner, cy - inner, cx + inner, cy + inner, Theme.ACCENT, Theme.ACCENT_2, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, pressed == Protocol.OK ? inner * 0.94f : inner, paint);
        paint.setShader(null);

        paint.setTextAlign(Paint.Align.CENTER);
        paint.setTextSize(r * 0.16f);
        paint.setFakeBoldText(true);
        c.drawText("OK", cx, cy - (paint.ascent() + paint.descent()) / 2, paint);

        paint.setColor(theme.dim);
        for (int i = 0; i < 4; i++) {
            c.save();
            c.rotate(i * 90, cx, cy);
            Path arrow = new Path();
            arrow.moveTo(cx - r * 0.065f, cy - r * 0.68f);
            arrow.lineTo(cx, cy - r * 0.76f);
            arrow.lineTo(cx + r * 0.065f, cy - r * 0.68f);
            arrow.close();
            c.drawPath(arrow, paint);
            c.restore();
        }
    }

    private int keyAt(float x, float y) {
        float dx = x - cx, dy = y - cy;
        double d = Math.hypot(dx, dy);
        if (d > r) return 0;
        if (d < r * 0.44f) return Protocol.OK;
        if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? Protocol.RIGHT : Protocol.LEFT;
        return dy > 0 ? Protocol.DOWN : Protocol.UP;
    }

    private void fire(int key) {
        performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
        onKey.accept(key);
    }

    @Override public boolean onTouchEvent(MotionEvent e) {
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                pressed = keyAt(e.getX(), e.getY());
                if (pressed == 0) return false;
                getParent().requestDisallowInterceptTouchEvent(true);
                fire(pressed);
                if (pressed != Protocol.OK) postDelayed(repeat, 420);
                break;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                removeCallbacks(repeat);
                pressed = 0;
                break;
            default:
                return true;
        }
        invalidate();
        return true;
    }

    @Override protected void onDetachedFromWindow() {
        removeCallbacks(repeat);
        super.onDetachedFromWindow();
    }
}
