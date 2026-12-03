from datetime import timedelta

from django.db import migrations

from agenda.datas import somar_meses


def calcular_proximas_doses(apps, schema_editor):
    # Models históricos não têm os métodos da classe, então a regra é repetida aqui.
    VacinaAplicada = apps.get_model("agenda", "VacinaAplicada")
    for vacina in VacinaAplicada.objects.all():
        if (
            vacina.total_doses is not None
            and vacina.numero_dose < vacina.total_doses
            and vacina.intervalo_doses_dias
        ):
            proxima = vacina.data_aplicacao + timedelta(days=vacina.intervalo_doses_dias)
        elif vacina.intervalo_reforco_meses:
            proxima = somar_meses(vacina.data_aplicacao, vacina.intervalo_reforco_meses)
        else:
            proxima = None
        if vacina.proxima_dose != proxima:
            vacina.proxima_dose = proxima
            vacina.save(update_fields=["proxima_dose"])


class Migration(migrations.Migration):
    dependencies = [
        ("agenda", "0004_vacinaaplicada_codigo_sugerida"),
    ]

    operations = [
        migrations.RunPython(calcular_proximas_doses, migrations.RunPython.noop),
    ]