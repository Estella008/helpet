"""
Testes automáticos da agenda.

Para rodar (na pasta backend, com o venv ativado):
    python manage.py test agenda

O Django cria um banco de TESTE vazio, roda tudo e apaga no final.
O banco de vocês não é tocado.
"""

from datetime import date

from rest_framework import status
from rest_framework.test import APITestCase

from animais.models import Animal
from usuarios.models import Usuario

from .models import Evento, VacinaAplicada


class BaseAgendaTest(APITestCase):
    """Cria duas tutoras, cada uma com um pet e um evento."""

    def setUp(self):
        self.ana = Usuario.objects.create_user("ana@teste.com", "Senha@123", nome="Ana")
        self.bia = Usuario.objects.create_user("bia@teste.com", "Senha@123", nome="Bia")

        self.thor = Animal.objects.create(
            tutor=self.ana, nome="Thor", especie="cachorro", sexo="macho", porte="grande"
        )
        self.mia = Animal.objects.create(
            tutor=self.bia, nome="Mia", especie="gato", sexo="femea", porte="pequeno"
        )

        self.evento_ana = Evento.objects.create(
            animal=self.thor, tipo="consulta", titulo="Retorno", data=date(2026, 12, 2)
        )
        self.evento_bia = Evento.objects.create(
            animal=self.mia, tipo="exame", titulo="Hemograma", data=date(2026, 12, 10)
        )

    def url_detalhe(self, evento):
        return f"/api/agenda/eventos/{evento.id}/"


class EventoDetalheTest(BaseAgendaTest):
    def test_sem_login_nao_acessa(self):
        resposta = self.client.get(self.url_detalhe(self.evento_ana))
        self.assertEqual(resposta.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_dona_ve_o_evento(self):
        self.client.force_authenticate(self.ana)
        resposta = self.client.get(self.url_detalhe(self.evento_ana))
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(resposta.data["titulo"], "Retorno")

    def test_dona_marca_como_realizado(self):
        self.client.force_authenticate(self.ana)
        resposta = self.client.patch(
            self.url_detalhe(self.evento_ana), {"status": "realizado"}, format="json"
        )
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.evento_ana.refresh_from_db()  # relê do banco para ver se salvou
        self.assertEqual(self.evento_ana.status, "realizado")

    def test_dona_cancela(self):
        self.client.force_authenticate(self.ana)
        self.client.patch(self.url_detalhe(self.evento_ana), {"status": "cancelado"}, format="json")
        self.evento_ana.refresh_from_db()
        self.assertEqual(self.evento_ana.status, "cancelado")

    def test_status_invalido_e_recusado(self):
        self.client.force_authenticate(self.ana)
        resposta = self.client.patch(
            self.url_detalhe(self.evento_ana), {"status": "feito"}, format="json"
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_dona_exclui(self):
        self.client.force_authenticate(self.ana)
        resposta = self.client.delete(self.url_detalhe(self.evento_ana))
        self.assertEqual(resposta.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Evento.objects.filter(id=self.evento_ana.id).exists())

    def test_outra_tutora_recebe_404_em_tudo(self):
        # A Ana tenta mexer no evento da Bia trocando o número na URL
        self.client.force_authenticate(self.ana)
        url = self.url_detalhe(self.evento_bia)

        self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.patch(url, {"status": "cancelado"}, format="json").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_404_NOT_FOUND)

        # E o evento da Bia continua intacto
        self.evento_bia.refresh_from_db()
        self.assertEqual(self.evento_bia.status, "agendado")

    def test_nao_pode_mover_evento_para_pet_de_outra_tutora(self):
        self.client.force_authenticate(self.ana)
        resposta = self.client.patch(
            self.url_detalhe(self.evento_ana), {"animal": self.mia.id}, format="json"
        )
        self.assertEqual(resposta.status_code, status.HTTP_400_BAD_REQUEST)


class VacinaListaTest(BaseAgendaTest):
    def test_lista_vacinas_da_tutora(self):
        # Este teste pegaria a vírgula faltando no VacinaAplicadaSerializer
        VacinaAplicada.objects.create(
            animal=self.thor, nome="V10", data_aplicacao=date(2026, 11, 10), frequencia="anual"
        )
        self.client.force_authenticate(self.ana)
        resposta = self.client.get("/api/agenda/vacinas/")
        self.assertEqual(resposta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resposta.data), 1)
        self.assertEqual(resposta.data[0]["nome"], "V10")