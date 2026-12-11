"""Bank account a worker is paid on when the operator settles accepted work by transfer."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "019"
down_revision = "018"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("SET LOCAL lock_timeout='3s'")
    op.create_table("payout_details",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("holder_name", sa.String(140), nullable=False),
        sa.Column("iban_encrypted", sa.Text(), nullable=False),
        sa.Column("iban_country", sa.String(2), nullable=False),
        sa.Column("iban_last4", sa.String(4), nullable=False),
        sa.Column("bic", sa.String(11)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    # Nullable, no default: instant, and the previous code neither reads nor writes it.
    op.add_column("payment_records", sa.Column("bank_destination", sa.String(8), nullable=True))


def downgrade():
    if op.get_bind().scalar(sa.text("SELECT EXISTS(SELECT 1 FROM payout_details)")):
        raise RuntimeError("Workers are paid on these accounts: export or settle before downgrade")
    op.drop_column("payment_records", "bank_destination")
    op.drop_table("payout_details")
