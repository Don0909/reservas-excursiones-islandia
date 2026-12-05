# Iceland Excursions: case study

How I thought about this project as a product and not only as code: the problem, who it is for, the decisions that shaped it, what went wrong on the way, and what I would measure. The project has three parts: the booking website, the operator dashboard and the guide's phone app. It is a portfolio demo with fictional data, so the numbers below are what I would watch, not results.

## The problem

A small day-tour operator in Reykjavík sells a handful of tours: whale watching, a RIB speedboat, glacier hikes, the Golden Circle. Four things go wrong in a booking system like this, and none of them shows up in a happy-path demo:

1. **Overbooking.** Two people book the last seats at the same moment and both get a confirmation. Someone ends up at the harbour without a place on the boat.
2. **Duplicate bookings.** A traveller on hotel wifi or mobile roaming taps "Book", the connection drops, and they tap again. If the first request did reach the server, they now have two bookings and two charges.
3. **The sea cancels trips.** Boat tours run only when the waves allow it. When the forecast turns, the office has to find out which departures are at risk and call every guest, often the evening before.
4. **Checking guests in where there is no signal.** On the pier or at the bus the guide ticks names off a printout, or an app that freezes when the signal drops. Nobody in the office knows who has boarded until the guide is back.

## Who it is for

| Person        | Where                                                        | What they need                                                      | Screen                                |
| ------------- | ------------------------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------- |
| **Traveller** | On a phone, often on a weak connection, in a second language | Book quickly, know it worked, find the booking later                | Activities, booking form, My bookings |
| **Operator**  | In the office, before the day starts                         | How full the next two weeks are, and which boat trips to call about | Operator dashboard                    |
| **Guide**     | On the pier or at the bus, outdoors, often without signal    | Who is still missing, and to tick each group off with one tap       | Guide app (phone)                     |

## Decisions and trade-offs

- **No overbooking, enforced by the database.** Checking the seats left and saving the booking happen in one SQLite transaction started with `BEGIN IMMEDIATE`, so two requests cannot interleave. A test opens two connections to the same file to prove it.
- **Retries are safe.** Every booking attempt carries an `Idempotency-Key`. The same key with the same data returns the original booking; the same key with different data is rejected. A network failure becomes "try again", not "maybe you booked twice".
- **When the outcome is unknown, say so.** If the request fails after it may have reached the server, the form does not pretend it failed. It says the booking may exist, locks the details so the retry is identical (and so matches the key), and explains that trying again is safe.
- **The price is kept with the booking.** A booking stores the price it was sold at, so changing a tour's price later never changes what a traveller paid.
- **Looking up a booking reveals nothing.** A wrong code and a wrong email get the same answer, and the code and email travel in the request body, never in the URL or the browser's storage.
- **The operator sees totals, not people.** The dashboard endpoint returns guests, bookings and revenue per tour and day. Names and emails stay in the bookings table.
- **A status the office can act on.** Each boat has a wave limit in the database (whale watching 3.0 m, RIB 2.0 m). Above the limit is no-go, above 80% of it is caution, and every alert says how many guests and bookings to contact, not only that the sea is rough.
- **Accessible by default.** Statuses always carry a symbol and a word, not only a colour; the wave chart has a text description and the same numbers in a table; axe checks the main pages in light and dark mode. The palette comes from Sanzo Wada's _A Dictionary of Color Combinations_ and was checked for contrast and colour blindness.
- **The guide's phone works offline first.** A check-in is saved on the phone and shown at once, then sent; while anything is waiting the app retries every 15 seconds and says how many check-ins will sync. Every guest list of the day is loaded while there is signal, so it still opens without it.
- **A check-in is a state, not an event.** `PUT /api/bookings/:code/check-in` says "on board" or "not on board", so sending it twice changes nothing. Each change carries the time of the tap, and if two arrive the server keeps the earlier one, because an offline phone can sync an old check-in after a newer one. Only the guide's last tap per booking is sent.
- **The guide sees names, the operator sees totals.** The guide needs a name to recognise someone, so the guide's endpoints list names, never emails; the dashboard only sees numbers.
- **A demo that needs no server.** The public demo runs the same API in the browser, so anyone can try the website and the guide app from a link without me paying for or maintaining a server. The guide app has a "simulate no signal" switch, because the demo has no real dead zone.

## What went wrong on the way

- **Requests paused silently when the browser thought it was offline.** TanStack Query waits for the network to come back before it even tries, so a traveller on a flaky connection saw a spinner forever. Booking requests are now always attempted, and a failure is shown.
- **The native SQLite driver I tried needed a specific version to work with Node 26.** I moved to `node:sqlite`, which ships with Node, so there is nothing to compile or pin.
- **The caution colour failed on white.** The orange from the site's theme gives only 2.1:1 on a white background, below the 3:1 a chart needs. Light mode uses Raw Sienna, from another Wada combination, and keeps the orange for dark mode.
- **White text on mid-blue was unreadable.** The occupancy heatmap switches between dark and light text by shade; I computed the five shades so every cell reaches 4.5:1 in both themes.
- **Wide tables pushed the whole page sideways on small screens.** Found by looking at the page, not by a test: the tables now scroll inside their card.
- **A guest list would not open without signal.** Check-ins were kept offline, but a list never opened before could not be shown at all. The app now loads every list of the day while there is signal, and a list it already has stays on screen when a refresh fails.
- **A file never reached the repository.** The root `.gitignore` ignores every `data/` folder (meant for the API's database), so the app's `src/data/client.ts` was left out and CI failed while everything passed on my machine. I found the second problem the same way, by running the checks in a clean clone: shared code from `web/src` looked for its packages in `web/node_modules`, which CI does not install for the app.

## How I would know it works

1. **Duplicate bookings: zero.** Any duplicate is a bug, and a refund.
2. **Bookings that end in an unknown outcome,** and how many of those the traveller retried successfully. This says whether the retry message is understood.
3. **Booking completion rate on mobile,** from opening the form to a confirmation.
4. **For every no-go departure, hours between the forecast and the last guest being contacted.** The dashboard exists to make this shorter.
5. **Share of sea cancellations that guests heard about the day before,** not at the harbour.
6. **Minutes from the first check-in to departure, and check-ins that waited offline,** and how long they waited. This says whether boarding got faster and whether the offline queue is doing real work.

## What I left out on purpose

- **Payments.** The plan is a simulated payment step first; the app will never ask for a card number.
- **Login and roles.** The operator dashboard and the guide's endpoints are public in the demo; in a real system they sit behind authentication, and a guide only sees their own tours.
- **Departure times and several departures a day.** A tour has one departure per day in this model, so the guide app lists tours, not times.
- **Keeping guest lists on the phone between app launches.** Waiting check-ins survive closing the app; the lists themselves are kept in memory for the day.
- **Confirmation emails and cancelling a booking.**
- **A real sea forecast.** The waves come from a deterministic model, so tests can check exact values and the demo works offline. A marine forecast API could replace it behind the same function.

## Next steps, in order

1. **Contact the guests from the alert.** A button that drafts the message for every booking on a no-go departure, offers another date and records who has been told.
2. **Show boarding on the dashboard:** guests checked in per departure, live, so the office knows who is missing before the boat leaves.
3. **A real forecast** for the boat tours, with the forecast's own uncertainty shown next to the limit.
4. **Login for the operator and the guides,** then confirmation emails and cancellations for travellers.
5. **A simulated payment step.**

## Related project

[Logn](https://github.com/Don0909/vessel-data-dashboard) looks at the same bay from the boat's side: a fleet console that turns simulated vessel data (speed, impacts, fuel) into alerts for the manager and the skipper, with its own phone app for the manager. Together they cover the two halves of a tour company: the boats and the bookings.
