from datetime import date

from rest_framework import status
from rest_framework.test import APITestCase

from animais.models import Animal
from usuarios.models import Usuario

from .datas import somar_meses
from .models import VacinaAplicada


class SomarMesesTest(APITestCase):
    def test_ajusta_fim_do_mes(self):
        self.assertEqual(somar_meses(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(somar_meses(date(2028, 1, 31), 1), date(2028, 2, 29))

    def test_vira_o_ano(self):
        self.assertEqual(somar_meses(date(2026, 11, 15), 12), date(2027, 11, 15))
        self.assertEqual(somar_meses(date(2026, 12, 10), 3), date(2027, 3, 10))


class ProximaDoseTest(APITestCase):
    def setUp(self):
        self.tutora = Usuario.objects.create_user("ana@teste.com", "Senha@123", nome="Ana")
        self.pet = Animal.objects.create(
            tutor=self.tutora, nome="Luna", especie="cachorro", sexo="femea", porte="pequeno"
        )

    def criar(self, **dados):
        base = dict(animal=self.pet, nome="V10", data_aplicacao=date(2026, 11, 10), frequencia="unica")
        return VacinaAplicada.objects.create(**{**base, **dados})

    def test_dose_unica_sem_reforco_nao_tem_proxima(self):
        self.assertIsNone(self.criar().proxima_dose)

    def test_anual(self):
        vacina = self.criar(frequencia="anual", intervalo_reforco_meses=12)
        self.assertEqual(vacina.proxima_dose, date(2027, 11, 10))

    def test_serie_em_andamento_usa_intervalo_entre_doses(self):
        vacina = self.criar(
            frequencia="serie_anual", numero_dose=1, total_doses=3,
            intervalo_doses_dias=21, intervalo_reforco_meses=12,
        )
        self.assertEqual(vacina.proxima_dose, date(2026, 12, 1))

    def test_ultima_dose_da_serie_anual_usa_reforco(self):
        vacina = self.criar(
            frequencia="serie_anual", numero_dose=3, total_doses=3,
            intervalo_doses_dias=21, intervalo_reforco_meses=12,
        )
        self.assertEqual(vacina.proxima_dose, date(2027, 11, 10))

    def test_ultima_dose_da_serie_unica_nao_tem_proxima(self):
        vacina = self.criar(
            frequencia="serie_unica", numero_dose=2, total_doses=2, intervalo_doses_dias=21,
        )
        self.assertIsNone(vacina.proxima_dose)

    def test_personalizada_so_com_reforco(self):
        vacina = self.criar(frequencia="personalizada", intervalo_reforco_meses=6)
        self.assertEqual(vacina.proxima_dose, date(2027, 5, 10))

    def test_edicao_recalcula(self):
        vacina = self.criar(frequencia="anual", intervalo_reforco_meses=12)
        vacina.data_aplicacao = date(2026, 12, 1)
        vacina.save()
        vacina.refresh_from_db()
        self.assertEqual(vacina.proxima_dose, date(2027, 12, 1))

    def test_api_calcula_mesmo_recebendo_null(self):
        # O app envia proxima_dose: null; a API deve ignorar e calcular.
        self.client.force_authenticate(self.tutora)
        resposta = self.client.post(
            "/api/agenda/vacinas/",
            {
                "animal": self.pet.id, "nome": "V10", "data_aplicacao": "2026-11-10",
                "frequencia": "serie_anual", "numero_dose": 1, "total_doses": 3,
                "intervalo_doses_dias": 21, "intervalo_reforco_meses": 12,
                "proxima_dose": None,
            },
            format="json",
        )
        self.assertEqual(resposta.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resposta.data["proxima_dose"], "2026-12-01")