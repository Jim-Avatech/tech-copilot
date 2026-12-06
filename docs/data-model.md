# Data model

Tech Copilot keeps a field-service book on the phone and attaches the copilot log to each job. There is no backend in this version. The book is normalized so it can move to Postgres (Supabase) without a redesign.

Logical schema version: **3**. Version 1 was a single `localStorage` list of copilot jobs (`techcopilot.jobs.v1`). Version 2 added the field book. Version 3 adds the append-only `events` table. On first open, v1 jobs are imported and left in place with `account_id` null. Opening a version 2 book adds an empty event log and backfills seed history when the log is empty. Existing rows are not deleted.

IndexedDB database name: `techcopilot`, version 2 (the `events` store is created on upgrade; other stores are left as they are). Each table below is an object store with `id` as the key. The app rewrites a store when that table changes. A `meta` row (`id = "meta"`) holds `schemaVersion`, `seeded`, and `migratedV1`.

Timestamps are ISO-8601 strings. Appointment `date` is a local `YYYY-MM-DD` (not UTC) so "today" matches the phone.

## Tables

### accounts

Who pays. A household or a business.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at, updated_at | timestamptz | |
| name | text | |
| type | text | `residential` or `commercial` |
| billing_address | jsonb | `{ line1, line2, city, region, postalCode }` |
| tags | text[] | |
| notes | text | |
| seed | boolean | Built-in demo row. Reset deletes and recreates these. |

### contacts

A person on an account. `account_id` → accounts.id.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at, updated_at | timestamptz | |
| account_id | text fk | |
| name | text | |
| phones | jsonb | `[{ label, number }]` |
| email | text | |
| role | text | `owner`, `tenant`, `property_manager`, `ap`, `spouse`, `other` |
| primary | boolean | One primary per account. Saving a new primary clears the others. |
| notes | text | |
| seed | boolean | |

Index: `account_id`, `name`.

### properties

A service location. `account_id` → accounts.id. An account can have several (landlords, businesses).

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at, updated_at | timestamptz | |
| account_id | text fk | |
| name | text | "House", "Unit B", "Warehouse" |
| address | jsonb | Same shape as billing address |
| access_notes | text | Gate code, dog, where the equipment is |
| seed | boolean | |

Index: `account_id`.

### equipment

Gear installed at a property. `property_id` → properties.id. A nameplate scan on a job upserts a row here (match on serial, or brand+model when there is no serial) and appends history.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at, updated_at | timestamptz | |
| property_id | text fk | |
| brand, model, serial, manufacture_date | text null | |
| equipment_type | text | `furnace`, `air_conditioner`, `heat_pump`, `air_handler`, `package_unit`, `unknown` |
| btu, tonnage, refrigerant, voltage, phase, frequency, electrical_notes | text null | |
| guessed_fields | text[] | Keys that were interpreted, not read off the plate |
| notes, location_note | text | |
| seed | boolean | |

Index: `property_id`.

### equipment_events

History for a unit. `equipment_id` → equipment.id. `job_id` → jobs.id, nullable.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at | timestamptz | |
| equipment_id | text fk | |
| job_id | text fk null | The visit that recorded it |
| at | timestamptz | |
| summary | text | "Captured from the nameplate", "Nameplate scanned again", … |

Index: `equipment_id`.

### jobs

The work for an account at a property, plus the copilot document for that work. `account_id`, `property_id`, and `contact_id` are nullable so a v1 import or an unscheduled visit still loads.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at, updated_at, started_at, ended_at | timestamptz | `ended_at` null while open |
| account_id, property_id, contact_id | text fk null | |
| type | text | `diagnostic`, `maintenance`, `install`, `other` |
| status | text | `new`, `scheduled`, `in_progress`, `on_hold`, `completed`, `canceled` |
| priority | text | `low`, `normal`, `high`, `emergency` |
| problem | text | |
| demo, demo_beat, seed | boolean / int | `demo` plays the scripted no-heat call |
| transcript, findings, measurements, parts, actions, qa | jsonb | Copilot log. Same shapes as v1. |
| nameplate, card, summary | jsonb null | Last plate read, the spec card, and the wrap-up |

Indexes: `account_id`, `property_id`, `status`.

Starting a visit sets the job to `in_progress` and the appointment to `on_site`. Ending the visit marks that appointment `done`. If another appointment is still scheduled, the job goes back to `scheduled` and keeps the summary. Otherwise the job is `completed`.

### appointments

A scheduled visit for a job. A job can have several (diagnose, then return with parts). `job_id` → jobs.id.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| created_at, updated_at | timestamptz | |
| job_id | text fk | |
| date | date | Local `YYYY-MM-DD` |
| window_start, window_end | text | `HH:mm`, 24-hour |
| tech | text | |
| status | text | `scheduled`, `en_route`, `on_site`, `done`, `canceled` |
| seed | boolean | |

Indexes: `job_id`, `date`, `status`.

### events

Append-only log of what people, the agent, and the system did. Rows are never updated or deleted. Undo writes a new event with `undoes` set to the original id and restores the previous snapshot onto the entity table.

| Column | Type | Notes |
| --- | --- | --- |
| id | text pk | |
| at | timestamptz | |
| actor_type | text | `user`, `agent`, `system` |
| actor_id, actor_name | text | `user-james` / James, `agent-copilot` / Tech Copilot |
| type | text | `job.started`, `equipment.saved`, `transcript.segment`, `equipment.saved.undone`, … |
| entity_type, entity_id | text | The record the verb applies to |
| account_id, property_id, job_id, appointment_id | text null | Related records, for timelines |
| before, after | jsonb | Snapshot or diff. `before` null means the row did not exist |
| source | text | `ui`, `voice`, `agent_tool`, `import`, `seed` |
| correlation_id | text | Ties one agent turn or one visit together |
| undoes | text null | Id of the event this one compensates |
| summary | text | Human sentence |
| seed | boolean | |

Indexes: `at`, `actor_type`, `type`, `entity_type`, `account_id`, `job_id`, `correlation_id`.

This table is the one to stream later (Postgres `events`, or Supabase realtime on insert).

JSON export is schema version 3 and includes `events`. A version 2 file still imports; its event list is treated as empty.

## Export

Settings → Export writes one JSON object, `schemaVersion: 2`, with the seven arrays above. Import replaces the book. Reset demo data deletes rows with `seed: true` and recreates the sample book. Rows you created, and migrated v1 jobs, stay.

## Sample book

The first run seeds about ten fake accounts in Cedar Bend: households, a landlord with two properties, and small commercial accounts. Phone numbers use the 555 exchange. One of today's visits (Elena Vasquez, no heat) is the scripted demo so the copilot can be tried without a microphone.
