package com.bibersteinit.davos2026;

import static org.junit.Assert.*;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import org.junit.Test;

public class RoutesTest {
    @Test public void onlyDavosOverHttps() {
        HashSet<String> urls = new HashSet<>();
        for (Routes route : Routes.values()) {
            URI url = URI.create(route.url());
            assertEquals("https://biberstein-it.com/davos/", url.resolve("/davos/").toString());
            assertEquals("/davos/", url.getRawPath());
            assertNull(url.getQuery());
            assertTrue(urls.add(route.url()));
            assertSame(route, Routes.forAction(route.action()));
        }
        assertEquals(7, urls.size());
    }
    @Test public void otherIntentsDoNotNavigate() {
        assertNull(Routes.forAction(null));
        assertNull(Routes.forAction("android.intent.action.MAIN"));
        assertNull(Routes.forAction("android.intent.action.VIEW"));
        assertNull(Routes.forAction(Routes.PREFIX + "https://example.org"));
        assertNull(Routes.forAction(Routes.MAP.action() + "/other"));
    }
    @Test public void destinationsExistInTheExport() throws Exception {
        Path web = java.nio.file.Paths.get(System.getProperty("davos.web"));
        String page = new String(Files.readAllBytes(web.resolve("home.html")), java.nio.charset.StandardCharsets.UTF_8);
        String guide = new String(Files.readAllBytes(web.resolve("help/guide.js")), java.nio.charset.StandardCharsets.UTF_8);
        String manifest = new String(Files.readAllBytes(web.resolve("manifest.webmanifest")), java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(manifest.matches("(?s).*\"start_url\"\\s*:\\s*\"/davos/\".*"));
        for (Routes route : Routes.values()) {
            if (route == Routes.HOME) continue;
            if (route == Routes.HELP) assertTrue(guide.contains("#" + route.fragment));
            else assertTrue(route.name(), page.contains("data-page=\"" + route.fragment + "\""));
        }
    }
}
