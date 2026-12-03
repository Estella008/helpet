import calendar
from datetime import date


def somar_meses(data, meses):
    """Soma meses a uma data, ajustando o dia ao fim do mês (31/01 + 1 mês = 28/02)."""
    total = data.month - 1 + meses
    ano, mes = data.year + total // 12, total % 12 + 1
    return date(ano, mes, min(data.day, calendar.monthrange(ano, mes)[1]))