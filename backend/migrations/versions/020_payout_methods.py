"""A worker can also be paid on a mobile money wallet."""
import sqlalchemy as sa
from alembic import op

revision = "020"
down_revision = "019"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("SET LOCAL lock_timeout='3s'")
    # Additive: existing rows are bank accounts, and the previous code ignores both columns.
    op.add_column("payout_details", sa.Column("method", sa.String(16), nullable=False, server_default="iban"))
    op.add_column("payout_details", sa.Column("wallet", sa.String(40), nullable=True))


def downgrade():
    if op.get_bind().scalar(sa.text("SELECT EXISTS(SELECT 1 FROM payout_details WHERE method <> 'iban')")):
        raise RuntimeError("Workers are paid on these wallets: settle or export before downgrade")
    op.drop_column("payout_details", "wallet")
    op.drop_column("payout_details", "method")
