
from django.db import transaction
from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Evento, VacinaAplicada, SituacaoVacinal
from .serializers import (
    EventoSerializer,
    VacinaAplicadaSerializer,
    SituacaoVacinalSerializer,
)


# Vacinas que fazem parte da lista pré-cadastrada.
VACINAS_SUGERIDAS = [
    "raiva",
    "polivalente_canina",
    "polivalente_felina",
    
]


class VacinaListCreateView(generics.ListCreateAPIView):
    serializer_class = VacinaAplicadaSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        vacinas = VacinaAplicada.objects.filter(
            animal__tutor=self.request.user
        )

        animal_id = self.request.query_params.get("animal")

        if animal_id:
            if not animal_id.isdigit() or int(animal_id) <= 0:
                raise ValidationError(
                    {"animal": "Informe um ID de animal válido."}
                )

            vacinas = vacinas.filter(animal_id=int(animal_id))

        return vacinas

    def perform_create(self, serializer):
        with transaction.atomic():
            vacina = serializer.save()

            # Se a vacina for pré-cadastrada,
            # atualiza a situação automaticamente.
            if vacina.codigo_sugerida in VACINAS_SUGERIDAS:
                SituacaoVacinal.objects.update_or_create(
                    animal=vacina.animal,
                    codigo=vacina.codigo_sugerida,
                    defaults={
                        "situacao": "tomou",
                        "agendamento_pendente": False,
                    },
                )


class VacinaDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = VacinaAplicadaSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return VacinaAplicada.objects.filter(
            animal__tutor=self.request.user
        )

    def perform_destroy(self, instance):
        animal = instance.animal
        codigo = instance.codigo_sugerida

        with transaction.atomic():
            instance.delete()

            # Vacinas adicionadas pelo tutor não geram
            # pendências automaticamente.
            if codigo not in VACINAS_SUGERIDAS:
                return

            # Verifica se existe outra aplicação
            # da mesma vacina para este animal.
            outra_aplicacao = VacinaAplicada.objects.filter(
                animal=animal,
                codigo_sugerida=codigo,
            ).exists()

            # Se existir outra aplicação, mantém "Tomou".
            # Caso contrário, volta para "Não sei"
            # e cria uma pendência.
            SituacaoVacinal.objects.update_or_create(
                animal=animal,
                codigo=codigo,
                defaults={
                    "situacao": (
                        "tomou" if outra_aplicacao else "nao_sei"
                    ),
                    "agendamento_pendente": not outra_aplicacao,
                },
            )


class SituacaoVacinalListCreateView(generics.ListCreateAPIView):
    serializer_class = SituacaoVacinalSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        situacoes = SituacaoVacinal.objects.filter(
            animal__tutor=self.request.user
        )

        animal_id = self.request.query_params.get("animal")

        if animal_id:
            if not animal_id.isdigit() or int(animal_id) <= 0:
                raise ValidationError(
                    {"animal": "Informe um ID de animal válido."}
                )

            situacoes = situacoes.filter(animal_id=int(animal_id))

        return situacoes

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        dados = serializer.validated_data

        situacao, criada = SituacaoVacinal.objects.update_or_create(
            animal=dados["animal"],
            codigo=dados["codigo"],
            defaults={
                "situacao": dados["situacao"],
                "agendamento_pendente": (
                    serializer.definir_pendencia(
                        dados["codigo"],
                        dados["situacao"],
                    )
                ),
            },
        )

        resposta = self.get_serializer(situacao)

        return Response(
            resposta.data,
            status=(
                status.HTTP_201_CREATED
                if criada
                else status.HTTP_200_OK
            ),
        )


class EventoListCreateView(generics.ListCreateAPIView):
    serializer_class = EventoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        eventos = Evento.objects.filter(
            animal__tutor=self.request.user
        )

        animal_id = self.request.query_params.get("animal")

        if animal_id:
            if not animal_id.isdigit() or int(animal_id) <= 0:
                raise ValidationError(
                    {"animal": "Informe um ID de animal válido."}
                )

            eventos = eventos.filter(animal_id=int(animal_id))

        return eventos

    def perform_create(self, serializer):
        serializer.save()

    def get_queryset(self):
        eventos = Evento.objects.filter(
            animal__tutor=self.request.user
        )

        animal_id = self.request.query_params.get("animal")

        if animal_id:
            if not animal_id.isdigit() or int(animal_id) <= 0:
                raise ValidationError(
                    {"animal": "Informe um ID de animal válido."}
                )

            eventos = eventos.filter(animal_id=int(animal_id))

        status_evento = self.request.query_params.get("status")

        if status_evento:
            status_validos = [
                valor for valor, _ in Evento.STATUS
            ]

            if status_evento not in status_validos:
                raise ValidationError(
                    {
                        "status": (
                            f"Use um destes: {', '.join(status_validos)}."
                        )
                    }
                )

            eventos = eventos.filter(status=status_evento)

        return eventos



class EventoDetailView(generics.RetrieveUpdateDestroyAPIView):
    

    serializer_class = EventoSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Evento.objects.filter(animal__tutor=self.request.user)

