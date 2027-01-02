-- One paired owner device and one bounded, short-lived ciphertext exchange.
CREATE TABLE phone_agent (
 singleton INTEGER PRIMARY KEY CHECK (singleton=1),
 pair_hash TEXT, pair_until INTEGER, device TEXT, public_key TEXT, seen INTEGER,
 job TEXT, actor TEXT, deadline INTEGER, payload TEXT, result TEXT,
 state TEXT CHECK (state IN ('held','waiting','running','done'))
);
