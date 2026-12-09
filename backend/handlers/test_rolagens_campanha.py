import unittest

from backend.handlers.rolagens_campanha import _opcoes_rolagem_poder


class OpcoesRolagemPoderTest(unittest.TestCase):
    def setUp(self):
        self.catalogo = {
            "pericias": {
                "luta": {"nome": "Luta"},
                "misticismo": {"nome": "Misticismo"},
            }
        }

    def test_interpreta_formula_estruturada_e_bonus_de_pericia(self):
        opcoes = _opcoes_rolagem_poder({
            "dano": {"dados": "2d8", "tipo": "corte", "atributo_bonus": "luta"},
        }, self.catalogo)

        self.assertEqual(len(opcoes), 1)
        self.assertEqual(opcoes[0]["id"], "dano")
        self.assertEqual(opcoes[0]["tipo"], "dano")
        self.assertEqual(opcoes[0]["formula"], "2d8 + Luta")
        self.assertEqual(opcoes[0]["parsed"]["quantidade"], 2)

    def test_classifica_texto_explicito_e_ignora_formula_sem_contexto(self):
        opcoes = _opcoes_rolagem_poder({
            "descricao": "Causa 1d4 de dano e recupera 1d6 pontos de vida; 1d8 sem contexto.",
        }, self.catalogo)

        self.assertEqual(
            [(opcao["id"], opcao["tipo"]) for opcao in opcoes],
            [("descricao_0", "dano"), ("descricao_1", "cura")],
        )


if __name__ == "__main__":
    unittest.main()
