"""Add new image index

Revision ID: 261407fc5a0b
Revises: b496ba6351e9
Create Date: 2026-11-28 15:09:03.779680

"""

from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "261407fc5a0b"
down_revision: str | Sequence[str] | None = "b496ba6351e9"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_index(
        "ix_images_captured_at_camera",
        "images",
        ["captured_at", "camera"],
        unique=False,
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("ix_images_captured_at_camera", table_name="images")
