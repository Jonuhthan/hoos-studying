# saves the review photos in GCS bucket, db only stores each path, frontend shows it from URL
import logging
import os 
import uuid

from google.cloud import storage

BUCKET_NAME = os.getenv("PHOTO_BUCKET", "")

ALLOWED_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp"}
MAX_BYTES = 8 * 1024**2  # 8 MB
MAX_PER_REVIEW = 10

_bucket = None

def _get_bucket():
    global _bucket
    if _bucket is None:
        if not BUCKET_NAME:
            raise ValueError("PHOTO_BUCKET env var not set")
        _bucket = storage.Client().bucket(BUCKET_NAME)
    return _bucket

def save_photo(review_id: int, data: bytes, content_type: str) -> str:
    # randomize file names so uploads cannot overwrite each other, and so users cannot guess the URL of other photos
    path = f"reviews/{review_id}/{uuid.uuid4().hex}.{ALLOWED_TYPES[content_type]}"
    _get_bucket().blob(path).upload_from_string(data, content_type=content_type)
    return path

def delete_photo_files(paths):
    for path in paths:
        try:
            _get_bucket().blob(path).delete()
        except Exception as e:
            logging.warning(f"Failed to delete photo {path}: {e}")