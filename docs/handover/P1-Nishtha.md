# Nishtha (P1): next steps

**Done:** the site is live at https://shaadi-desk.amplify.app, and the build settings work. Pushing to `main` updates it.

## Now
- [ ] Send Dhruv and Raj the address `https://shaadi-desk.amplify.app` (no `/` at the end). Dhruv needs it to allow the site in CORS.
- [ ] Verify as a student on AWS Builder Center, if not done.

## While you wait for the backend
- [ ] Add a "Reading message..." state while a message is being checked.
- [ ] Show the clash at the top, large and red.
- [ ] Check the page on a phone.

## When Raj and Dhruv confirm `GET /schedule` works
1. Set `API_URL` in `web/config.js`: `https://htmwrhjo6j.execute-api.ap-southeast-2.amazonaws.com` (no `/` at the end).
2. The proposals list and the paste box call routes that do not exist yet (`GET /proposals`, `POST /messages`). Until Dhruv deploys them, turn those two off with a switch near the top of `web/app.js`.
3. Push to `main`. Amplify rebuilds in a few minutes.
4. Open Raj's private coordinator link. You should see Haldi at 10:00 and the seeded bookings.

| What you see | Meaning |
|---|---|
| "Open the app using your private link" | No token in the address, or the token is wrong |
| CORS error in the console | Ask Dhruv to deploy with your exact address |
| 503 "Schedule is pending" | Raj's handler is not deployed yet |
| "Not Found" | The page is calling a route that does not exist yet |

## Later today
- [ ] When `POST /messages` is live, turn the paste box back on and test the florist message.
- [ ] Make sure the vendor link shows no budget.
