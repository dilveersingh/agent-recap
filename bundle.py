"""Build reproducible scanner downloads with only explicit public files."""
import gzip
import io
from pathlib import Path
import tarfile
import zipfile

files = [Path(name) for name in ("run.py", "index.html", "LICENSE", "LICENSE-agent-wrapped.txt",
                                  "LICENSE-icons.txt", "OFL-DMSans.txt", "OFL-InstrumentSerif.txt")]
files += sorted(Path("scripts").rglob("*.py"))
with open("agent-recap.tar.gz", "wb") as output, gzip.GzipFile(fileobj=output, mode="wb", mtime=0) as gz, \
        tarfile.open(mode="w", fileobj=gz) as archive, zipfile.ZipFile("agent-recap.pyz", "w") as cli:
    for path in files:
        body = path.read_bytes().replace(b"\r\n", b"\n")
        info = tarfile.TarInfo("agent-recap/" + path.as_posix())
        info.size = len(body)
        archive.addfile(info, io.BytesIO(body))
        cli.writestr(zipfile.ZipInfo(path.as_posix()), body, zipfile.ZIP_DEFLATED)
    cli.writestr(zipfile.ZipInfo("__main__.py"), """from run import main
if __name__ == '__main__':
    main()
""")
