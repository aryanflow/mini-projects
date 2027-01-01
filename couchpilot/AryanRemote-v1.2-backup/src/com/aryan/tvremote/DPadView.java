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

    DPadView(Context context, IntConsumer onKey) {
        super(context);
        this.onKey = onKey;
        setContentDescription("Direction pad");
    }

    @Override protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        cx = w / 2f;
        cy = h / 2f;
        r = Math.min(w, h) / 2f * 0.94f;
    }

    @Override protected void onDraw(Canvas c) {
        paint.setStyle(Paint.Style.FILL);
        paint.setColor(0xFFFFFFFF);
        paint.setShader(new LinearGradient(cx - r, cy - r, cx + r, cy + r, 0x30FFFFFF, 0x0AFFFFFF, Shader.TileMode.CLAMP));
        c.drawCircle(cx, cy, r, paint);
        paint.setShader(null);
        if (pressed != 0 && pressed != Protocol.OK) {
            float start = pressed == Protocol.RIGHT ? -45 : pressed == Protocol.DOWN ? 45 : pressed == Protocol.LEFT ? 135 : 225;
            paint.setColor(0x55FFFFFF);
            c.drawArc(new RectF(cx - r, cy - r, cx + r, cy + r), start, 90, true, paint);
        }
        float inner = r * 0.42f;
        paint.setColor(0xFFFFFFFF);
        if (pressed == Protocol.OK) {
            paint.setShader(new LinearGradient(cx - inner, cy, cx + inner, cy, Glass.VIOLET, Glass.CYAN, Shader.TileMode.CLAMP));
        } else {
            paint.setShader(new LinearGradient(cx - inner, cy - inner, cx + inner, cy + inner, 0x55FFFFFF, 0x18FFFFFF, Shader.TileMode.CLAMP));
        }
        c.drawCircle(cx, cy, inner, paint);
        paint.setShader(null);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(r * 0.008f);
        paint.setColor(0x45FFFFFF);
        c.drawCircle(cx, cy, r, paint);
        c.drawCircle(cx, cy, inner, paint);
        paint.setStyle(Paint.Style.FILL);

        paint.setColor(0xFFEDEEF3);
        paint.setTextAlign(Paint.Align.CENTER);
        paint.setTextSize(r * 0.14f);
        paint.setFakeBoldText(true);
        c.drawText("OK", cx, cy - (paint.ascent() + paint.descent()) / 2, paint);

        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(r * 0.022f);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
        paint.setColor(0xFFC3C6DA);
        float a = r * 0.07f;
        for (int i = 0; i < 4; i++) {
            c.save();
            c.rotate(i * 90, cx, cy);
            Path chevron = new Path();
            chevron.moveTo(cx - a, cy - r * 0.70f + a / 2);
            chevron.lineTo(cx, cy - r * 0.70f - a / 2);
            chevron.lineTo(cx + a, cy - r * 0.70f + a / 2);
            c.drawPath(chevron, paint);
            c.restore();
        }
    }

    private int keyAt(float x, float y) {
        float dx = x - cx, dy = y - cy;
        double d = Math.hypot(dx, dy);
        if (d > r) return 0;
        if (d < r * 0.42f) return Protocol.OK;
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
