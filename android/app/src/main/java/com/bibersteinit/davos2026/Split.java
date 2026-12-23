package com.bibersteinit.davos2026;

import java.math.BigDecimal;
import java.util.Locale;

/** Distribute the remainder in whole rappen, without floating-point rounding. */
final class Split {
    final int people, extra;
    final long each;

    Split(String input, int people) {
        String value = input.trim().replace(',', '.');
        if (!value.matches("[0-9]{1,8}([.][0-9]{0,2})?") || people < 1 || people > 99)
            throw new IllegalArgumentException();
        long cents = new BigDecimal(value).movePointRight(2).longValueExact();
        this.people = people;
        this.each = cents / people;
        this.extra = (int)(cents % people);
    }

    static String chf(long cents) {
        return String.format(Locale.ROOT, "CHF %d.%02d", cents / 100, cents % 100);
    }

    String detail() {
        if (extra == 0) return chf(each) + (people == 1 ? "" : " pro Person");
        return (people - extra) + " × " + chf(each) + "\n" + extra + " × " + chf(each + 1);
    }
}
