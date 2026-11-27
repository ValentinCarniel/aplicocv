"""Extracción de texto desde PDFs de CV."""
from __future__ import annotations

import re
from io import BytesIO

from pypdf import PdfReader

from ..errors import ApiError

MAX_PAGES = 10
MIN_TEXT_CHARS = 50


def clean_text(text: str) -> str:
    text = text.replace("\x00", " ").replace("\r", "\n")
    lines = [re.sub(r"[ \t\u00a0]+", " ", line).strip() for line in text.split("\n")]
    cleaned = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def extract_text_from_pdf(data: bytes, max_bytes: int) -> str:
    if not data:
        raise ApiError(400, "empty_file", "El archivo está vacío")
    if len(data) > max_bytes:
        raise ApiError(413, "file_too_large", "El archivo supera el tamaño máximo")
    if not data.lstrip()[:5] == b"%PDF-":
        raise ApiError(415, "invalid_pdf", "El archivo no es un PDF válido")

    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted and not reader.decrypt(""):
            raise ApiError(422, "pdf_encrypted", "El PDF está protegido con contraseña")
        pages = [reader.pages[i] for i in range(min(len(reader.pages), MAX_PAGES))]
        text = "\n".join((page.extract_text() or "") for page in pages)
    except ApiError:
        raise
    except Exception as exc:  # pypdf lanza distintos errores ante PDFs corruptos
        raise ApiError(422, "invalid_pdf", "No se pudo leer el PDF") from exc

    text = clean_text(text)
    if len(text) < MIN_TEXT_CHARS:
        raise ApiError(
            422, "pdf_no_text", "El PDF no contiene texto seleccionable (¿es una imagen escaneada?)"
        )
    return text
