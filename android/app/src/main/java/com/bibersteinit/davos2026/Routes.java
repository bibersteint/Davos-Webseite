package com.bibersteinit.davos2026;

/** Only these fixed destinations can be opened, including from Android shortcuts. */
enum Routes {
    HOME(""), WEATHER("berg"), MAP("ort"), BOARD("wand"),
    MEDIA("film"), COSTS("kosten"), HELP("hilfe");

    static final String ROOT = "https://biberstein-it.com/davos/";
    static final String PREFIX = "com.bibersteinit.davos2026.OPEN.";
    final String fragment;

    Routes(String fragment) { this.fragment = fragment; }

    String url() { return fragment.isEmpty() ? ROOT : ROOT + "#" + fragment; }

    String action() { return PREFIX + name(); }

    static Routes forAction(String action) {
        for (Routes route : values()) {
            if (route.action().equals(action)) return route;
        }
        return null;
    }
}
