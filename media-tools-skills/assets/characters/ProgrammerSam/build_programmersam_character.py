from pathlib import Path
import runpy
library = Path(__file__).resolve().parents[1]
build = runpy.run_path(str(library / 'build_professions_cast.py'))
build['make_scene']('ProgrammerSam')
