
from rest_framework import serializers

from .models import Evento, VacinaAplicada, SituacaoVacinal


class VacinaAplicadaSerializer(serializers.ModelSerializer):
    class Meta:
        model = VacinaAplicada
        fields = [
            "id",
            "animal",
            "nome",
            "codigo_sugerida",
            "laboratorio",
            "data_aplicacao",
            "frequencia",
            "numero_dose",
            "total_doses",
            "intervalo_doses_dias",
            "intervalo_reforco_meses",
            "proxima_dose",
            "observacoes",
        ]
                # Calculada pelo model a partir da aplicação (VacinaAplicada.save).
        read_only_fields = ["id", "proxima_dose"]

    def validate_animal(self, animal):
        if animal.tutor_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "Você não pode cadastrar vacinas para este animal."
            )
        return animal


class EventoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Evento
        fields = [
            "id",
            "animal",
            "tipo",
            "status",
            "titulo",
            "data",
            "hora",
            "local",
            "profissional",
            "observacoes",
            "lembrete_dias_antes",
            "criado_em",
        ]
        read_only_fields = ["id", "criado_em"]

    def validate_animal(self, animal):
        if animal.tutor_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "Você não pode cadastrar eventos para este animal."
            )
        return animal


class SituacaoVacinalSerializer(serializers.ModelSerializer):
    class Meta:
        model = SituacaoVacinal
        fields = [
            "id",
            "animal",
            "codigo",
            "situacao",
            "agendamento_pendente",
            "atualizado_em",
        ]
        read_only_fields = [
            "id",
            "agendamento_pendente",
            "atualizado_em",
        ]
        validators = []

    def validate_animal(self, animal):
        if animal.tutor_id != self.context["request"].user.id:
            raise serializers.ValidationError(
                "Você não pode alterar as vacinas deste animal."
            )
        return animal

    def validate(self, attrs):
        animal = attrs.get(
            "animal",
            getattr(self.instance, "animal", None),
        )
        codigo = attrs.get(
            "codigo",
            getattr(self.instance, "codigo", None),
        )

        if animal and codigo:
            if codigo in ["polivalente_canina", "leishmaniose"]:
                if animal.especie != "cachorro":
                    raise serializers.ValidationError(
                        "Esta vacina é destinada a cães."
                    )

            if codigo == "polivalente_felina":
                if animal.especie != "gato":
                    raise serializers.ValidationError(
                        "Esta vacina é destinada a gatos."
                    )

        return attrs

    def definir_pendencia(self, codigo, situacao):
        return (
            situacao in ["nao_tomou", "nao_sei"]
            and codigo != "leishmaniose"
        )

    def create(self, validated_data):
        validated_data["agendamento_pendente"] = (
            self.definir_pendencia(
                validated_data["codigo"],
                validated_data["situacao"],
            )
        )
        return super().create(validated_data)

    def update(self, instance, validated_data):
        codigo = validated_data.get("codigo", instance.codigo)
        situacao = validated_data.get(
            "situacao",
            instance.situacao,
        )

        validated_data["agendamento_pendente"] = (
            self.definir_pendencia(codigo, situacao)
        )

        return super().update(instance, validated_data)
