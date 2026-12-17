# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People looking for snapshots of a particular place at a particular time in Newfoundland. Their first question is whether a camera recorded enough of that period to be useful.

## Product Purpose

NTV Webcam Archive helps people check which cameras and time periods have usable coverage. A successful visit lets someone identify a relevant camera, narrow the search to a local date and hour, and tell which minutes have captures.

## Positioning

The archive saves snapshots from NTV’s live webcams at a configured interval. Its coverage history lets people assess a past event or time window even when a camera has stopped contributing new captures.

## Operating Context

1. Find a camera by location and check its first and last capture dates.
2. Compare monthly coverage across years. Select a month to inspect coverage by day and hour.
3. Select an hour to see capture counts for each minute. Use Newfoundland local time (`America/St_Johns`) throughout.

## Capabilities and Constraints

- The web interface shows coverage and counts. Listing and retrieving individual images requires authenticated API access.
- Active cameras have a capture in the last seven days. Historical cameras last contributed more than seven days ago. Neither category establishes live availability.
- Monthly and hourly coverage compares actual captures with the expected count inside the camera’s recorded range. A camera that starts mid-month can reach 100% for that month.
- Minute counts show how many snapshots were recorded. A blank minute in a loaded hour means zero captures.

## Product Principles

- Keep the camera, location and local time clear as people narrow their search.
- Distinguish gaps within the recorded range from periods outside it, pending requests and failed requests.
- Preserve the difference between partial, zero and complete coverage when rounding. Let people judge whether the available captures meet their needs.

## Evidence on Hand

- `frontend/src/Home.tsx` and `frontend/src/CameraPage.tsx` define the archive directory and camera history workflow.
- `frontend/src/coverage.ts` and `ntvwebcamscraper/web/routers/coverage.py` define coverage labels and calculations.
- `ntvwebcamscraper/web/routers/images.py` defines image access.
- The existing lighthouse and coastal artwork live in `frontend/public/lighthouse.svg` and `frontend/src/coast.svg`.
