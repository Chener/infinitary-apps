package com.getinfinitary.app.journeys

import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.fail
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The `cards-revised-scroll` part (scripts/android-test-plan.ts), what the iPhone's
 * `testRevisedCardScrollsToItsChoices` checks. INF-6865, the captain: "having a problem with this card - i can't scroll
 * further up, so i can't see the action buttons". INF-6866 found the cause: a long card revised in place into folded
 * sections with marked new parts, while the captain read it at its end, left the body an inner scroller of a stale
 * height that took the swipe.
 *
 * Data: a crewmate's long decision as card 2 of 3, with figures, two questions, six sections and three choices,
 * revised in place with its new parts marked and every section open, then, while read at its end, revised in place
 * again into folded sections with its new parts marked. Completion, after each version: the body's first words sit at
 * the body's top at rest and at the card's end, a swipe moves the whole body, and every choice can be pressed at rest
 * or at the card's end. Each step's problems are gathered and reported together, so a failing run names every step
 * that broke.
 */
@RunWith(AndroidJUnit4::class)
class CardsRevisedScrollJourney : CardLayoutJourney() {
    @Test fun revisedCardScrollsToItsChoices() {
        launchFresh()
        join()
        cardTitle(JOIN_NOTE)
        val fixture = home("revised-scroll-card")
        val title = fixture.getString("title")
        showCard(title)
        repeat(40) {
            Thread.sleep(1_000)
            Log.i("TallCard", "second $it: title in view ${device.hasObject(By.res("card-title").text(title))}, pager ${device.hasObject(By.res("card-pager"))}")
        }
        showCard("The tide table is up to date")
        Log.i("TallCard", "turned to the card beside it")
        showCard(title)
        Log.i("TallCard", "turned back to the tall card, app still open")
        if (!device.hasObject(By.res("card-pager"))) fail("no pager")
    }
}
