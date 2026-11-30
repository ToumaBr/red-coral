# Red Coral

Website for Red Coral, natural Mediterranean red coral gems for jewelry from Bizerte, Tunisia.

- `index.html`, `style.css`, `main.js`: the site (three.js, no build step).
- `assets/models/*.glb`: animated 3D models exported from Blender.
- `blender/build_scene.py`: the Blender script that builds the coral reef, fish school and gem pieces, keyframes their animation and exports the GLB files. The `.blend` files are saved next to it so you can open and edit them in Blender.

Rebuild the models: `blender -b -P blender/build_scene.py` (or `pip install bpy` and `python blender/build_scene.py`).

Preview locally: `python3 -m http.server` and open http://localhost:8000.

Text marked "Placeholder" is still to be confirmed by Red Coral.
