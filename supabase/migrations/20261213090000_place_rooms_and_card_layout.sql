-- ═══════════════════════════════════════════════════════════════════════════
-- ROOMS AND CARD LAYOUT
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Why
--   An accommodation card has to show room types, and the owner has to be able
--   to switch any block of the card off — and to hide the price entirely,
--   because Booking.com, Agoda, Airbnb and the front desk all charge different
--   amounts for the same night.
--
-- What this does
--   1. place_details gains four columns: the price mode, the note that prints
--      under a price, which card blocks are switched off, and the room count
--      the owner quotes.
--   2. place_rooms is a new table, one row per room type.
--   3. Both are opened for anon writes, exactly like every other content table
--      since 20261101090000_open_backoffice_writes.sql. Storage uploads still
--      need a session; only content rows are open.
--
-- Safe to run twice: every statement is IF NOT EXISTS / IF EXISTS.
-- Nothing is deleted. No existing row is changed.

BEGIN;

-- ── 1. place_details: how the card behaves ────────────────────────────────
ALTER TABLE public.place_details
  ADD COLUMN IF NOT EXISTS price_mode  text,
  ADD COLUMN IF NOT EXISTS price_note  text,
  ADD COLUMN IF NOT EXISTS card_blocks jsonb,
  ADD COLUMN IF NOT EXISTS room_count  integer;

COMMENT ON COLUMN public.place_details.price_mode IS
  'hidden | from | range | fixed — how the public card quotes a rate.';
COMMENT ON COLUMN public.place_details.price_note IS
  'One line printed under the price, e.g. "Rates differ by channel and season."';
COMMENT ON COLUMN public.place_details.card_blocks IS
  'Blocks switched OFF on the card, e.g. ["rooms","price"]. Missing key = shown.';
COMMENT ON COLUMN public.place_details.room_count IS
  'Total rooms the property actually has, across all types.';

-- ── 2. place_rooms: one row per room type ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.place_rooms (
  id          bigserial PRIMARY KEY,
  place_id    bigint NOT NULL REFERENCES public.destinations(id) ON DELETE CASCADE,
  name        text NOT NULL,
  sleeps      integer,
  bath        text,          -- private | shared | none
  cooling     text,          -- aircon | fan | both | none
  room_count  integer,       -- how many of this type
  rate        numeric(10,2), -- nightly rate, saved even when the card hides it
  note        text,
  sort_order  integer NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS place_rooms_place_idx
  ON public.place_rooms (place_id, sort_order);

-- ── 3. Open it, the same way the rest of the backoffice content is open ───
ALTER TABLE public.place_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Open read place_rooms" ON public.place_rooms;
CREATE POLICY "Open read place_rooms" ON public.place_rooms
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Open write place_rooms" ON public.place_rooms;
CREATE POLICY "Open write place_rooms" ON public.place_rooms
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.place_rooms TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.place_rooms TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.place_rooms_id_seq TO anon;
GRANT USAGE, SELECT ON SEQUENCE public.place_rooms_id_seq TO authenticated;

COMMIT;
