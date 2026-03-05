"""
Custom Cloudinary storage backend for Django 6.0+.

django-cloudinary-storage 0.3.0 is incompatible with modern Django,
so we use the cloudinary SDK directly.
"""

import os
import cloudinary
import cloudinary.uploader
import cloudinary.api
from django.conf import settings
from django.core.files.storage import Storage


class CloudinaryMediaStorage(Storage):
    """Simple Cloudinary storage using the cloudinary SDK directly."""

    def __init__(self):
        cfg = getattr(settings, 'CLOUDINARY_STORAGE', {})
        cloudinary.config(
            cloud_name=cfg.get('CLOUD_NAME', ''),
            api_key=cfg.get('API_KEY', ''),
            api_secret=cfg.get('API_SECRET', ''),
        )

    def _public_id(self, name):
        """Convert Django file name to Cloudinary public_id (no extension)."""
        # Remove extension — Cloudinary adds it based on format
        root, _ext = os.path.splitext(name)
        return root

    def _save(self, name, content):
        """Upload file to Cloudinary, return the relative name."""
        public_id = self._public_id(name)
        result = cloudinary.uploader.upload(
            content,
            public_id=public_id,
            resource_type='image',
            overwrite=True,
            invalidate=True,
        )
        # Return the name as-is (relative path), not the full URL
        return name

    def url(self, name):
        """Return the full Cloudinary URL for a file."""
        if not name:
            return ''
        public_id = self._public_id(name)
        ext = os.path.splitext(name)[1].lstrip('.')
        return cloudinary.CloudinaryImage(public_id).build_url(format=ext, secure=True)

    def exists(self, name):
        """Check if file exists in Cloudinary."""
        try:
            public_id = self._public_id(name)
            cloudinary.api.resource(public_id, resource_type='image')
            return True
        except cloudinary.api.NotFound:
            return False
        except Exception:
            return False

    def delete(self, name):
        """Delete file from Cloudinary."""
        try:
            public_id = self._public_id(name)
            cloudinary.uploader.destroy(public_id, resource_type='image')
        except Exception:
            pass

    def size(self, name):
        """Return file size from Cloudinary."""
        try:
            public_id = self._public_id(name)
            info = cloudinary.api.resource(public_id, resource_type='image')
            return info.get('bytes', 0)
        except Exception:
            return 0
