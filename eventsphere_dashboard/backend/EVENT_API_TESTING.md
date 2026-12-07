# Event Management API Testing

This plan covers the EventSphere event CRUD API and backend health endpoint. Start the backend from this folder with `npm run dev` or `npm start`. The default base URL is `http://localhost:3000`; the Postman collection uses a `baseUrl` collection variable.

The API uses the configured SQLite database from `DB_PATH`. CRUD tests create a temporary event in that database and delete it at the end. Do not leave the collection before running **Delete Event**. If the run is interrupted after creation, use the saved `eventId` to delete the event manually. No test records are seeded.

## Sample event JSON

Use this body for POST and as the basis for PUT. PUT requires all fields.

```json
{
  "event_name": "Product Design Workshop",
  "event_type": "Workshop",
  "event_date": "2027-05-22",
  "start_time": "09:30",
  "end_time": "12:00",
  "venue": "Innovation Hall",
  "expected_attendees": 40
}
```

Dates must be real calendar dates in `YYYY-MM-DD` format. Times must use 24-hour `HH:mm` format, with `end_time` later than `start_time`. `expected_attendees` must be a positive JSON integer. Required text fields cannot be blank.

## Endpoint and scenario matrix

| Method and endpoint | Scenario / request | Expected status | Expected response |
|---|---|---:|---|
| `POST /api/events` | Valid sample JSON above | `201` | `{ "data": { "id": 1, "event_name": "Product Design Workshop", ... } }`; server-generated IDs and timestamps vary. Save `data.id` for following cases. |
| `POST /api/events` | Missing `venue`, blank `event_name`, or any other required field | `400` | `error.code` is `VALIDATION_ERROR`; `error.details` identifies the invalid field. |
| `POST /api/events` | `expected_attendees`: `0`, `-1`, `2.5`, or `"40"` | `400` | `VALIDATION_ERROR`; expected attendees must be a positive integer. |
| `POST /api/events` | Invalid date `2027-02-30`, time `25:30`, or `end_time` earlier than `start_time` | `400` | `VALIDATION_ERROR` with a field-specific message. |
| `POST /api/events` | Malformed JSON body, such as `{` with `Content-Type: application/json` | `400` | `{ "error": { "code": "MALFORMED_JSON", "message": "Request body contains invalid JSON." } }` |
| `POST /api/events` or `PUT /api/events/:id` | Missing or non-JSON Content-Type | `415` | `{ "error": { "code": "UNSUPPORTED_MEDIA_TYPE", "message": "Content-Type must be application/json." } }` |
| `GET /api/events` | List current events | `200` | `{ "data": [ ... ] }`; an empty database returns `{ "data": [] }`. |
| `GET /api/events/:id` | Existing positive integer ID | `200` | `{ "data": { "id": <id>, ... } }` |
| `GET /api/events/:id` | ID `abc`, zero, negative, or outside safe integer range | `400` | `VALIDATION_ERROR` identifying the event ID. |
| `GET /api/events/:id` | Valid ID with no matching event | `404` | `{ "error": { "code": "EVENT_NOT_FOUND", "message": "Event <id> was not found." } }` |
| `PUT /api/events/:id` | Existing ID and all valid fields; change the event name or attendee count | `200` | `{ "data": { "id": <id>, ..., "updated_at": "<new timestamp>" } }` |
| `PUT /api/events/:id` | Missing fields, invalid dates/times, or non-positive attendee count | `400` | `VALIDATION_ERROR` with field details. |
| `PUT /api/events/:id` | Valid ID without a matching event | `404` | `EVENT_NOT_FOUND` error response. |
| `DELETE /api/events/:id` | Existing ID | `200` | `{ "data": { "id": <id>, "deleted": true } }` |
| `DELETE /api/events/:id` | Valid ID without a matching event | `404` | `EVENT_NOT_FOUND` error response. |
| `DELETE /api/events/:id` | Invalid ID such as `abc` | `400` | `VALIDATION_ERROR` identifying the event ID. |
| `GET /api/health` | Backend and configured SQLite database available | `200` | `{ "status": "ok", "service": "eventsphere-api", "database": "connected", ... }` |

If a SQLite constraint error occurs, the API returns `400` with code `DATABASE_CONSTRAINT_VIOLATION`. Other SQLite operation failures return `500` with code `DATABASE_ERROR`; unexpected failures return `500` with code `INTERNAL_SERVER_ERROR`. Server logs retain diagnostic details while JSON responses avoid exposing internals.

## Postman collection run order

Import `EventSphere_Event_Management.postman_collection.json` in Postman using **Import → File**. Confirm the `baseUrl` collection variable is `http://localhost:3000`, start the backend, then run the requests in collection order. The Create Event test saves the returned ID to `eventId`; the Update and Delete requests use it. Delete Event removes the temporary test record. The health request confirms the database reports connected.

To verify negative cases in Postman, duplicate a request and change its body or path to match the scenario matrix. Avoid running the collection multiple times concurrently because each run shares the collection-level `eventId` variable.
