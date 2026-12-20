"""Gera a versão web (stlite) do painel em web/dist/.

O stlite roda o próprio Streamlit dentro do navegador (Python via WebAssembly),
sem servidor. Os arquivos .py e os JSON são copiados como estão; nada é reescrito.

Uso:  python web/construir.py
"""
import base64
import json
import shutil
import subprocess
import sys
from pathlib import Path

PAINEL = Path(__file__).resolve().parents[1]
REPO = PAINEL.parent
DIST = PAINEL / "web" / "dist"
VERSAO_STLITE = "1.13.0"

# Pacotes que o stlite buscaria no PyPI. A página publicada não pode acessar o PyPI,
# então eles vão junto, como arquivos da própria página (todos são Python puro).
PACOTES = ["plotly==7.2.0", "narwhals==2.31.0", "itsdangerous==2.2.0", "python-multipart==0.0.37"]

# Arquivos montados no sistema de arquivos virtual do navegador.
# Mantém a mesma estrutura do repositório para que painel/dados.py encontre os JSON.
origens = sorted(
    [p for p in PAINEL.rglob("*.py") if "web" not in p.parts and "tests" not in p.parts]
    + list((PAINEL / ".streamlit").glob("*.toml"))
    + list((REPO / "premio-cnj-tjac" / "dados").glob("*.json"))
)

shutil.rmtree(DIST, ignore_errors=True)
arquivos = {}
for origem in origens:
    relativo = origem.relative_to(REPO).as_posix()
    # A hospedagem só serve alguns tipos; .py, .toml e .json vão como .txt
    servido = f"arquivos/{relativo}.txt"
    destino = DIST / servido
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(origem, destino)
    arquivos[relativo] = {"url": f"./{servido}"}

pasta_pacotes = DIST / "pacotes"
subprocess.run(
    [sys.executable, "-m", "pip", "download", "-q", "--no-deps", "--only-binary=:all:",
     "--python-version", "3.14", "--platform", "any", "-d", str(pasta_pacotes), *PACOTES],
    check=True,
)
# Pacotes .whl não são servidos: viram texto base64, decodificado na página
rodas = []
for roda in sorted(pasta_pacotes.glob("*.whl")):
    (pasta_pacotes / f"{roda.name}.b64.txt").write_text(base64.b64encode(roda.read_bytes()).decode())
    roda.unlink()
    rodas.append(roda.name)

modelo = (PAINEL / "web" / "modelo.html").read_text(encoding="utf-8")
html = (
    modelo.replace("__VERSAO__", VERSAO_STLITE).replace("__ARQUIVOS__", json.dumps(arquivos, indent=2))
    .replace("__PACOTES__", json.dumps(rodas))
)
(DIST / "index.html").write_text(html, encoding="utf-8")
print(f"{len(arquivos)} arquivos e {len(rodas)} pacotes em {DIST}")
