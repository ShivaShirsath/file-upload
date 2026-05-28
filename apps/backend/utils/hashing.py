import hashlib

def compute_sha256(data: bytes) -> str:
    """Computes SHA-256 hash of binary data."""
    return hashlib.sha256(data).hexdigest()

def compute_file_sha256(file_path: str) -> str:
    """Computes SHA-256 hash of a file by streaming it in chunks."""
    sha256_hash = hashlib.sha256()
    with open(file_path, "rb") as f:
        # Read in 64kb chunks
        for byte_block in iter(lambda: f.read(65536), b""):
            sha256_hash.update(byte_block)
    return sha256_hash.hexdigest()
