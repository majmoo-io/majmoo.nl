-- The old places API accepted empty address components. They mean unknown,
-- just like an omitted location field. Preserve every nonblank value verbatim.
UPDATE events SET address = NULL WHERE address ~ '^[[:space:]]*$';--> statement-breakpoint
UPDATE events SET city = NULL WHERE city ~ '^[[:space:]]*$';--> statement-breakpoint
UPDATE organisations SET address = NULL WHERE address ~ '^[[:space:]]*$';--> statement-breakpoint
UPDATE organisations SET city = NULL WHERE city ~ '^[[:space:]]*$';
