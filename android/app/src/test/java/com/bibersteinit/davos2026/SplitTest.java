package com.bibersteinit.davos2026;
import static org.junit.Assert.*;
import org.junit.Test;

public class SplitTest {
    @Test public void exactAmounts() {
        assertEquals("CHF 21.25 pro Person",new Split("85,00",4).detail());
        assertEquals("2 × CHF 3.33\n1 × CHF 3.34",new Split("10",3).detail());
        for (int count = 1; count <= 99; count++) {
            Split value = new Split("1234.56",count);
            assertEquals(123456L, value.each * count + value.extra);
        }
    }
    @Test public void badAmounts(){
        for (String s : new String[]{"-1", "1.111","abc","..","5,6.7"}) {
            assertThrows(IllegalArgumentException.class, () -> new Split(s,4));
        }
    }
}
