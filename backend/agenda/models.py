from datetime import timedelta

from django.db import models

from .datas import somar_meses


class VacinaAplicada(models.Model):
    FREQUENCIAS = [
        ("unica", "Dose única"),
        ("anual", "Anual"),
        ("serie_unica", "Várias doses, sem repetição"),
        ("serie_anual", "Várias doses, repetição anual"),
        ("personalizada", "Personalizada"),
    ]

    animal = models.ForeignKey(
        "animais.Animal",
        on_delete=models.CASCADE,
        related_name="vacinas",
    )

    nome = models.CharField(max_length=100)
    laboratorio = models.CharField(max_length=100, blank=True)
    data_aplicacao = models.DateField()

    frequencia = models.CharField(
        max_length=20,
        choices=FREQUENCIAS,
    )

    numero_dose = models.PositiveIntegerField(default=1)
    total_doses = models.PositiveIntegerField(null=True, blank=True)

    intervalo_doses_dias = models.PositiveIntegerField(
        null=True, blank=True
    )

    intervalo_reforco_meses = models.PositiveIntegerField(
        null=True, blank=True
    )

    proxima_dose = models.DateField(null=True, blank=True)
    observacoes = models.TextField(blank=True)
    codigo_sugerida = models.CharField(
        max_length=40,
        blank=True,
        default="",
    )

    class Meta:
        ordering = ["-data_aplicacao"]

    def __str__(self):
        
        return f"{self.nome} - {self.animal.nome}"
    def calcular_proxima_dose(self):
       
        serie_em_andamento = (
            self.total_doses is not None
            and self.numero_dose < self.total_doses
            and self.intervalo_doses_dias
        )
        if serie_em_andamento:
            return self.data_aplicacao + timedelta(days=self.intervalo_doses_dias)
        if self.intervalo_reforco_meses:
            return somar_meses(self.data_aplicacao, self.intervalo_reforco_meses)
        return None

    def save(self, *args, **kwargs):
        # A próxima dose é sempre derivada dos dados da aplicação,
        # para não divergir quando a vacina é editada.
        self.proxima_dose = self.calcular_proxima_dose()
        super().save(*args, **kwargs)

class Evento(models.Model):
    TIPOS = [
        ("consulta", "Consulta"),
        ("exame", "Exame"),
        ("banho_tosa", "Banho e tosa"),
        ("outro", "Outro"),
    ]
    STATUS = [
        ("agendado", "Agendado"),
        ("realizado", "Realizado"),
        ("cancelado", "Cancelado"),
    ]
    
    animal = models.ForeignKey(
        "animais.Animal",
        on_delete=models.CASCADE,
        related_name="eventos",
    )

    tipo = models.CharField(max_length=20, choices=TIPOS)
    status = models.CharField(max_length=20, choices=STATUS, default="agendado")

    # Ex.: "Retorno da displasia", "Hemograma", "Banho mensal"
    titulo = models.CharField(max_length=100)

    data = models.DateField()
    hora = models.TimeField(null=True, blank=True)  # opcional

    local = models.CharField(max_length=150, blank=True)
    # Quem atende: veterinário(a), tosador(a)...
    profissional = models.CharField(max_length=100, blank=True)
    observacoes = models.TextField(blank=True)

    # Quantos dias antes o app avisa a tutora (0 = no próprio dia)
    lembrete_dias_antes = models.PositiveSmallIntegerField(default=1)

    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["data", "hora"]

    def __str__(self):
        return f"{self.get_tipo_display()}: {self.titulo} - {self.animal.nome} ({self.data})"



class SituacaoVacinal(models.Model):
    SITUACOES = [
        ("tomou", "Tomou"),
        ("nao_tomou", "Não tomou"),
        ("nao_sei", "Não sei"),
    ]

    CODIGOS = [
        ("polivalente_canina", "Polivalente canina"),
        ("polivalente_felina", "Polivalente felina"),
        ("raiva", "Antirrábica"),
        ("leishmaniose", "Leishmaniose"),
    ]

    animal = models.ForeignKey(
        "animais.Animal",
        on_delete=models.CASCADE,
        related_name="situacoes_vacinais",
    )

    codigo = models.CharField(
        max_length=40,
        choices=CODIGOS,
    )

    situacao = models.CharField(
        max_length=20,
        choices=SITUACOES,
    )

    agendamento_pendente = models.BooleanField(default=False)

    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["animal", "codigo"],
                name="situacao_vacinal_unica_por_pet",
            )
        ]

    def __str__(self):
        return f"{self.animal.nome} - {self.codigo}: {self.situacao}"
