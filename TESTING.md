# Test report

Final automated browser run: **66 checks passed, 0 failed**.

Coverage included:

- The built-in block add/remove, serialization, AI-plan and play-engine checks.
- All eight starter worlds, each with a complete block grid, spawn, finish and quest.
- Actual UI placement of a gameplay object on the canvas.
- Offline AI generation of a space/robot/crystal game.
- Parent Google + Gemini setup wording and configuration fields.
- Immersive play mode, movement input and HUD.
- Device saving, editable `.sparkworld` export and standalone `.html` export.
- Loading the exported standalone game independently with no JavaScript errors.
- All four bundled example games.
- 1024 × 768 tablet layout.

Real Firebase Authentication, Firestore and Gemini calls require the parent's own Firebase project credentials, so those network calls were not executed in the packaged automated test. The integration uses the official Firebase modular web APIs and remains disabled until configured.
