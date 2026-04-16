# DentalScan Product Audit

The current flow is clear and approachable, especially the step-by-step scan sequence. The strongest part is task framing: users know there are 5 captures and can progress linearly. Where it can improve is confidence and correction speed during capture.

The largest UX gap is guidance precision. Users can see instructions, but they do not always get immediate visual confirmation that framing and steadiness are acceptable before capture. This can lead to retries, inconsistent image quality, and frustration on smaller screens.

Recommended improvements:
- Add a persistent framing guide (mouth/face region overlay) that scales responsively.
- Add a live quality signal (stable vs unstable) with clear color states and concise copy.
- Gate capture until minimum quality threshold is met to reduce bad submissions.
- Keep progress visible across all states (capture, upload, completed).
- Improve post-scan continuity by allowing immediate patient-to-clinic messaging.

Mobile camera stability risks:
- Hand jitter and motion blur in low light are frequent, especially with older sensors.
- Auto-exposure and autofocus oscillation can cause inconsistent frame quality between angles.
- Front camera field-of-view differences across devices affect perceived “ideal” distance.
- Permission and autoplay behavior differs by browser (iOS Safari is especially strict).
- Thermal throttling and battery saver modes can reduce frame rate during longer sessions.

Technical mitigations:
- Use lightweight real-time quality heuristics (frame-to-frame motion deltas) for feedback.
- Keep analysis low-resolution and throttled to avoid CPU spikes.
- Add graceful fallbacks when camera metadata is delayed or unavailable.
- Persist backend scan state and notifications atomically to prevent dropped clinic alerts.
