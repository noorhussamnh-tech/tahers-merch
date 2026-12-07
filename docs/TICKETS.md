# Launch-night tickets

The shop now sells one thing: entry tickets to «الحرب العالمية الثالثة», the
comedy night launching Taher's novel «الحرب العالمية الثانية» (Alaa Yassin ×
Taher El Moataz Bellah, Saturday 26 December).

## What changed

- **Catalogue**: one product, `launch-ticket`, 600 EGP. The two caps are
  deactivated by migration `0010_book_launch_tickets.sql`, not deleted, so
  their past orders still resolve.
- **Checkout**: name, mobile, optional email, seat count (max 6 per booking),
  card (Paymob) or InstaPay. No address, no cash on delivery. The database
  treats an order with no governorate as a ticket booking: zero delivery fee,
  and `cod` is refused.
- **Confirmation**: drawn as a ticket. The booking code (`TC-XXXXXXXX`) plus
  the mobile number is what gets someone in.
- **Find my booking** (`/track`): received → confirmed → attended.
- `/product/*` links now redirect to `/#tickets`.
- **Entry QR**: every *paid* ticket booking shows a signed QR on its ticket
  page and in "Find my booking". The QR holds the booking code plus an HMAC
  signature, so it cannot be made up; unpaid bookings never get one.
- **Door check-in** (`/door`, admins only, linked from `/admin`): scan the QR
  with the phone camera, or search by mobile / code / name. Green = admit
  (all or some of the group), amber = not paid, red = invalid, cancelled or
  already in (with the time). Admission is checked in the database under a
  row lock, so one screenshot cannot get two groups in. A counter shows
  people in / paid seats, and the guest list downloads as CSV for a printed
  fallback.

## Go-live checklist

1. **Database**: run `supabase/migrations/0010_book_launch_tickets.sql`, then
   `0011_door_check_in.sql`, in the Supabase SQL editor (production
   project). Both are safe to run twice.
2. **Payments** (Abdellatif Olama's accounts): in Vercel → Project → Settings
   → Environment Variables, set `PAYMOB_SECRET_KEY`, `PAYMOB_PUBLIC_KEY`,
   `PAYMOB_INTEGRATION_ID_CARD`, `PAYMOB_HMAC_SECRET` from his Paymob
   dashboard, and set the Paymob callback URL to
   `https://tahers-merch.vercel.app/api/paymob/webhook` (see `PAYMOB.md`).
   Set his InstaPay handle and account name in `/admin`. Redeploy.
3. **Seats**: in `/admin`, set the ticket's stock to the venue capacity and
   activate it.
4. **Venue and doors time**: set `EVENT.venue` and `EVENT.doors` in
   `src/lib/catalog/copy.ts`; until then the site says «يُعلن قريبًا».
5. **At the door**: look bookings up in `/admin` by code or mobile; only
   `paid` bookings are valid. Set the status to *Delivered* (shown to the
   customer as *Attended*) once they are in.
6. **QR signing**: works out of the box (derived from the Supabase service
   key). Optionally set `TICKET_SIGNING_SECRET` in Vercel *before* sales
   open. Changing either afterwards invalidates every QR already issued.
7. **Door rehearsal**: on each door phone, sign in at `/admin`, open
   `/door`, allow the camera, and scan a test booking end to end. Use mobile
   data, not venue Wi-Fi. Download and print the guest list an hour before
   doors.

## Not built yet: email tickets

Emailing the ticket needs a domain you own (Resend will not send to
customers from `*.vercel.app`). Once there is one, the QR is already
generated server-side and can be attached to an email sent when a card
payment is confirmed or a transfer is marked paid.
