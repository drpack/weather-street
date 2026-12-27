package io.github.drpack.weatherstreet;

import org.junit.Test;
import java.util.Arrays;
import static org.junit.Assert.*;

public class OutfitSummaryTest {
    @Test public void showsAddedAndRemovedClothesInPlainLanguage() {
        assertEquals("Добавь: Снуд, Толстая шапка.\nМожно снять: Кепка.",
                OutfitSummary.difference(Arrays.asList("Футболка", "Кепка"),
                        Arrays.asList("Футболка", "Снуд", "Толстая шапка")));
        assertEquals("", OutfitSummary.difference(Arrays.asList("Футболка"), Arrays.asList("Футболка")));
    }
}
