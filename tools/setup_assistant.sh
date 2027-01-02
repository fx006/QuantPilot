#!/bin/sh
# Apple Silicon 本机推理，权重保存在仓库外，模型服务不需要密钥。
set -eu
cd "$(dirname "$0")/.."
uv pip install --python .venv/bin/python 'mlx-lm==0.32.2'
HF_HUB_DISABLE_XET=1 HF_HUB_DOWNLOAD_TIMEOUT=150 HF_HUB_DISABLE_IMPLICIT_TOKEN=1 .venv/bin/python - <<'PY'
from huggingface_hub import snapshot_download
from apps.api.assistant import MODEL
snapshot_download("mlx-community/Qwen3-4B-Instruct-2507-4bit",local_dir=MODEL,
                  allow_patterns=["*.safetensors","*.json","*.txt","*.jinja","README.md"])
print(MODEL)
PY
