-- The shared demo traveler has no contact details. Existing signup rows stay intact.
alter table vayo_app.signups alter column email drop not null;
