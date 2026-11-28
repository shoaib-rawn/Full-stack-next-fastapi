"""Store public Notebook embeddings for LedgerBot semantic retrieval.

Revision ID: c4d3e2f1a0b9
Revises: b9a420f68c31
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c4d3e2f1a0b9"
down_revision: Union[str, Sequence[str], None] = "b9a420f68c31"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.create_table(
        "notebook_vectors",
        sa.Column("chunk_key", sa.String(80), primary_key=True),
        sa.Column("language", sa.String(2), nullable=False),
        sa.Column("skill_number", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("content_hash", sa.String(64), nullable=False),
        sa.Column("embedding_model", sa.String(80), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("language IN ('en', 'ur')", name="ck_notebook_vectors_language"),
    )
    op.execute("ALTER TABLE notebook_vectors ADD COLUMN embedding vector(768) NOT NULL")
    op.create_index("ix_notebook_vectors_language", "notebook_vectors", ["language"])


def downgrade() -> None:
    op.drop_index("ix_notebook_vectors_language", table_name="notebook_vectors")
    op.drop_table("notebook_vectors")
    # Keep the shared vector extension: another feature may use it.
