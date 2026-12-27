"""读取 Windows PowerShell 以当前用户身份加密的凭据，不调用子进程。"""
import ctypes
import os
from pathlib import Path

KEYS = ("AMAP_WEB_KEY", "AMAP_JS_KEY", "AMAP_SECURITY_CODE", "DEEPSEEK_API_KEY")


class Blob(ctypes.Structure):
    _fields_ = [("length", ctypes.c_uint32), ("data", ctypes.c_void_p)]


def unprotect(ciphertext):
    raw = bytes.fromhex(ciphertext)
    buf = ctypes.create_string_buffer(raw)
    src = Blob(len(raw), ctypes.addressof(buf))
    dst = Blob()
    decrypt = ctypes.windll.crypt32.CryptUnprotectData
    if not decrypt(ctypes.byref(src), None, None, None, None, 1, ctypes.byref(dst)):
        raise ValueError("无法读取当前 Windows 用户的配置")
    try:
        return ctypes.string_at(dst.data, dst.length).decode("utf-16-le").strip()
    finally:
        ctypes.memset(dst.data, 0, dst.length)
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(dst.data))


def load():
    values = {}
    if os.name != "nt" or not os.environ.get("LOCALAPPDATA"):
        return values
    base = Path(os.environ["LOCALAPPDATA"]) / "myTravelAgent" / "keys"
    for name in KEYS:
        path = base / (name + ".dpapi")
        if path.is_file():
            try:
                value = unprotect(path.read_text(encoding="ascii"))
                if value and len(value) <= 512 and value.isascii() and value.isprintable():
                    values[name] = value
            except (OSError, ValueError):
                pass
    return values
