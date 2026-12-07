# Creamy Bites Café

Mobile menu and staff console built with React, Vite, Tailwind, Supabase and Google Model Viewer. Use Node 22.12+ or 24. Run `npm ci`, `npm run dev`, then open the URL Vite prints. The customer route is / and staff use /admin. The build includes an explicit admin/index.html for static hosting.

## Connect the café

1. In the Supabase project for sxwbohdtbxbbzkldossm open SQL Editor → New query. Run supabase/migrations/001_menu.sql once on a new project. It creates two menu tables, a private staff allowlist, the admin check, a public menu-assets bucket and access policies. If tables or policies already exist, review the existing schema before merging. The migration runs in one transaction.
2. In Authentication → Users create and confirm your own email/password staff account. Copy the account UUID. In the SQL editor run the following after replacing the placeholder.

```sql
insert into private.menu_admins(user_id)
values ('YOUR-USER-UUID') on conflict do nothing;
```

3. Copy .env.example to .env.local. Keep the supplied project URL. Paste the project’s browser-safe publishable key from Project Settings → API Keys into VITE_SUPABASE_PUBLISHABLE_KEY. Never use a secret or service-role key here. Set both VITE_ variables in the production build environment as well. Restart Vite or rebuild after changing them. Without either variable the sample preview uses public/sample.json. A configured build reads Supabase exclusively. A partial configuration is an error.
4. Sign in at /admin. Add categories and set display order. Add dishes with a JPEG, WebP or PNG up to 5 MB and a self-contained GLB up to 50 MB. USDZ is optional. Select Available when ready. The public view has an independent anonymous client. It refreshes every minute while visible and on returning to the tab. Hidden categories also hide their dishes. Unavailable items disappear. The dashboard counts availability flags independently of category visibility. Regular authenticated users have no write access. Remove staff access by deleting the corresponding private.menu_admins row.
5. Menu assets are public by URL. Upload only material intended for public distribution. Files have unique names for cache invalidation. Replacing a GLB clears the paired USDZ unless a new one is supplied. Old objects are retained to avoid deleting shared or cached files. Periodically review unreferenced objects in Storage before removal.
6. Build with npm run build. Deploy dist to a public HTTPS origin at the root path with application/javascript, model/gltf-binary and model/vnd.usdz+zip MIME types for JS, GLB and USDZ. Allow public file downloads and cross-origin model requests. Keep the preview private until real content and device checks pass. On the final public menu, tap the QR icon, download the PNG, and scan it while signed out before printing. A sample preview QR cannot serve café guests or guarantee native viewer access.

## Scale and AR

Enter full plated width X, height Y and depth Z in cm. The editor reads vertex bounds and world transforms, converts GLB metres and USD stage units, and blocks mismatches beyond 1% or 0.05 cm per axis, whichever is larger. Only adopt measured dimensions after checking a real serving. For a wrong scale, correct units in the source file, apply transforms, re-export both formats, select the files again and compare the dimensions. No automatic rescaling occurs. Use static, uncompressed meshes with embedded resources. Unsupported compression, nonstandard USD layers and some complex materials may need a simpler export. The inspection step is a compatibility check, not a guarantee of native rendering.

The viewer is a separate lazy chunk. AR View 1 uses WebXR on compatible Android phones, with Scene Viewer as a fallback. AR View 2 independently launches MindAR image tracking. Quick Look is enabled only with a paired USDZ. Fixed scale requests that the viewer prevent resizing. Actual results depend on device support and plane tracking. The interface stays in interactive 3D if support or scale checks fail. Native application failures may not report back to the browser.

## Preview content

The menu has seven sample entries. The brownie (/?dish=1) and Korean cheese bun (/?dish=7) use textured models from the supplied ZIPs. The bun’s height was adjusted at the node level to achieve the requested plated dimensions while retaining its contact with the plate. The GLB mesh and texture buffers are unchanged. Menu images for these dishes are renders of those models. The bun price is unconfirmed. Other dishes, images and INR prices remain illustrative. For live use add both dishes through the staff form with their confirmed prices, enclosed WebPs, calibrated GLBs and corresponding USDZ files from public/assets. The sample does not automatically write into Supabase.

| Dish | Asset stem | Plated width × height × depth (cm) | Android triangles |
| --- | --- | --- | --- |
| Fudge Brownie | brownie | 15.21 × 3.76 × 15.21 | 90,005 |
| Korean Cheese Bun | cheese-bun-376 | 15.21 × 3.76 × 15.21 | 80,478 |

The measured dimensions come from mesh vertices. Confirm against real servings. The Android copies use lighter plates and reduced brownie sauce geometry. iOS files use Blender USDZ exports with textures up to 2048 pixels. The GLB validator reports runtime tangent generation warnings, so lighting and gloss may vary between viewers.

## Checks

Run npm test for GLB and USDZ inspection, AR decision logic, invalid files and a local PostgreSQL migration test. PGlite simulates auth.uid(), auth.users and storage tables. Run npm run build and then npm run test:ui in preview mode for simulated DOM interactions. Tests never contact the live project.

Before public launch, verify sign-in, role denial, uploads, replacement, visibility and price changes in a separate signed-out browser. Check the layout at 320, 390, 768 and 1440 px, landscape and portrait. Test throttled and failed downloads, WebGL failure, pinch and drag, camera denial and recovery. Scan the final QR on an ARCore Android phone and a Quick Look iPhone. Compare each placed model to a ruler on a well-lit table. Also verify a non-AR device and a GLB without a paired USDZ. These browser, live-service and physical tests remain outstanding.

## Android launch diagnostics

Android uses Model Viewer in WebXR-only mode so a camera failure cannot silently reopen the external app. The separate native fallback checks the first 12 bytes of the selected GLB without cookies before linking to Google Play Services for AR with a fixed-scale AR-only intent. The sample includes separate Android exports for both dishes. Full-quality browser geometry remains unchanged. For live menu items the same public GLB is used for both paths. A header probe cannot verify native device support or guarantee a complete download.

If diagnostics report "restricted", put the model in a publicly readable storage bucket and use its HTTPS public URL. For the sample, edit android_glb_url in public/sample.json and rebuild. Alternatively deploy the whole dist folder at the root of an HTTPS static host with anonymous asset access. Test the file URL signed out before printing any QR codes.

## AR lighting

WebXR uses steady neutral lighting for the dish. The menu dialog drops its backdrop during an immersive session. Camera exposure is managed by the phone. Native Scene Viewer and Quick Look control their own rendering. For device QA, compare the same tabletop in the camera app, Chrome WebXR and the native viewer, then move a lamp to one side and check for changes in the dish's shading. Confirm that closing AR restores normal menu dimming.

## Bright camera AR on Android

On compatible Android Chrome devices, AR View 1 requests WebXR camera-access for background adjustment. The WebXR session stays in Model Viewer and uses its real plane hit tests, touch placement and fixed model scale. The camera pass draws the device's aligned texture behind the dish, applying a gain curve only to the background. The camera brightness slider starts at 8.00× in each session and adjusts from 1.00× to 8.00× in 0.25× steps when camera access and the WebXR overlay are available. This corrects the displayed image and cannot recover detail from black pixels. No frames are read back to JavaScript, stored, or uploaded. When the session has no camera texture, standard passthrough remains visible. Devices without camera adjustment support use the same AR View 1 label and fall back to available standard AR modes.

The Vite plugin in scripts/camera-plugin.mjs integrates the pass with the Model Viewer version in package-lock.json. Use npm ci. The plugin fails the build if its integration points change. When upgrading Model Viewer or Three.js, test the WebXR session, frame alignment in portrait and landscape, camera denial, hidden brightness controls, exit and relaunch on an Android phone. Room lighting is independent of this adjustment.

## Cupcake image tracking

Use public/marker/Creamy-Bites-Table-Card.pdf on matte A4 paper at 100% size. Check the inner square measures 100 mm. The food models use that width as the scale reference. Printing at a different scale changes the apparent portion size. Keep the card flat and in view.

On HTTPS, open /?dish=1 or /?dish=7. Choose AR View 1 for surface placement or AR View 2 to scan the cupcake card. Both options are shown together. A disabled button indicates that a mode is unavailable or still being checked. The 3D viewer remains usable on camera denial or tracking startup failure. Close the camera to return to 3D. Test the actual phone, lighting, distance, orientation and print before rollout.

The local MindAR 1.2.5 image runtime and MIT license are under public/marker/mindar. Its input loader retains a backend reference so the camera buffer can be freed on close. The square cupcake.webp was compiled with MindAR OfflineCompiler 1.2.5 into cupcake.mind. Recompile and reprint together if changing the artwork. An unmodified camera stream supplies tracking on device. The AR View 2 slider adjusts only the displayed background from 1.00× to 8.00×, starting at 8.00×. No frames are sent to the server. The tracker requires camera permission, WebGL 2 and a browser that permits workers.

### Table placement and side inspection

In AR View 2, lay the 10 cm cupcake image flat and keep it visible. A short tap moves the dish onto the plane defined by that image, within 40 cm of its center. Drag sideways to rotate at the calibrated scale. This mode assumes the same flat surface continues around the card. It cannot detect table edges or changes in height.

Side view lets you inspect the dish from a low angle, including when the phone points straight down. Drag vertically to adjust the angle or horizontally to turn. On table restores the flat pose. Reset centers the dish and restores its original orientation. If the card is lost the dish is hidden until tracking resumes.

When the device reports surface support, Scan surface closes the MindAR camera and opens AR View 1 for card-free placement. A new surface must be located in that session. Physical testing should cover switching cameras, the real print scale, tilted viewing angles, tracking loss and recovery.

## Featured dishes

The root URL opens the mobile showcase. The Menu button leads to the full catalog, search, favourites, categories, QR code and staff link. The wordmark returns to the showcase. Dish links continue to open the specified menu item directly.

The landing stage loads the first published GLB directly with Model Viewer. Only dishes with a model are in the thumbnail strip. Photo opens a separate still preview. Drag to rotate and pinch to zoom. Reset restores the current model’s initial camera and orientation. AR View 1 and AR View 2 appear directly beneath the selected dish once its scale has been checked. Dishes without a GLB are labeled 3D not available in the full menu. The reference logo and decorations are in public/featured.
