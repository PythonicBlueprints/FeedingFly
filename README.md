# FeedingFly

A small web app for logging 108 days of feeding the birds bajra.

- Tap **I fed the birds today** once a day; one grain in the ring fills per day.
- Missed days don't reset the count. Tap a date in the calendar to correct it.
- Set a reminder time and add it to your calendar, which alerts you even with the app closed.
  The in-app notification only works while the app is open, because there is no server to send it.
- The log lives in the browser's local storage. Use **Save backup** to keep a copy.

## Run

No build step. From this folder:

    python3 -m http.server 8000

Then open http://localhost:8000.

To use it on a phone, host the folder on any HTTPS static host, such as GitHub Pages
(Settings → Pages → Deploy from a branch → root), then choose "Add to Home Screen".

## Test

    node --test
