V10.3 prototype note: this file is retained historical renderer documentation. Its production deployment and service-worker instructions do not apply to this isolated package. Follow ../LAUNCH.txt and ../ANIMATION-NOTES.txt.

# Metropolis v8.7 visual review

Open **Explore → What am I building? → Metropolis**. Reporting controls use the existing application period and evidence rules. The five main districts have equal land area and adapt to the largest district's plot count. Unassigned districts remain quiet public spaces. If a plan contains more than five pillars, additional records appear on annex plots and in the district navigation. The Whole-life inspector lists records outside the pillars. District and record buttons work with a keyboard and remain available if the renderer cannot start.

There is one architectural level per recorded action. Levels are arranged by construction state. They do not represent chronology. Very large objectives compress the storey spacing to maintain city scale. Roads, the old quay, planting and vessels provide context. The city reads the existing reporting payload and makes no storage writes.

**City experience** shows the full waterfront. **Focus on my plan** softens the town buildings and vegetation in the city and its reflections. Coloured enamel at each objective plinth marks plan buildings in either mode. Planned frames are blue, in-progress construction is amber, and completed storeys have enclosed, illuminated façades. The switch keeps the camera and inspection in place. It remembers the mode during in-app navigation and resets to City experience on a fresh page load. An empty city explicitly identifies its architecture as scenery.

## Release files and rollback

Serve on HTTPS or a loopback development server. In addition to the existing Personal Plan files, keep the following paths:

- metropolis/metropolis.css
- metropolis/view.js
- metropolis/city.js
- metropolis/atmosphere.js
- metropolis/engine.js
- metropolis/pavilion.glb
- metropolis/harbour.glb
- metropolis/abbey.glb
- All HDR, JPEG and PNG files inside metropolis/

Keep ASSET-CREDITS.txt, ABBEY-LICENSE.txt and THREE-LICENSE.txt with the package. To inspect the build, run `python3 -m http.server 8080 --bind 127.0.0.1` from the extracted application directory and open http://127.0.0.1:8080 in a browser. Wait for the offline cache confirmation before disconnecting.

Serve JavaScript with a JavaScript MIME type and keep each relative path. The v8.7 worker checks SHA-256 for each runtime file before making the release available. Release the entire file set together, including index.html, app.js, sw.js, the existing stylesheet, and the support files. Keep the existing hosting origin to retain local data.

The production baseline is **v8.3** at Git revision **aa7d2746511fe059ecc0541c0bdc517aedabad31**. Keep that coherent file set for rollback. On a test origin, restoring those files and activating the v8.3 worker through the app's update flow reinstates the previous application release while retaining the data store. The v8.6 artwork is retained in its prior implementation archive. The v8.7 review package runs from a local HTTP server without npm or Blender.

## Rendering and assets

- **Three.js r187** is from the Three.js contributors' npm release under the MIT licence. THREE-LICENSE.txt accompanies the vendored code. [Three.js source](https://github.com/mrdoob/three.js/tree/r187)
- **Ethos pavilion** is an original Blender 4.3.2 model. build-pavilion.py is the editable source and exports pavilion.glb. The standing-seam dome, carved stone profile and twelve fluted columns were modelled for Metropolis. No external model or texture was used.
- **Harbour kit** is original Blender 4.3.2 geometry in harbour.glb. The editable build-harbour.py source constructs six façade families with recessed glazing, masonry profiles, voussoirs, mullions, balconies and sun fins. It also creates lower-detail background façades, three branching tree families, the heritage beacon and the harbour ferries. The copper cupola has a layered drum, recessed openings and individually modelled ribs. A Blender BVH ray pass bakes local occlusion into vertex colours on the dome and six façade modules.
- **Decorative architecture** includes a CC0 Romanesque nave with Boppard stained glass, adapted from BabylonJS Assets. The dome, nave, beacon and surrounding terraces are scenery. Only the objectives within the five marked districts and any annexes own selectable storeys.
- **Materials** combine Amazon Lumberyard Bistro diffuse images, world-space texture projection, masonry joints and local relief. Glazing combines interior and curtain images with emissive shading. The branches use textured cutouts on Blender trunks.
- **Lighting and atmosphere** use image-based light from Venice Sunset, a Belfast sky and a distant cylindrical shore from Simon’s Town Harbour. These are a composite landscape. The shore has no individual navigable structures. The near water uses a separate planar reflection pass. Rendering is on demand with a pixel cap.
- **Offline files** include converted and original assets. The scene makes no requests to external hosts. Asset sources, adaptations and licences appear in ASSET-CREDITS.txt and ABBEY-LICENSE.txt.

To rebuild the vendored engine, copy engine-entry.js to a temporary workspace and run:

    npm install --save-exact three@0.187.0 esbuild@0.28.2
    ./node_modules/.bin/esbuild engine-entry.js --bundle --format=esm --target=safari15 --minify --outfile=engine.js

Copy the generated engine to metropolis/engine.js. To rebuild the pavilion, run from the repository root:

    blender -b --factory-startup --python-exit-code 1 --python metropolis/build-pavilion.py
    blender -b --factory-startup --python-exit-code 1 --python metropolis/build-harbour.py

Refresh the corresponding SHA-256 entries in sw.js after changing a runtime asset.
