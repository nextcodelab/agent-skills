# Shared toolkit Python

From the toolkit root, use `tools\python\python.cmd` to run a Python script with the bundled Windows x64 interpreter.

```powershell
& '.\tools\python\python.cmd' --version
& '.\tools\python\python.cmd' '.\tools\narration\narrate.py' --list-voices
```

Tool-specific packages live under `tools/python/packages/` in separate folders so their dependencies can evolve independently. To restore Graphify or narration packages, run `setup-packages.ps1 -Component Graphify` or `-Component Narration`. Once installed, the packages and interpreter travel with the toolkit. Blender and Krita ship with their own application-specific Python components.

The bundled Windows runtime is CPython 3.12.10. Keep it on 3.12 while native cp312 video/voice packages depend on it; Python 3.12.16 is source-only on Windows, so it has no embeddable runtime to swap in. Blender scripting uses Blender's own py Python. Revisit the runtime only after matching wheels and checking the installed package components.

Run `setup-packages.ps1 -Component Production` to install OpenCV, PyAV, SciPy, SoundFile, pyloudnorm, pysubs2, PySceneDetect, and Matplotlib. The shared launch command also exposes the existing MoviePy, Pillow, and NumPy packages.


