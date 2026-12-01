from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("payouts", "0001_initial"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.AddField(
                    model_name="payout",
                    name="payment_destination",
                    field=models.ForeignKey(
                        to="payouts.paymentdestination",
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="payouts",
                        null=True,
                        blank=True,
                    ),
                ),
            ],
            state_operations=[
                migrations.AlterField(
                    model_name="payout",
                    name="payment_destination",
                    field=models.ForeignKey(
                        to="payouts.paymentdestination",
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="payouts",
                        null=True,
                        blank=True,
                    ),
                ),
            ],
        ),
    ]
