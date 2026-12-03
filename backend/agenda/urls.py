from django.urls import path
from . import views

urlpatterns = [
    path(
        "vacinas/",
        views.VacinaListCreateView.as_view(),
        name="listar_cadastrar_vacinas",
    ),
      path(
        "eventos/",
        views.EventoListCreateView.as_view(),
        name="listar_cadastrar_eventos",
    ),        
      path(
        "situacoes-vacinais/",
        views.SituacaoVacinalListCreateView.as_view(),
         name="situacoes_vacinais",
    ),
    path(
    "vacinas/<int:pk>/",
    views.VacinaDetailView.as_view(),
    name="detalhe_editar_vacina",
),
    path(
        "eventos/<int:pk>/",
        views.EventoDetailView.as_view(),
        name="detalhe_evento",
    ),
]
