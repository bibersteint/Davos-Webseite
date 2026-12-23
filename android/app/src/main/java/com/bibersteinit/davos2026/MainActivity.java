package com.bibersteinit.davos2026;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;

public final class MainActivity extends Activity {
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        setContentView(R.layout.home);
        View root = findViewById(R.id.root);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            }
            return insets;
        });
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.requestApplyInsets();
        }
        bind(R.id.overview, Routes.HOME);
        bind(R.id.weather, Routes.WEATHER);
        bind(R.id.map, Routes.MAP);
        bind(R.id.board, Routes.BOARD);
        bind(R.id.media, Routes.MEDIA);
        bind(R.id.costs, Routes.COSTS);
        bind(R.id.help, Routes.HELP);
        if (saved == null) {
            shortcuts();
            handleShortcut(getIntent());
        }
    }

    private void bind(int id, Routes page) {
        findViewById(id).setOnClickListener(view -> open(page));
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleShortcut(intent);
    }

    private void handleShortcut(Intent intent) {
        // Never forward a caller's URI, extras or flags to the browser.
        Routes target = Routes.forAction(intent.getAction());
        if (target != null) open(target);
    }

    private void open(Routes page) {
        Uri url = Uri.parse(page.url());
        CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder()
                .setToolbarColor(getColor(R.color.ink)).build();
        CustomTabsIntent tab = new CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(colors)
                .setUrlBarHidingEnabled(true)
                .setShowTitle(true)
                .setShareState(CustomTabsIntent.SHARE_STATE_OFF)
                .build();
        // Share the user's browser profile with the installed web app when possible.
        String provider = CustomTabsClient.getPackageName(this,
                Collections.singletonList("com.android.chrome"));
        if (provider != null) {
            try {
                tab.intent.setPackage(provider);
                tab.launchUrl(this, url);
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
                // The provider might have been disabled after discovery.
            }
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException | SecurityException unavailable) {
            Toast.makeText(this, R.string.browser_missing, Toast.LENGTH_LONG).show();
        }
    }

    private ShortcutInfo shortcut(Routes page, int label, int icon) {
        return new ShortcutInfo.Builder(this, page.name())
                .setShortLabel(getString(label))
                .setIcon(Icon.createWithResource(this, icon))
                .setIntent(new Intent(this, MainActivity.class).setAction(page.action()))
                .build();
    }

    private void shortcuts() {
        ShortcutManager manager = getSystemService(ShortcutManager.class);
        if (manager == null) return;
        try {
            if (manager.isRateLimitingActive() || !manager.getDynamicShortcuts().isEmpty()) return;
            List<ShortcutInfo> links = Arrays.asList(
                    shortcut(Routes.WEATHER, R.string.weather, R.drawable.ic_weather),
                    shortcut(Routes.MAP, R.string.map, R.drawable.ic_map),
                    shortcut(Routes.BOARD, R.string.board, R.drawable.ic_board),
                    shortcut(Routes.HELP, R.string.help, R.drawable.ic_help));
            int count = Math.min(links.size(), manager.getMaxShortcutCountPerActivity());
            if (count > 0) manager.setDynamicShortcuts(links.subList(0, count));
        } catch (IllegalStateException | SecurityException | IllegalArgumentException unavailable) {
            // A restricted launcher should never prevent access via the dashboard.
        }
    }
}
