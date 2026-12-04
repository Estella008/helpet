"""
Preenche o banco com dados de DEMONSTRAÇÃO para a apresentação do HelPet.

Como usar (dentro da pasta backend, com o ambiente virtual ativado):

    python manage.py popular_demo            # cria os dados para admin@gmail.com
    python manage.py popular_demo --limpar   # apaga os pets desse usuário e recria tudo
    python manage.py popular_demo --extras 25  # muda quantos pets extras são gerados

As datas são calculadas a partir do dia em que o comando roda: assim sempre
há vacinas em dia, vacinas atrasadas e consultas marcadas para os próximos dias.
"""

import calendar
from datetime import date, time, timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from agenda.models import Evento, SituacaoVacinal, VacinaAplicada
from animais.models import Animal

EMAIL_PADRAO = "admin@gmail.com"


# ---------------------------------------------------------------- datas
def somar_meses(data, meses):
    """Soma meses a uma data (ex.: 31/01 + 1 mês = 28 ou 29/02)."""
    mes = data.month - 1 + meses
    ano = data.year + mes // 12
    mes = mes % 12 + 1
    dia = min(data.day, calendar.monthrange(ano, mes)[1])
    return date(ano, mes, dia)


def calcular_proxima_dose(data_aplicacao, frequencia, numero_dose=1,
                          total_doses=None, intervalo_doses_dias=None,
                          intervalo_reforco_meses=None):
    """Mesma regra que o app deve usar para a próxima dose."""
    em_serie = frequencia in ("serie_unica", "serie_anual", "personalizada")
    falta_dose = total_doses is not None and numero_dose < total_doses
    if em_serie and falta_dose and intervalo_doses_dias:
        return data_aplicacao + timedelta(days=intervalo_doses_dias)
    if intervalo_reforco_meses:
        return somar_meses(data_aplicacao, intervalo_reforco_meses)
    return None  # dose única ou série já completa


# ---------------------------------------------------------------- dados
def montar_dados(hoje):
    """Retorna a lista de pets com vacinas, situações e eventos."""
    dias = lambda n: hoje + timedelta(days=n)  # noqa: E731
    meses = lambda n: somar_meses(hoje, n)     # noqa: E731

    return [
        {
            "animal": dict(
                nome="Thor", especie="cachorro", raca="Golden Retriever",
                data_nascimento=meses(-50), sexo="macho", castrado=True,
                porte="grande", peso="32.50",
                observacoes="Muito brincalhão. Tem alergia a frango.",
            ),
            "vacinas": [
                dict(nome="V10", laboratorio="Zoetis", data_aplicacao=meses(-13),
                     frequencia="anual", codigo_sugerida="polivalente_canina"),
                dict(nome="V10", laboratorio="Zoetis", data_aplicacao=meses(-1),
                     frequencia="anual", codigo_sugerida="polivalente_canina",
                     observacoes="Reforço anual sem reações."),
                dict(nome="Antirrábica", laboratorio="Boehringer Ingelheim",
                     data_aplicacao=meses(-3), frequencia="anual",
                     codigo_sugerida="raiva"),
                dict(nome="Gripe canina", laboratorio="MSD Saúde Animal",
                     data_aplicacao=meses(-11), frequencia="anual",
                     observacoes="Reforço vence nos próximos dias."),
            ],
            "situacoes": {"polivalente_canina": "tomou", "raiva": "tomou"},
            "eventos": [
                dict(tipo="consulta", status="realizado", titulo="Check-up anual",
                     data=dias(-40), hora=time(10, 0), local="Clínica Vet Amigo",
                     profissional="Dra. Camila Rocha",
                     observacoes="Exames normais. Manter ração hipoalergênica."),
                dict(tipo="banho_tosa", status="agendado", titulo="Banho e tosa higiênica",
                     data=dias(3), hora=time(14, 30), local="Pet Shop Patinhas",
                     profissional="Júlia", lembrete_dias_antes=1),
                dict(tipo="exame", status="agendado", titulo="Raio-X do quadril",
                     data=dias(12), hora=time(9, 0), local="Clínica Vet Amigo",
                     profissional="Dr. Marcos Lima", lembrete_dias_antes=2,
                     observacoes="Ir em jejum de 8 horas."),
            ],
        },
        {
            "animal": dict(
                nome="Luna", especie="gato", raca="Siamês",
                data_nascimento=meses(-38), sexo="femea", castrado=True,
                porte="pequeno", peso="4.20",
                observacoes="Fica estressada no transporte.",
            ),
            "vacinas": [
                dict(nome="V4", laboratorio="Zoetis", data_aplicacao=meses(-14),
                     frequencia="anual", codigo_sugerida="polivalente_felina",
                     observacoes="Reforço atrasado."),
                dict(nome="Antirrábica", laboratorio="Virbac", data_aplicacao=meses(-5),
                     frequencia="anual", codigo_sugerida="raiva"),
            ],
            "situacoes": {"polivalente_felina": "tomou", "raiva": "tomou"},
            "eventos": [
                dict(tipo="consulta", status="agendado", titulo="Reforço da V4",
                     data=dias(1), hora=time(16, 0), local="Clínica Gato & Cia",
                     profissional="Dra. Fernanda Alves", lembrete_dias_antes=1),
                dict(tipo="consulta", status="cancelado", titulo="Avaliação dentária",
                     data=dias(-10), hora=time(11, 0), local="Clínica Gato & Cia",
                     profissional="Dra. Fernanda Alves",
                     observacoes="Remarcar depois do reforço da vacina."),
            ],
        },
        {
            "animal": dict(
                nome="Mel", especie="cachorro", raca="Shih Tzu",
                data_nascimento=meses(-86), sexo="femea", castrado=True,
                porte="pequeno", peso="6.80",
                observacoes="Idosa. Toma suplemento para articulações.",
            ),
            "vacinas": [
                dict(nome="V8", laboratorio="Ceva Saúde Animal", data_aplicacao=meses(-6),
                     frequencia="anual", codigo_sugerida="polivalente_canina"),
                dict(nome="Antirrábica", laboratorio="Boehringer Ingelheim",
                     data_aplicacao=meses(-6), frequencia="anual",
                     codigo_sugerida="raiva"),
                dict(nome="Leishmaniose", laboratorio="Ceva Saúde Animal",
                     data_aplicacao=meses(-4), frequencia="serie_anual",
                     numero_dose=3, total_doses=3, intervalo_doses_dias=21,
                     observacoes="Protocolo inicial completo."),
            ],
            "situacoes": {"polivalente_canina": "tomou", "raiva": "tomou"},
            "eventos": [
                dict(tipo="exame", status="realizado", titulo="Hemograma completo",
                     data=dias(-20), hora=time(8, 30), local="Laboratório VetLab",
                     profissional="Dr. Marcos Lima"),
                dict(tipo="consulta", status="agendado", titulo="Retorno com geriatra",
                     data=dias(7), hora=time(15, 0), local="Clínica Vet Amigo",
                     profissional="Dra. Camila Rocha", lembrete_dias_antes=2),
            ],
        },
        {
            "animal": dict(
                nome="Pipoca", especie="cachorro", raca="SRD (Sem raça definida)",
                data_nascimento=meses(-4), sexo="macho", castrado=False,
                porte="medio", peso="5.30",
                observacoes="Filhote adotado na feira de adoção.",
            ),
            "vacinas": [
                dict(nome="V10", laboratorio="Zoetis", data_aplicacao=dias(-45),
                     frequencia="serie_anual", numero_dose=1, total_doses=3,
                     intervalo_doses_dias=21, codigo_sugerida="polivalente_canina"),
                dict(nome="V10", laboratorio="Zoetis", data_aplicacao=dias(-24),
                     frequencia="serie_anual", numero_dose=2, total_doses=3,
                     intervalo_doses_dias=21, codigo_sugerida="polivalente_canina",
                     observacoes="3ª dose pendente."),
            ],
            # Antirrábica ainda não tomada: aparece como pendência de agendamento.
            "situacoes": {"polivalente_canina": "tomou", "raiva": "nao_tomou"},
            "eventos": [
                dict(tipo="consulta", status="agendado", titulo="3ª dose da V10",
                     data=dias(5), hora=time(10, 30), local="Clínica Vet Amigo",
                     profissional="Dr. Marcos Lima", lembrete_dias_antes=1),
                dict(tipo="outro", status="agendado", titulo="Castração (avaliação)",
                     data=dias(30), local="Clínica Vet Amigo",
                     profissional="Dra. Camila Rocha", lembrete_dias_antes=3),
            ],
        },
        {
            "animal": dict(
                nome="Nina", especie="gato", raca="SRD (Sem raça definida)",
                data_nascimento=meses(-14), sexo="femea", castrado=False,
                porte="pequeno", peso="3.10",
                observacoes="Resgatada da rua; histórico vacinal incompleto.",
            ),
            "vacinas": [
                dict(nome="V3", laboratorio="Virbac", data_aplicacao=meses(-2),
                     frequencia="anual", codigo_sugerida="polivalente_felina"),
            ],
            # Não se sabe se tomou antirrábica: também vira pendência.
            "situacoes": {"polivalente_felina": "tomou", "raiva": "nao_sei"},
            "eventos": [
                dict(tipo="exame", status="agendado", titulo="Teste FIV/FeLV",
                     data=dias(9), hora=time(13, 0), local="Clínica Gato & Cia",
                     profissional="Dra. Fernanda Alves", lembrete_dias_antes=1),
            ],
        },
    ]


# ---------------------------------------------------------------- pets extras
# Além dos 5 pets acima (pensados para o roteiro da apresentação), o comando
# gera vários outros com histórico vacinal de vários anos. Usa um "random"
# com semente fixa: rodando de novo, sai sempre o mesmo conjunto de dados.

NOMES_EXTRAS = [
    ("Bob", "cachorro", "macho"), ("Amora", "cachorro", "femea"),
    ("Simba", "gato", "macho"), ("Frida", "gato", "femea"),
    ("Paçoca", "cachorro", "macho"), ("Jade", "cachorro", "femea"),
    ("Tom", "gato", "macho"), ("Mia", "gato", "femea"),
    ("Rex", "cachorro", "macho"), ("Bela", "cachorro", "femea"),
    ("Félix", "gato", "macho"), ("Cacau", "cachorro", "femea"),
    ("Zeus", "cachorro", "macho"), ("Mimi", "gato", "femea"),
    ("Toby", "cachorro", "macho"), ("Pantera", "gato", "femea"),
    ("Max", "cachorro", "macho"), ("Princesa", "cachorro", "femea"),
    ("Garfield", "gato", "macho"), ("Lola", "gato", "femea"),
    ("Duque", "cachorro", "macho"), ("Kiara", "cachorro", "femea"),
    ("Oliver", "gato", "macho"), ("Belinha", "gato", "femea"),
    ("Scooby", "cachorro", "macho"),
]

RACAS_EXTRAS = {
    "cachorro": [
        ("SRD (Sem raça definida)", "medio", 8, 20),
        ("Labrador Retriever", "grande", 25, 36),
        ("Poodle", "pequeno", 3, 8),
        ("Border Collie", "medio", 14, 22),
        ("Yorkshire Terrier", "pequeno", 2, 4),
        ("Pastor Alemão", "grande", 28, 40),
        ("Beagle", "medio", 9, 15),
        ("Pinscher", "pequeno", 2, 5),
        ("Buldogue Francês", "pequeno", 8, 14),
        ("Rottweiler", "grande", 35, 55),
    ],
    "gato": [
        ("SRD (Sem raça definida)", "pequeno", 3, 6),
        ("Persa", "pequeno", 3, 6),
        ("Maine Coon", "medio", 5, 9),
        ("Angorá", "pequeno", 3, 5),
        ("Ragdoll", "medio", 4, 8),
        ("British Shorthair", "medio", 4, 7),
    ],
}

POLIVALENTES = {"cachorro": ["V8", "V10"], "gato": ["V3", "V4", "V5"]}
CODIGO_POLIVALENTE = {"cachorro": "polivalente_canina", "gato": "polivalente_felina"}
LABORATORIOS = ["Zoetis", "MSD Saúde Animal", "Boehringer Ingelheim",
                "Ceva Saúde Animal", "Virbac"]
VETS = [("Clínica Vet Amigo", "Dra. Camila Rocha"),
        ("Clínica Vet Amigo", "Dr. Marcos Lima"),
        ("Clínica Gato & Cia", "Dra. Fernanda Alves"),
        ("Hospital Veterinário Central", "Dr. Rafael Souza")]
TITULOS_EVENTOS = [
    ("consulta", "Consulta de rotina"), ("consulta", "Retorno"),
    ("exame", "Hemograma"), ("exame", "Ultrassom abdominal"),
    ("banho_tosa", "Banho e tosa"), ("outro", "Aplicação de vermífugo"),
    ("outro", "Antipulgas"), ("consulta", "Avaliação dermatológica"),
]


def gerar_vacinas_extras(rng, especie, nascimento, hoje):
    """Monta o histórico vacinal: série de filhote + reforços anuais."""
    vacinas = []
    lab = rng.choice(LABORATORIOS)  # tutores costumam manter o mesmo laboratório
    polivalente = rng.choice(POLIVALENTES[especie])
    codigo_poli = CODIGO_POLIVALENTE[especie]
    jitter = lambda: timedelta(days=rng.randint(-10, 10))  # noqa: E731

    # 25% dos pets estão com o último reforço atrasado (pulamos o último ano).
    atrasado = rng.random() < 0.25
    # 20% não têm registro de antirrábica (vira "Não tomou" ou "Não sei").
    sem_raiva = rng.random() < 0.20

    # Série de filhote: 3 doses a cada 21 dias, começando com ~60 dias de vida.
    inicio = nascimento + timedelta(days=60)
    for dose in (1, 2, 3):
        data = inicio + timedelta(days=21 * (dose - 1))
        if data <= hoje:
            vacinas.append(dict(
                nome=polivalente, laboratorio=lab, data_aplicacao=data,
                frequencia="serie_anual", numero_dose=dose, total_doses=3,
                intervalo_doses_dias=21, codigo_sugerida=codigo_poli,
            ))

    # Antirrábica com ~4 meses, depois reforço anual.
    raiva = [nascimento + timedelta(days=120)]
    # Reforços anuais da polivalente e da antirrábica (no máximo 5 anos).
    anos = min((hoje - nascimento).days // 365, 5)
    reforcos = [somar_meses(inicio + timedelta(days=42), 12 * k) + jitter()
                for k in range(1, anos + 1)]
    raiva += [somar_meses(raiva[0], 12 * k) + jitter() for k in range(1, anos + 1)]

    reforcos = [d for d in reforcos if d <= hoje]
    raiva = [d for d in raiva if d <= hoje]
    if atrasado:
        reforcos = reforcos[:-1]
        raiva = raiva[:-1]

    for d in reforcos:
        vacinas.append(dict(nome=polivalente, laboratorio=lab, data_aplicacao=d,
                            frequencia="anual", codigo_sugerida=codigo_poli))
    if not sem_raiva:
        for d in raiva:
            vacinas.append(dict(nome="Antirrábica", laboratorio=lab, data_aplicacao=d,
                                frequencia="anual", codigo_sugerida="raiva"))

    # Vacinas opcionais (sem código sugerido, como as "adicionadas pelo tutor").
    if anos >= 1:
        ultimo_ano = somar_meses(hoje, -rng.randint(1, 11))
        if especie == "cachorro":
            if rng.random() < 0.6:
                vacinas.append(dict(nome="Gripe canina", laboratorio=lab,
                                    data_aplicacao=ultimo_ano, frequencia="anual"))
            if rng.random() < 0.4:
                vacinas.append(dict(nome="Giárdia", laboratorio=lab,
                                    data_aplicacao=ultimo_ano, frequencia="serie_anual",
                                    numero_dose=2, total_doses=2, intervalo_doses_dias=21))
            if rng.random() < 0.3:
                vacinas.append(dict(nome="Leishmaniose", laboratorio="Ceva Saúde Animal",
                                    data_aplicacao=ultimo_ano, frequencia="serie_anual",
                                    numero_dose=3, total_doses=3, intervalo_doses_dias=21))
        elif rng.random() < 0.5:
            vacinas.append(dict(nome="Leucemia felina (FeLV)", laboratorio=lab,
                                data_aplicacao=ultimo_ano, frequencia="anual"))

    situacoes = {codigo_poli: "tomou" if any(
        v["codigo_sugerida"] == codigo_poli for v in vacinas) else "nao_sei"}
    situacoes["raiva"] = (rng.choice(["nao_tomou", "nao_sei"])
                          if sem_raiva or not raiva else "tomou")
    return vacinas, situacoes


def gerar_eventos_extras(rng, hoje):
    eventos = []
    for _ in range(rng.randint(1, 4)):
        tipo, titulo = rng.choice(TITULOS_EVENTOS)
        local, profissional = rng.choice(VETS)
        if tipo == "banho_tosa":
            local, profissional = "Pet Shop Patinhas", "Júlia"
        deslocamento = rng.randint(-90, 45)
        if deslocamento < 0:
            status = "cancelado" if rng.random() < 0.1 else "realizado"
        else:
            status = "agendado"
        eventos.append(dict(
            tipo=tipo, status=status, titulo=titulo,
            data=hoje + timedelta(days=deslocamento),
            hora=time(rng.randint(8, 17), rng.choice([0, 30])),
            local=local, profissional=profissional,
            lembrete_dias_antes=rng.choice([0, 1, 1, 2, 3]),
        ))
    return eventos


def gerar_pets_extras(hoje, quantidade, semente=5):
    import random
    rng = random.Random(semente)
    pets = []
    for nome, especie, sexo in NOMES_EXTRAS[:quantidade]:
        raca, porte, peso_min, peso_max = rng.choice(RACAS_EXTRAS[especie])
        # Idade entre 5 meses e 12 anos.
        nascimento = hoje - timedelta(days=rng.randint(150, 12 * 365))
        filhote = (hoje - nascimento).days < 365
        peso = rng.uniform(peso_min, peso_max) * (0.5 if filhote else 1)
        vacinas, situacoes = gerar_vacinas_extras(rng, especie, nascimento, hoje)
        pets.append({
            "animal": dict(
                nome=nome, especie=especie, raca=raca, data_nascimento=nascimento,
                sexo=sexo, castrado=(not filhote and rng.random() < 0.7),
                porte=porte, peso=f"{peso:.2f}",
            ),
            "vacinas": vacinas,
            "situacoes": situacoes,
            "eventos": gerar_eventos_extras(rng, hoje),
        })
    return pets


def definir_pendencia(codigo, situacao):
    """Mesma regra do SituacaoVacinalSerializer."""
    return situacao in ("nao_tomou", "nao_sei") and codigo != "leishmaniose"


# ---------------------------------------------------------------- comando
class Command(BaseCommand):
    help = "Preenche o banco com pets, vacinas e eventos de demonstração."

    def add_arguments(self, parser):
        parser.add_argument("--email", default=EMAIL_PADRAO,
                            help=f"Tutor que receberá os dados (padrão: {EMAIL_PADRAO}).")
        parser.add_argument("--limpar", action="store_true",
                            help="Apaga TODOS os pets desse tutor antes de recriar.")
        parser.add_argument("--extras", type=int, default=2,
                            help=f"Quantos pets extras gerar, além dos 5 do roteiro "
                                 f"(padrão: 2, máximo: {len(NOMES_EXTRAS)}).")

    @transaction.atomic
    def handle(self, *args, **opcoes):
        Usuario = get_user_model()
        email = opcoes["email"].lower()
        try:
            tutor = Usuario.objects.get(email=email)
        except Usuario.DoesNotExist:
            raise CommandError(f"Usuário {email} não encontrado. Cadastre-o primeiro.")

        if opcoes["limpar"]:
            # Apagar o animal apaga junto vacinas, situações e eventos (CASCADE).
            total, _ = Animal.objects.filter(tutor=tutor).delete()
            self.stdout.write(self.style.WARNING(f"Registros apagados: {total}"))

        hoje = date.today()
        extras = max(0, min(opcoes["extras"], len(NOMES_EXTRAS)))
        for pet in montar_dados(hoje) + gerar_pets_extras(hoje, extras):
            dados_animal = pet["animal"]
            if Animal.objects.filter(tutor=tutor, nome=dados_animal["nome"]).exists():
                self.stdout.write(f"- {dados_animal['nome']} já existe, pulando "
                                  "(use --limpar para recriar).")
                continue

            animal = Animal.objects.create(tutor=tutor, **dados_animal)

            # Só a aplicação mais recente de cada vacina tem "próxima dose";
            # as antigas são histórico (senão apareceriam como atrasadas).
            mais_recente = {}
            for v in pet["vacinas"]:
                atual = mais_recente.get(v["nome"])
                if atual is None or v["data_aplicacao"] > atual:
                    mais_recente[v["nome"]] = v["data_aplicacao"]

            for v in pet["vacinas"]:
                v.setdefault("numero_dose", 1)
                v.setdefault("codigo_sugerida", "")
                if v["frequencia"] in ("anual", "serie_anual"):
                    v.setdefault("intervalo_reforco_meses", 12)
                v["proxima_dose"] = calcular_proxima_dose(
                    v["data_aplicacao"], v["frequencia"], v["numero_dose"],
                    v.get("total_doses"), v.get("intervalo_doses_dias"),
                    v.get("intervalo_reforco_meses"),
                )
                if v["data_aplicacao"] < mais_recente[v["nome"]]:
                    v["proxima_dose"] = None
                VacinaAplicada.objects.create(animal=animal, **v)

            for codigo, situacao in pet["situacoes"].items():
                SituacaoVacinal.objects.update_or_create(
                    animal=animal, codigo=codigo,
                    defaults={"situacao": situacao,
                              "agendamento_pendente": definir_pendencia(codigo, situacao)},
                )

            for e in pet["eventos"]:
                Evento.objects.create(animal=animal, **e)

            self.stdout.write(self.style.SUCCESS(
                f"+ {animal.nome}: {len(pet['vacinas'])} vacinas, "
                f"{len(pet['eventos'])} eventos"
            ))

        self.stdout.write(self.style.SUCCESS(f"Pronto! Dados criados para {tutor.email}."))