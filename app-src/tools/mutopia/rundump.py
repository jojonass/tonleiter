"""Run LilyPond with the note dumper on Mutopia sources.  Usage: rundump.py <src.ly> <outname>"""
import re, subprocess, sys, pathlib, shutil
import lilypond
B = str(pathlib.Path(lilypond.executable()).parent) + '/'
HERE = pathlib.Path(__file__).resolve().parent
W = HERE / 'work'
W.mkdir(exist_ok=True)


def run(src, name):
    src = pathlib.Path(src)
    d = W / name
    if d.exists():
        shutil.rmtree(d)
    shutil.copytree(src.parent, d, symlinks=True, ignore_dangling_symlinks=True)
    f = d / src.name
    subprocess.run([B + 'convert-ly', '-e', str(f)], capture_output=True)
    s = f.read_text(errors='replace')
    s = re.sub(r'(\\version\s+"[^"]+")', r'\1\n\\include "' + str(HERE / 'dump.ly') + '"', s, count=1)
    f.write_text(s)
    out = d / name
    for p in d.glob('*.dump'):
        p.unlink()
    r = subprocess.run([B + 'lilypond', '-s', '-dno-point-and-click', '-o', str(out), str(f)], capture_output=True, text=True, cwd=d, timeout=300)
    dumps = sorted(d.glob('*.dump'))
    if r.returncode != 0:
        print(name, 'LILYPOND ERROR', r.stderr[-800:])
    return dumps


if __name__ == '__main__':
    print(run(sys.argv[1], sys.argv[2]))
