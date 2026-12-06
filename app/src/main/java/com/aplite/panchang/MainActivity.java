package com.aplite.panchang;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {

    private static final int REQ_LOC = 7;
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);
        applyBars(isSystemNight());

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);

        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(), "AndroidLoc");
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Called from the page: window.AndroidLoc.request() */
    class Bridge {
        @JavascriptInterface
        public void request() {
            runOnUiThread(MainActivity.this::startLocation);
        }

        // Settings (city, theme, auto/manual) saved in the phone, so they survive app restarts.
        @JavascriptInterface
        public String load(String key) {
            return prefs().getString(key, null);
        }

        @JavascriptInterface
        public void save(String key, String value) {
            prefs().edit().putString(key, value).apply();
        }

        @JavascriptInterface
        public boolean isNight() {
            return isSystemNight();
        }

        @JavascriptInterface
        public void setBars(boolean dark) {
            runOnUiThread(() -> applyBars(dark));
        }
    }

    private SharedPreferences prefs() {
        return getSharedPreferences("panchang", MODE_PRIVATE);
    }

    private boolean isSystemNight() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
    }

    private void applyBars(boolean dark) {
        int bg = dark ? 0xFF000000 : 0xFFEFEFF1;
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        web.setBackgroundColor(bg);
        View decor = getWindow().getDecorView();
        int flags = decor.getSystemUiVisibility();
        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(dark ? (flags & ~light) : (flags | light));
    }

    // Battery: stop all page work while the app is in the background.
    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) { web.onPause(); web.pauseTimers(); }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.resumeTimers(); web.onResume();
            web.evaluateJavascript("window.onAppResume && onAppResume()", null);
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (web != null) web.evaluateJavascript("window.onSysTheme && onSysTheme()", null);
    }

    private boolean hasPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean locSent;

    private void startLocation() {
        if (!hasPermission()) {
            requestPermissions(new String[]{
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOC);
            return;
        }
        try {
            final LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            Location best = null;
            for (String p : lm.getProviders(true)) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
            // A fix from the last 6 hours is good enough for a city-level panchang.
            if (best != null && System.currentTimeMillis() - best.getTime() < 6L * 3600 * 1000) {
                send(best);
                return;
            }
            final boolean net = lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            final boolean gps = lm.isProviderEnabled(LocationManager.GPS_PROVIDER);
            if (!net && !gps) {
                if (best != null) send(best); else error("off");
                return;
            }
            locSent = false;
            final Location fallback = best;
            final LocationListener listener = new LocationListener() {
                @Override public void onLocationChanged(Location l) {
                    lm.removeUpdates(this);
                    if (!locSent) { locSent = true; send(l); }
                }
                @Override public void onStatusChanged(String p, int st, Bundle b) { }
                @Override public void onProviderEnabled(String p) { }
                @Override public void onProviderDisabled(String p) { }
            };
            // Ask both; whichever answers first wins, then both stop.
            if (net) lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 0, 0, listener, Looper.getMainLooper());
            if (gps) lm.requestLocationUpdates(LocationManager.GPS_PROVIDER, 0, 0, listener, Looper.getMainLooper());
            web.postDelayed(() -> {
                lm.removeUpdates(listener);
                if (!locSent) {
                    locSent = true;
                    if (fallback != null) send(fallback); else error("timeout");
                }
            }, 30000);
        } catch (SecurityException e) {
            error("permission");
        } catch (Exception e) {
            error("off");
        }
    }

    private void send(Location l) {
        web.evaluateJavascript("window.onNativeLoc && onNativeLoc(" + l.getLatitude() + "," + l.getLongitude() + ")", null);
    }

    private void error(String why) {
        web.evaluateJavascript("window.onNativeLocErr && onNativeLocErr('" + why + "')", null);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_LOC) {
            if (hasPermission()) startLocation(); else error("permission");
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.onBack ? onBack() : false", v -> {
            if (!"true".equals(v)) MainActivity.super.onBackPressed();
        });
    }
}
