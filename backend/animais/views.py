
from django.db import transaction
from rest_framework import generics
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated

from agenda.models import SituacaoVacinal

from .models import Animal
from .serializers import AnimalSerializer


# Vacinas pré-cadastradas para cada espécie.
VACINAS_POR_ESPECIE = {
    "cachorro": [
        "raiva",
        "polivalente_canina",
        
    ],
    "gato": [
        "raiva",
        "polivalente_felina",
    ],
}


class CadastrarAnimalView(generics.CreateAPIView):
    serializer_class = AnimalSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        with transaction.atomic():
            # Cadastra o pet e vincula ao tutor.
            animal = serializer.save(tutor=self.request.user)

            # Identifica as vacinas pré-cadastradas da espécie.
            vacinas = VACINAS_POR_ESPECIE.get(
                animal.especie, []
            )

            # Cria o acompanhamento inicial.
            for codigo in vacinas:
                SituacaoVacinal.objects.get_or_create(
                    animal=animal,
                    codigo=codigo,
                    defaults={
                        "situacao": "nao_sei",
                        "agendamento_pendente": True,
                    },
                )


class ListarAnimaisView(generics.ListAPIView):
    serializer_class = AnimalSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Animal.objects.filter(
            tutor=self.request.user
        )


class DetalhesAnimalView(generics.RetrieveUpdateAPIView):
    serializer_class = AnimalSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        return Animal.objects.filter(
            tutor=self.request.user
        )
