# API review

## Correctness and reliability

- [ ] Release [database sessions](ntvwebcamscraper/web/dependencies.py) before sending response bodies using `Depends(get_db, scope="function")`.
- [ ] Add a per-issuer retry cooldown after failed [JWKS refreshes](ntvwebcamscraper/web/auth.py). Concurrent requests should share one failed attempt and receive 503 when no usable keys are available.
- [ ] Validate discovery documents and key sets in [the OIDC verifier](ntvwebcamscraper/web/auth.py). Return 503 for malformed provider responses and 401 for invalid credentials.
- [ ] Validate [image IDs and decoded cursor IDs](ntvwebcamscraper/web/routers/images.py) against SQLite's signed 64-bit integer range before querying. Return 422 for out-of-range values.
- [ ] Align the [image listing endpoint](ntvwebcamscraper/web/routers/images.py) with its OpenAPI 422 schema. Use FastAPI's standard validation error format for invalid cursors or document both response shapes.
- [ ] Require positive capture intervals and JWKS cache lifetimes in [configuration](ntvwebcamscraper/config.py). Reject invalid values at startup.
- [ ] Bound [FFmpeg execution](ntvwebcamscraper/webcams.py) and terminate stalled subprocesses so a stalled camera cannot block later captures or [application shutdown](ntvwebcamscraper/web/__init__.py).

## Simplification and performance

- [ ] Replace the [threaded scheduler](ntvwebcamscraper/web/__init__.py) with one async scheduling task. Preserve fixed-rate scheduling, prevent overlapping scrapes, and recover from failed cycles. Remove the unused scheduler dependency and update the lockfile.
- [ ] Consolidate [coverage resolution metadata](ntvwebcamscraper/web/routers/coverage.py) so each resolution's grouping format, prefix length, and drill-down route are defined together. Keep explicit endpoint signatures.
- [ ] Share `CameraFilter` across [both routers](ntvwebcamscraper/web/routers/) and move `ErrorResponse` out of [auth.py](ntvwebcamscraper/web/auth.py). Remove the unused `Auth` alias.
- [ ] Use `AsyncSession` for internal coverage helpers and reserve `DatabaseSession` for endpoint injection. Remove the redundant `list()` around `.all()` in [list_images](ntvwebcamscraper/web/routers/images.py).
- [ ] Consider a short-lived cache keyed by camera filters if repeated [coverage overview queries](ntvwebcamscraper/web/routers/coverage.py) become costly on large archives.
